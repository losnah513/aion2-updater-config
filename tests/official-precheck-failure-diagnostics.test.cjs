'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {PGlite} = require(process.env.PGLITE_MODULE || '../.codex-test-runtime/node_modules/@electric-sql/pglite');
const migration = '20261211111516_official_precheck_failure_diagnostics.sql';
const read = type => readFileSync('supabase/'+type+'/'+migration,'utf8');

(async()=>{
  const db = new PGlite();
  try{
    await db.exec(`
      create schema private;
      create schema cron;
      create role anon;
      create role authenticated;
      create role service_role;
      create table cron.test_jobs(name text primary key,schedule text,command text);
      create function cron.schedule(text,text,text) returns bigint language sql as
        $$insert into cron.test_jobs values($1,$2,$3) returning 1::bigint$$;
      create function cron.unschedule(text) returns boolean language sql as
        $$delete from cron.test_jobs where name=$1 returning true$$;
      create table public.lookup_session_targets(id bigint primary key,session_id text,server_id int,character_name text);
      insert into public.lookup_session_targets values(4,'s',2002,'Fixture');
      create table public.character_master(id bigint,server_id int,character_name text,updated_at timestamptz,
        char_key text,is_active boolean,visibility_excluded boolean);
      create table public.extension_character_payloads(id bigint,server_id int,character_name text,
        gear_type text,intake_status text,master_sync_status text,received_at timestamptz,
        parsed_item_level int,parsed_combat_power int);
      create function public.kinojo_validate_updater_session(text,text) returns jsonb language sql as
        $$select jsonb_build_object('ok',$2='fixture','code','AUTH_FIXTURE')$$;
      create function public.kinojo_json_text(jsonb,variadic text[]) returns text language sql as
        $$select $1->>k from unnest($2) k where $1->>k is not null limit 1$$;
      create function public.kinojo_json_int(jsonb,variadic text[]) returns integer language sql as
        $$select public.kinojo_json_text($1,variadic $2)::integer$$;
      create function public.kinojo_identity_name_v285(text) returns text language sql as $$select lower($1)$$;
      create function public.kinojo_strip_server_suffix(text) returns text language sql as $$select $1$$;
      create function public.kinojo_extract_aion_stats_from_text(text,text,text) returns jsonb language sql as
        $$select $1::jsonb$$;
    `);
    const baseline = read('rollbacks').match(/CREATE OR REPLACE FUNCTION public\.kinojo_official_snapshot_precheck_v285[\s\S]+?\$function\$;/)[0];
    await db.exec(baseline);
    await db.exec('revoke all on function public.kinojo_official_snapshot_precheck_v285(text,text,bigint,jsonb,text) from public,anon,authenticated; grant execute on function public.kinojo_official_snapshot_precheck_v285(text,text,bigint,jsonb,text) to service_role');
    const input = {characterName:'Fixture',serverId:2002,sessionId:'discard',charKey:'discard',
      officialRaw:{info:{profile:{combatPower:123456,itemLevel:6000,profileImage:'discard'},stat:{statList:[{type:'itemLevel',value:6111}]},title:{titleList:[{equipStatList:[{desc:'PvP +1'}]}]}},
        equipment:{equipment:{equipmentList:Array.from({length:35},(_,i)=>({name:'장비'+i,id:i,icon:'discard'}))}}}};
    const failure = {gearType:'UNKNOWN',gearParseStatus:'UNCONFIRMED',gearReasonCode:'TEST_AMBIGUOUS',
      itemLevel:6111,combatPower:123456,gearEvidence:{equipmentNames:['가더','장검'],abyssEquipmentSlotCount:1}};
    const success = {...failure,gearType:'PVE'};
    const run = async (parser,token='fixture',previous=null)=> (await db.query(
      'select public.kinojo_official_snapshot_precheck_v285($1,$2,$3,$4,$5) as value',
      ['s',token,4,{...input,profileHtml:JSON.stringify(parser)},previous])).rows[0].value;
    const before = await run(failure);
    await db.exec(read('migrations'));
    assert.deepEqual(await run(failure),before);
    assert.equal((await run(failure,'wrong')).ok,false);
    assert.equal((await run(success)).accepted,true);
    assert.equal((await run(success,'fixture','different')).code,'OFFICIAL_STATE_CHANGED_DURING_READ');
    await db.exec(`insert into public.extension_character_payloads values
      (1,2002,'Fixture','PVE','accepted','synced',now(),6000,100000),
      (2,2002,'Fixture','PVP','accepted','synced',now(),6010,123456);`);
    assert.equal((await run(success)).code,'OFFICIAL_CROSS_ENDPOINT_STALE_STATE');
    const relation = 'private.kinojo_official_precheck_failure_diagnostics';
    const saved = (await db.query('select failure_code,second_read,parser_summary,official_input from '+relation+' order by id')).rows;
    assert.equal(saved.length,3);
    assert.equal(saved[0].failure_code,'OFFICIAL_PRECHECK_PARSE_FAILED');
    assert.equal(saved[0].parser_summary.gearReasonCode,'TEST_AMBIGUOUS');
    assert.deepEqual(saved[0].parser_summary.equipmentNames,['가더','장검']);
    assert.deepEqual(saved[0].official_input.titleStatDescriptions,['PvP +1']);
    assert.equal(saved[0].official_input.itemLevelFromStats,'6111');
    assert.equal(saved[0].official_input.firstTenEquipmentNames.length,10);
    assert.equal(saved[0].official_input.equipmentSlotCount,35);
    assert.equal(saved[1].second_read,true);
    assert.doesNotMatch(JSON.stringify(saved),/discard|profileHtml|fingerprint/i);
    for(const role of ['anon','authenticated','service_role']){
      const {rows}=await db.query('select has_table_privilege($1,$2,\'select\') as allowed',[role,relation]);
      assert.equal(rows[0].allowed,false);
    }
    await db.exec('update '+relation+" set recorded_at=now()-interval '8 days' where id=1");
    const job=(await db.query('select * from cron.test_jobs')).rows[0];
    assert.equal(job.schedule,'37 * * * *');
    await db.exec(job.command);
    assert.equal((await db.query('select count(*)::int as n from '+relation)).rows[0].n,2);
    await db.exec('alter table '+relation+' add constraint test_storage_failure check (target_id=0) not valid');
    assert.deepEqual(await run(failure),before,'diagnostic insert failures never change the precheck response');
    await db.exec(read('rollbacks'));
    assert.deepEqual(await run(failure),before);
    assert.equal((await db.query('select count(*)::int as n from cron.test_jobs')).rows[0].n,0);
    assert.equal((await db.query('select to_regclass($1) as relation',[relation])).rows[0].relation,null);
    console.log('PASS: precheck failure evidence, ACLs, best-effort insert, 7-day expiry and rollback');
  }finally{await db.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=dir=>fs.readFileSync(path.join(__dirname,'../supabase',dir,'20261230025358_kinojo_reduce_projection_cost.sql'),'utf8');

(async()=>{
  const db=new PGlite();
  try{
    // Small synthetic projections. No real account or service connection is used.
    await db.exec(`
      create schema private;
      create table public.character_master(id bigint, character_name text, main_character_id bigint,
        is_active boolean, visibility_excluded boolean, status text, is_main boolean);
      create function public.kinojo_normalize_character_name(text) returns text language sql immutable as 'select trim($1)';
      create table private.kinojo_ranking_snapshot_items_v390(snapshot_id bigint,include_subs boolean,
        include_all_legions boolean,rank_mode text,rank_no int,server_id int,character_name text,
        class_name text,search_text text,item jsonb,primary key(snapshot_id,include_subs,include_all_legions,rank_mode,rank_no));
      create function public.kinojo_legion_ranking_item_v344(jsonb) returns jsonb language sql as 'select $1';
      insert into private.kinojo_ranking_snapshot_items_v390
        select 1,false,false,mode,i,1,'abc'||i,case when i%2=1 then '검성' else '다른 직업' end,'abc'||i,
               jsonb_build_object('rank_no',i,'previous_pve_power',i,'previous_pvp_power',i+1,'is_main',true)
        from generate_series(1,7) i cross join (values('PVE'),('PVP')) modes(mode);
      create function public.kinojo_web_character_profile_effective_v342(bigint) returns jsonb language sql
        as $$ select jsonb_build_object('ok',$1>0,'profileImageUrl','/local') $$;
      create table private.sanctuary_management_teams_v412(team_id bigint,team_mode text,status text);
      create table private.sanctuary_management_forces_v412(force_id bigint, team_id bigint,force_no int,status text);
      create table private.sanctuary_management_slots_v412(team_id bigint,character_id bigint,force_id bigint,owner_member_id bigint);
      create table private.sanctuary_management_support_items_v412(support_batch_id bigint, force_id bigint,status text);
      create table private.sanctuary_management_support_batches_v412(support_batch_id bigint,team_id bigint,requester_member_id bigint);
      insert into private.sanctuary_management_teams_v412 values(1,'PARTICIPATION','ACTIVE');
      insert into private.sanctuary_management_forces_v412 values(1,1,1,'OPEN');
      insert into private.sanctuary_management_slots_v412 values(1,null,1,null),(1,2,1,2);
      create function public.kinojo_member_character_list_v334(bigint) returns jsonb language sql as $$
        select '{"ok":true,"ownerResolved":true,"characters":[{"characterId":1},{"characterId":2,"mainCharacterId":1},{"characterId":3},{"characterId":4,"mainCharacterId":1}]}'::jsonb $$;
      create function private.kinojo_sm_conflicts_for_participant_v412(bigint,bigint,bigint) returns jsonb language sql as $$
        select case when $3=3 then '[{"message":"conflict"}]' else '[]' end::jsonb $$;
      create function public.kinojo_sanctuary_member_context(text) returns jsonb language sql as $$
        select '{"id":1,"mainCharacterName":"test"}'::jsonb $$;
      create table public.sanctuary_schedules(id bigint, sanctuary_code text,target_date date,starts_at timestamptz,ends_at timestamptz,status text);
      create table public.sanctuary_schedule_teams(schedule_id bigint,operating_team_no int);
      create table public.kinojo_sanctuary_team_members_v229(sanctuary_code text,operating_team_no int,member_key text);
      create table public.sanctuary_availability(member_id bigint,sanctuary_code text,target_date date,schedule_id bigint);
      create function public.kinojo_sanctuary_effective_status(text,timestamptz,timestamptz,timestamptz) returns text language sql as 'select $1';
      create function public.kinojo_sanctuary_schedule_payload(bigint,text) returns jsonb language sql as 'select to_jsonb($1)';
      insert into public.sanctuary_schedules values (1,'a','2026-01-01',null,null,'confirmed'),(2,'a','2026-01-03',null,null,'survey');
      insert into public.sanctuary_schedule_teams values (1,1),(2,1);
      insert into public.kinojo_sanctuary_team_members_v229 values ('a',1,'test');
    `);
    const down=read('rollbacks');
    await db.exec(down.slice(down.indexOf('CREATE OR REPLACE'),down.lastIndexOf('drop index')));
    const sample=async()=> (await db.query(`
      select private.kinojo_ranking_snapshot_page_v398(1,false,false,mode,page,3,class_name,search) ranking,
        public.kinojo_hof_profile_rehydrate_v348('{"nest":[null,1,{"characterId":2},{"character_id":"bad"}],"a":true}',0) hof,
        private.kinojo_sm_support_characters_v436(1,1) support,
        public.kinojo_web_get_my_sanctuary_schedule(null,day) schedule
      from (values('PVE'),('PVP')) m(mode) cross join (values(1),(2),(5)) p(page)
      cross join (values('전체'),('검성')) c(class_name) cross join (values(''),('AbC2'),('missing')) q(search)
      cross join (values('2026-01-01'::timestamptz),('2026-01-04'::timestamptz)) d(day)
      order by mode,page,class_name,search,day`)).rows;
    const before=await sample();
    assert.equal(before.length,72);
    assert.equal(before[0].hof.nest[2].profileImageUrl,'/local');
    assert.deepEqual(before[0].support.characters.map(x=>x.disabledCode),[null,'CHARACTER_ALREADY_IN_TEAM','SCHEDULE_CONFLICT',null]);
    assert.equal(before[0].schedule.priority,'today');
    assert.equal(before[1].schedule.priority,'none');
    for(const dir of ['migrations','rollbacks']){
      await db.exec('begin;'+read(dir)+'commit;');
      assert.deepEqual(await sample(),before);
    }
    console.log('72 projection cases match before, after and after rollback');
  }finally{await db.close()}
})().catch(e=>{console.error(e.message,e.where);process.exitCode=1});

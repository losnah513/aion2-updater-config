const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sql=dir=>fs.readFileSync(path.join(__dirname,'../supabase',dir,'20261230032020_kinojo_bound_family_bootstrap.sql'),'utf8');
(async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
    create schema private;
    create table public.character_master(id bigint primary key,character_name text,server_id bigint,
      is_main boolean,main_character_id bigint,main_character_name text,legion_name text,
      latest_pve_combat_power bigint,is_active boolean default true,status text default 'OK',visibility_excluded boolean default false);
    create function public.kinojo_is_default_ranking_legion(text) returns boolean language sql immutable as $$ select $1='home' $$;
    create function public.kinojo_normalize_character_name(text) returns text language sql immutable as $$ select replace(coalesce($1,''),' ','') $$;
    create view public.v_kinojo_ranking_character_scope_v296 as
      select cm.id character_id,cm.character_name,cm.server_id,cm.is_main,cm.latest_pve_combat_power,
        owner.id ranking_owner_character_id,public.kinojo_is_default_ranking_legion(owner.legion_name) is_default_ranking_legion
      from public.character_master cm left join lateral (
        select m.id,m.legion_name from public.character_master m
        where coalesce(m.is_active,true) and coalesce(m.status,'OK')<>'DELETED' and m.is_main
          and ((cm.is_main and m.id=cm.id) or m.id=cm.main_character_id or
            public.kinojo_normalize_character_name(m.character_name)=public.kinojo_normalize_character_name(coalesce(cm.main_character_name,cm.character_name)))
        order by case when m.id=case when cm.is_main then cm.id else cm.main_character_id end then 0 else 1 end,
          case when m.server_id=cm.server_id then 0 else 1 end,m.id limit 1
      ) owner on true where coalesce(cm.is_active,true) and coalesce(cm.status,'OK')<>'DELETED' and not coalesce(cm.visibility_excluded,false);
    insert into public.character_master values
      (1,'A',1,true,2,null,'home',10,default,default,default),(2,'A',2,true,null,null,'other',20,default,default,default),
      (3,'direct',2,false,1,'A',null,30,default,default,default),(4,'fallback',2,false,99,' A ',null,40,default,default,default),
      (5,'hidden',2,true,null,null,'home',100,true,'OK',true),(6,'alt',2,false,5,'A',null,100,default,default,default),
      (7,'gone',1,true,null,null,'home',90,true,'DELETED',default),(8,'alt2',1,null,7,'A',null,70,null,null,null),
      (9,'orphan',2,false,null,null,'home',120,default,default,default),(10,'none',1,true,null,null,'home',null,default,default,default),
      (11,'inactive',1,true,null,null,'home',80,false,default,default),(12,'alt3',2,false,11,'A',null,-1,default,default,default);
    create table private.sanctuary_management_stage7_runs_v446(run_id bigint,state text);
    create sequence private.counter;
    create function public.kinojo_sanctuary_management_bootstrap_v445(text) returns jsonb language plpgsql stable as $$
    begin
      perform nextval('private.counter');
      if $1='invalid' then raise exception 'denied'; end if;
      return jsonb_build_object('actor',$1,'teams','[]'::jsonb,'transitionReview',jsonb_build_object('canReview',$1='admin'),
        'notificationPolicy','{"pilotOnly":true,"navigation":"team"}'::jsonb);
    end $$;
    create function private.kinojo_sm_composer_characters_v446(text) returns jsonb language sql stable as $$select jsonb_build_array($1)$$;
  `);
  const read=async()=>{
    const rows=[];
    for(const all of [true,false,null])rows.push((await db.query('select * from private.kinojo_hof_family_rows_v541($1) order by character_id',[all])).rows);
    for(const state of ['EMPTY','EXECUTED','COMPLETE']){
      await db.exec('truncate private.sanctuary_management_stage7_runs_v446');
      if(state!=='EMPTY')await db.query('insert into private.sanctuary_management_stage7_runs_v446 values(1,$1)',[state]);
      for(const actor of ['admin','member'])rows.push((await db.query('select public.kinojo_sanctuary_management_bootstrap_v446($1) data',[actor])).rows);
    }
    return rows;
  };
  const apply=dir=>db.exec('begin;'+sql(dir)+'commit;');
  const count=async()=>Number((await db.query('select last_value from private.counter')).rows[0].last_value);
  // Install the old definitions in the empty fixture before testing the guarded migration.
  const original=sql('rollbacks');
  await db.exec(original.slice(original.indexOf('CREATE OR REPLACE FUNCTION')));
  const expected=await read(),before=await count();
  await apply('migrations');
  assert.deepEqual(await read(),expected);
  const after=await count()-before;
  assert.equal(after,6);
  await assert.rejects(db.query("select public.kinojo_sanctuary_management_bootstrap_v446('invalid')"),/denied/);
  await apply('rollbacks');
  assert.deepEqual(await read(),expected);
  console.log('Family, bootstrap, denial and rollback passed. Base calls for six reads:',before,'->',after);
 }finally{await db.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

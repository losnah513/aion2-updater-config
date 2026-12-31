const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite'),
  assert = require('assert/strict');
require('node:test').test('BGM library permissions, visibility, conflict, limits and rollback', async () => {
  const db = new PGlite(),
    id = '00000000-0000-4000-8000-000000000001';
  await db.exec(`create schema private; create role anon;create role authenticated;create role service_role;
 create table private.kinojo_home_bgm(id uuid primary key,title text,extension text,state text,created_at timestamptz,sort_order int,lyrics_lrc text,play_count bigint,inst_slot int,inst_version uuid,youtube_id text);
 create table private.kinojo_home_bgm_covers(track_id uuid primary key,version uuid);
 insert into private.kinojo_home_bgm(id,state) values('${id}','READY');
 create function public.kinojo_web_admin_actor_v323(text) returns jsonb language sql as $$ select jsonb_build_object('level',case when $1='local' then 3 else 0 end) $$;`);
  await db.exec(
    require('fs').readFileSync(__dirname + '/../supabase/migrations/20261226030000_bgm_library.sql', 'utf8'),
  );
  const scopes = (folder) =>
    db.exec(
      require('fs').readFileSync(
        __dirname + '/../supabase/' + folder + '/20261226050000_web_bgm_playback_scopes.sql',
        'utf8',
      ),
    );
  await scopes('migrations');
  const metadata = (folder) =>
    db.exec(
      require('fs').readFileSync(
        __dirname + '/../supabase/' + folder + '/20261226060000_bgm_live_metadata.sql',
        'utf8',
      ),
    );
  await metadata('migrations');
  await db.exec(`create schema realtime;
    create table realtime.messages(topic text, extension text, payload jsonb, event text, private boolean);
    alter table realtime.messages enable row level security;
    create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic',true) $$;
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
      insert into realtime.messages values($3,'broadcast',$1,$2,$4)
    $$;
    alter table private.kinojo_home_bgm add column like_count int;`);
  const realtime = (folder) =>
    db.exec(
      require('fs').readFileSync(
        __dirname + '/../supabase/' + folder + '/20261226070000_bgm_realtime.sql',
        'utf8',
      ),
    );
  // Exercise priority and rollback in isolation, before realtime event counts.
  const priority = folder => db.exec(require('fs').readFileSync(
    __dirname + '/../supabase/' + folder + '/20261230010000_bgm_priority.sql', 'utf8'));
  const second = id.slice(0,-1)+'2', third = id.slice(0,-1)+'3';
  await db.exec("begin; alter table private.kinojo_home_bgm add column bytes integer; " +
    "update private.kinojo_home_bgm set sort_order=7,created_at='2026-01-01'; " +
    "insert into private.kinojo_home_bgm(id,state,sort_order,created_at) values('" + second + "','READY',7,'2026-01-02'); " +
    "update private.kinojo_bgm_library set data=jsonb_set(data,'{tracks,"+second+"}',data->'tracks'->'"+id+"');");
  await priority('migrations');
  const rpc = async (action, track={}) => (await db.query(
    "select public.kinojo_home_bgm_v1($1,'local',$2) as result", [action,JSON.stringify(track)])).rows[0].result;
  for (const key of ['tracks','library'])
    assert.deepEqual((await rpc('playlist'))[key].map(t=>t.id),[second,id]);
  assert.deepEqual((await rpc('list')).tracks.map(t=>t.sort_order),[2,1]);
  await db.exec('savepoint r2_test');
  await db.exec('alter table private.kinojo_home_bgm add column inst_pending uuid, add column inst_pending_at timestamptz; create function private.kinojo_notify_bgm() returns trigger language plpgsql as $$ begin return null; end $$;');
  const applyAudio=folder=>db.exec(require('fs').readFileSync(__dirname+'/../supabase/'+folder+'/20261230131700_bgm_r2_upload.sql','utf8'));
  await applyAudio('migrations');
  await applyAudio('rollbacks');
  await applyAudio('migrations');
  const v=crypto.randomUUID();
  assert.equal((await rpc('reserve-audio',{id,version:v})).slot,1);
  assert.equal((await rpc('reserve-inst',{id,version:crypto.randomUUID()})).ok,false);
  assert.equal((await rpc('publish-audio',{id,version:crypto.randomUUID(),bytes:11,extension:'mp3'})).ok,false);
  const song=(await rpc('publish-audio',{id,version:v,bytes:11,extension:'ogg'})).track;
  assert.equal(song.audio_version,v);
  assert.equal(song.audio_slot,1);
  assert.equal(song.audio_extension,'ogg');
  assert.equal((await rpc('playlist')).library.find(t=>t.id===id).audioVersion,v);
  const next=crypto.randomUUID();
  assert.equal((await rpc('reserve-audio',{id,version:next})).ok,false);
  assert.equal((await rpc('reserve-audio',{id,expected:v,version:next})).slot,2);
  await rpc('cancel-inst',{id,version:next});
  assert.equal((await rpc('list')).tracks.find(t=>t.id===id).audio_version,v);
  await db.exec('rollback to r2_test');
  await db.exec('savepoint before_manual');
  assert.equal((await rpc('reserve',{id:third,title:'new',extension:'mp3',bytes:42})).track.sort_order,3);
  await db.exec('rollback to before_manual; update private.kinojo_home_bgm set sort_order=2');
  assert.equal((await rpc('list')).tracks[0].id,second);
  await db.exec("update private.kinojo_home_bgm set sort_order=9999 where id='"+id+"'");
  assert.equal((await rpc('playlist')).tracks[0].id,id);
  assert.equal((await rpc('reserve',{id:third,title:'new',extension:'mp3',bytes:42})).track.sort_order,3);
  await db.exec('rollback to before_manual');
  await priority('rollbacks');
  assert.deepEqual((await rpc('list')).tracks.map(t=>t.sort_order),[7,7]);
  await db.exec('rollback');
  await realtime('migrations');
  const events = async () => (await db.query('select * from realtime.messages')).rows;
  await db.exec(`update private.kinojo_home_bgm set play_count=12,like_count=8;
    update private.kinojo_home_bgm set title=title;
    update private.kinojo_bgm_library set data=data;`);
  assert.equal((await events()).length, 0);
  await db.exec(`begin;
    update private.kinojo_home_bgm set title='T';
    update private.kinojo_home_bgm set lyrics_lrc='new lyrics';
    commit;`);
  assert.deepEqual(await events(), [
    { event: 'changed', topic: 'kinojo:bgm:v1', private: true, payload: {}, extension: 'broadcast' },
  ]);
  await db.exec('update private.kinojo_home_bgm set lyrics_lrc=null');
  assert.equal((await events()).length, 2);
  const get = async (q, args = []) => (await db.query('select public.' + q + ' result', args)).rows[0].result;
  const playlist = async () => (await get("kinojo_home_bgm_v1('playlist')")).tracks.length;
  const read = async () => get("kinojo_bgm_library_v1('local')");
  const save = (rev, data) => get("kinojo_bgm_library_v1('local',$1,$2)", [rev, JSON.stringify(data)]);
  assert.equal((await get('kinojo_bgm_library_v1(null)')).ok, false);
  assert.equal(await playlist(), 1);
  let { library: d } = await read();
  d.kinds = {};
  d.tags = Array.from({ length: 11 }, (_, i) => 'tag' + i);
  d.tracks[id].public = false;
  assert.ok((await save(1, d)).ok);
  assert.equal((await events()).length, 3);
  assert.equal(await playlist(), 0);
  d.tracks[id].public = true;
  assert.equal((await save(1, d)).code, 'CONFLICT');
  d.tracks[id].tags = d.tags;
  await assert.rejects(save(2, d), /INVALID_TRACK_TAGS/);
  d.tracks[id].tags = d.tags.slice(0, 10);
  d.tracks[id].classes = ['치유성', '정령성'];
  await save(2, d);
  assert.equal(await playlist(), 1);
  const current = async () => get("kinojo_home_bgm_v1('playlist')");
  assert.equal((await current()).library[0].lyricsVersion, null);
  await db.exec(`insert into private.kinojo_home_bgm_covers values('${id}','${id}');
    update private.kinojo_home_bgm set lyrics_lrc='test lyric A'`);
  const first = (await current()).library[0];
  assert.equal(first.coverVersion, id);
  assert.ok(first.lyricsVersion && !JSON.stringify(first).includes('test lyric'));
  await db.exec("update private.kinojo_home_bgm set lyrics_lrc='test lyric B'");
  assert.notEqual((await current()).library[0].lyricsVersion, first.lyricsVersion);
  assert.deepEqual((await current()).library[0].classes, d.tracks[id].classes);
  assert.deepEqual((await current()).library[0].tags, d.tracks[id].tags);
  d.tracks[id].cat = 'g';
  d.cats[1].public = false;
  await save(3, d);
  assert.equal(await playlist(), 0);
  assert.equal((await current()).library.length, 0);
  d.cats[1].public = true;
  await save(4, d);
  assert.equal(await playlist(), 0);
  assert.equal((await current()).library.length, 1);
  d.settings.choose = d.settings.all = false;
  await save(5, d);
  assert.equal((await current()).library.length, 0);
  d.settings.main = 'g';
  d.tracks[id].skip = true;
  await save(6, d);
  assert.equal(await playlist(), 0);
  assert.equal((await current()).library.length, 1);
  const count = (await events()).length;
  await db.exec('delete from private.kinojo_home_bgm_covers');
  assert.equal((await events()).length, count + 1);
  await realtime('rollbacks');
  await db.exec("update private.kinojo_home_bgm set title='T2'");
  assert.equal((await events()).length, count + 1);
  await metadata('rollbacks');
  assert.equal((await current()).library[0].lyricsVersion, undefined);
  await scopes('rollbacks');
  assert.equal(await playlist(), 1);
  await db.exec(
    require('fs').readFileSync(__dirname + '/../supabase/rollbacks/20261226030000_bgm_library.sql', 'utf8'),
  );
  assert.equal(await playlist(), 1);
  await db.close();
});

'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { stripTypeScriptTypes } = require('node:module');
const vm = require('node:vm');
const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const sql = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261116002935_home_bgm.sql'),'utf8');
const migration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261116011005_home_bgm_lyrics.sql'),'utf8');
const rollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261116011005_home_bgm_lyrics.sql'),'utf8');
const likesMigration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261116024338_home_bgm_likes.sql'),'utf8');
const likesRollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261116024338_home_bgm_likes.sql'),'utf8');
const coverMigration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261117005315_home_bgm_cover_images.sql'),'utf8');
const coverRollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261117005315_home_bgm_cover_images.sql'),'utf8');
const playMigration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261117021000_home_bgm_play_count.sql'),'utf8');
const playRollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261117021000_home_bgm_play_count.sql'),'utf8');
const instMigration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261117035000_home_bgm_instrumentals.sql'),'utf8');
const instRollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261117035000_home_bgm_instrumentals.sql'),'utf8');
const videoMigration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261121071634_home_bgm_youtube_video.sql'),'utf8');
const videoRollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261121071634_home_bgm_youtube_video.sql'),'utf8');
const audioSizeMigration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261123035601_home_bgm_upload_10_mib.sql'),'utf8');
const audioSizeRollback = fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261123035601_home_bgm_upload_10_mib.sql'),'utf8');
const webp=Buffer.from('UklGRjQAAABXRUJQVlA4ICgAAACwAQCdASoIAAgAAUAmJZgCdLoABGaAAP7wxAv7gzPq7HDzXxAtwAAA','base64');
// A still WebP with an embedded ICC profile uses a VP8X container.
const extendedWebp = Buffer.from('UklGRi4CAABXRUJQVlA4WAoAAAAgAAAABwAABwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggQAAAAPABAJ0BKggACAABQCYlnAJ0ARd+j1gzAADOP86e7X6tC3/soe75tH4q/tmL2Rrw1WRNjwkAY7ta6u8xMneIAAA=', 'base64');
const edge = fs.readFileSync(path.join(__dirname,'../supabase/functions/kinojo-home-bgm/index.ts'),'utf8');
test('BGM Edge, database and storage boundary', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema private; create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create function public.kinojo_web_admin_actor_v323(text) returns jsonb language plpgsql
      as $$begin
        if $1='kws_'||repeat('c',40) then raise exception 'expired fixture'; end if;
        return jsonb_build_object('level',case when $1='kws_'||repeat('a',40) then 3 else 2 end);
      end$$;`);
    await db.exec(`create schema cron;
      create table cron.job(jobid int,jobname text,active boolean);
      create table cron.job_run_details(runid int,jobid int,status text,end_time timestamptz);
      insert into cron.job values (1,'kinojo-character-refresh-test',true);
      insert into cron.job_run_details select i,1,case when i in(1,81) then 'failed' else 'succeeded' end,now() from generate_series(1,81) i;`);
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261231080000_kinojo_ops_snapshot.sql'),'utf8'));
    const snapshot=(await db.query("select public.kinojo_ops_snapshot_v1() as value, has_function_privilege('anon','public.kinojo_ops_snapshot_v1()','execute') as exposed")).rows[0];
    assert.equal(snapshot.exposed,false);
    assert.equal(snapshot.value.samples,80);
    assert.equal(snapshot.value.characterFailures,1);
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/rollbacks/20261231080000_kinojo_ops_snapshot.sql'),'utf8'));
    await db.exec(sql);
    await db.exec(migration);
    await db.exec(likesMigration);
    await db.exec(coverMigration);
    const bucketLimit = async () => Number((await db.query("select file_size_limit from storage.buckets where id='kinojo-home-bgm'")).rows[0].file_size_limit);
    await db.exec(audioSizeMigration);
    assert.equal(await bucketLimit(),10485760);
    await db.exec(audioSizeRollback);
    assert.equal(await bucketLimit(),6291456);
    await db.exec(audioSizeMigration);
    const grants = await db.query(`select has_function_privilege('anon','public.kinojo_home_bgm_v1(text,text,jsonb)','execute') as anon,
      has_function_privilege('authenticated','public.kinojo_home_bgm_v1(text,text,jsonb)','execute') as authenticated,
      has_function_privilege('service_role','public.kinojo_home_bgm_v1(text,text,jsonb)','execute') as service`);
    assert.deepEqual(grants.rows[0],{anon:false,authenticated:false,service:true});
    let handler, failPut = false, failDelete = false, putCalls = 0;
    const objects = new Map();
    const r2 = new Map();
    let rejectR2 = false, failR2Delete=false, partial=false;
    class AwsClient {
      constructor({accessKeyId}) { this.key=accessKeyId; }
      async fetch(url,opts) {
        assert.ok(url.startsWith('https://'+'a'.repeat(32)+'.r2.cloudflarestorage.com/kinojo-music/'));
        if(opts.method==='GET'&&url.includes('list-type=')){
          assert.equal(this.key,'R2_UPLOAD_ACCESS_KEY_ID');
          const prefix=new URL(url).searchParams.get('prefix')||'';
          const keys=[...r2.keys()].map(u=>u.split('/').at(-1)).filter(k=>k.startsWith(prefix));
          return new Response('<ListBucketResult><IsTruncated>'+partial+'</IsTruncated><KeyCount>'+keys.length+'</KeyCount>'+keys.map(k=>'<Contents><Key>'+k+'</Key><Size>100</Size></Contents>').join('')+'</ListBucketResult>');
        }
        if(opts.method==='DELETE'){
          assert.equal(this.key,'R2_UPLOAD_ACCESS_KEY_ID');
          if(failR2Delete)return new Response(null,{status:503});
          r2.delete(url);
          return new Response(null,{status:204});
        }
        if(opts.method==='PUT') {
          assert.equal(this.key,'R2_UPLOAD_ACCESS_KEY_ID');
          assert.equal(opts.headers['If-None-Match'],'*');
          if(r2.has(url))return new Response(null,{status:412});
          r2.set(url,{body:opts.body,type:opts.headers['Content-Type']});
          return new Response();
        }
        assert.equal(this.key,'R2_PLAYBACK_ACCESS_KEY_ID');
        const saved=r2.get(url);
        return new Response(rejectR2?new Uint8Array(saved.body.length):saved.body,
          {headers:{'content-length':String(saved.body.length),'content-type':saved.type}});
      }
      async sign(url){return {url};}
    }
    const source=edge.replace('await import("npm:aws4fetch@1.0.20")','({AwsClient: FakeAws})');
    vm.runInNewContext(stripTypeScriptTypes(source,{mode:'transform'}), {
      FakeAws:AwsClient,
      Deno:{serve(fn){handler=fn},env:{get(name){if(name==='R2_ENDPOINT')return 'https://'+'a'.repeat(32)+'.r2.cloudflarestorage.com';if(name.startsWith('R2_'))return name;return name==='SUPABASE_URL'?'https://storage.test':'local-fixture'}}},
      Request,Response,Headers,URL,TextEncoder,TextDecoder,Uint8Array,AbortSignal,crypto,btoa,atob,
      fetch:async (url,opts) => {
        if(url.endsWith('/v1/gate'))return Response.json({fresh:true,blocked:false});
        if(url.endsWith('/kinojo_ops_snapshot_v1'))return Response.json({samples:80,failures:0});
        if(url.endsWith('/object/list/kinojo-home-bgm'))return Response.json([...objects.keys()].map(name=>({name,metadata:{size:100}})));
        if(url.includes('/rpc/')){
          const body=JSON.parse(opts.body);
          if(url.endsWith('/kinojo_home_bgm_covers_v1')){
            const {rows}=await db.query('select public.kinojo_home_bgm_covers_v1($1,$2,$3,$4,$5) as data',
              [body.p_action,body.p_id,body.p_version,body.p_session_token,body.p_image]);
            return Response.json(rows[0].data);
          }
          if(url.endsWith('/kinojo_bgm_hearts_v3')){
            const {rows}=await db.query('select public.kinojo_bgm_hearts_v3($1,$2,$3,$4) as data',
              [body.p_device,body.p_session_token,body.p_vote,body.p_remove]);
            return Response.json(rows[0].data);
          }
          if(url.endsWith('/kinojo_home_bgm_likes_v1')){
            assert.ok(body.p_ip_key === null || /^[a-f0-9]{64}$/.test(body.p_ip_key));
            const {rows}=await db.query('select public.kinojo_home_bgm_likes_v1($1,$2,$3) as data',
              [body.p_id,body.p_ip_key,body.p_vote]);
            return Response.json(rows[0].data);
          }
          const {rows}=await db.query('select public.kinojo_home_bgm_v1($1,$2,$3) as data',
            [body.p_action,body.p_session_token,JSON.stringify(body.p_track)]);
          return Response.json(rows[0].data);
        }
        assert.ok(url.startsWith('https://storage.test/storage/v1/object/kinojo-home-bgm'));
        if(opts.method==='POST'){
          putCalls++;
          if(failPut)return new Response(null,{status:502});
          objects.set(url.split('/').at(-1),opts.body);
        } else {
          if(failDelete)return new Response(null,{status:502});
          JSON.parse(opts.body).prefixes.forEach(id=>objects.delete(id));
        }
        return Response.json({ok:true});
      }
    });
    const base='https://kinojo.info/functions/v1/kinojo-home-bgm?action=';
    const admin='kws_'+'a'.repeat(40), member='kws_'+'b'.repeat(40);
    async function request(action, token=admin, extra={}){
      const response=await handler(new Request(base+action,{
        method:extra.method || (/^(playlist|lyrics&|covers$)/.test(action)?'GET':'POST'),body:extra.body,
        headers:{origin:'https://kinojo.info',...(token?{'x-kinojo-session':token}:{}),...extra.headers}
      }));
      return {status:response.status,data:await response.json()};
    }
    const get=async()=> (await request('playlist',null)).data.tracks;
    const upload=(name, token=admin, body=Buffer.from('ID3abcdefghijklmnop'))=>request('upload',token,{
      headers:{'content-type':'audio/mpeg','x-bgm-extension':'mp3','x-bgm-title':encodeURIComponent(name)},body
    });
    assert.deepEqual(await get(),[]);
    assert.equal((await upload('금지',null)).status,401);
    assert.equal((await upload('금지',member)).status,403);
    assert.equal((await upload('만료','kws_'+'c'.repeat(40))).status,403);
    assert.equal((await upload('가짜',admin,Buffer.alloc(50))).data.code,'INVALID_AUDIO');
    const maxAudio = Buffer.alloc(10485760);
    maxAudio.write('ID3');
    assert.equal((await upload('초과',admin,Buffer.concat([maxAudio,Buffer.alloc(1)]))).status,413);
    assert.equal(putCalls,0);
    const first=(await upload('첫 곡',admin,maxAudio)).data.track;
    assert.equal(first.bytes,10485760);
    const second=(await upload('다음 곡')).data.track;
    assert.equal(objects.size,2);
    await db.exec(playMigration);
    assert.deepEqual((await get()).map(track=>track.playCount),[0,0]);
    const recordPlay = (id, headers={}, method='POST') => request('record-play&id='+id+'&count=99',null,{headers,method});
    assert.equal((await recordPlay(first.id,{origin:'https://other.test'})).status,403);
    assert.equal((await recordPlay(first.id,{origin:''})).status,403);
    assert.equal((await recordPlay(first.id,{},'GET')).status,405);
    assert.equal((await recordPlay('not-an-id')).status,400);
    assert.equal((await recordPlay(crypto.randomUUID())).status,404);
    const plays=await Promise.all([recordPlay(first.id),recordPlay(first.id),recordPlay(second.id)]);
    assert.deepEqual(plays.slice(0,2).map(play=>play.data.playCount).sort(),[1,2]);
    assert.equal(plays[2].data.playCount,1);
    assert.deepEqual((await get()).map(track=>track.playCount),[2,1]);
    assert.deepEqual((await db.query("select has_function_privilege('anon','public.kinojo_home_bgm_v1(text,text,jsonb)','execute') as anon, has_function_privilege('authenticated','public.kinojo_home_bgm_v1(text,text,jsonb)','execute') as authenticated")).rows[0],{anon:false,authenticated:false});
    await db.exec(playRollback);
    assert.equal((await recordPlay(second.id)).status,403);
    assert.equal(Object.hasOwn((await get())[0],'playCount'),false);
    await db.exec(playMigration);
    assert.deepEqual((await get()).map(track=>track.playCount),[2,1]);
    const putCover = (token,body=webp) => request('cover-upload&id='+first.id,token,{
      headers:{'content-type':'image/webp'},body
    });
    const coverCatalog=async()=> (await request('covers',null)).data.covers;
    assert.deepEqual(await coverCatalog(),{});
    assert.equal((await putCover(null)).status,401);
    assert.equal((await putCover(member)).status,403);
    assert.equal((await putCover(admin,Buffer.alloc(40))).status,400);
    assert.equal((await putCover(admin,Buffer.alloc(131073))).status,413);
    const firstCover=(await putCover(admin)).data.version;
    const animated=Buffer.from(extendedWebp);
    animated[20] |= 0x02;
    assert.equal((await putCover(admin,animated)).data.code,'INVALID_COVER');
    const oversized=Buffer.from(extendedWebp);
    oversized.writeUIntLE(640,24,3);
    assert.equal((await putCover(admin,oversized)).data.code,'INVALID_COVER');
    const truncated=extendedWebp.subarray(0,-2);
    const badChunk=Buffer.from(truncated);
    badChunk.writeUInt32LE(badChunk.length-8,4);
    assert.equal((await putCover(admin,badChunk)).data.code,'INVALID_COVER');
    const savedExtended=await putCover(admin,extendedWebp);
    assert.equal(savedExtended.status,200);
    const nextCover=savedExtended.data.version;
    assert.notEqual(firstCover,nextCover);
    assert.deepEqual(await coverCatalog(),{[first.id]:nextCover});
    const imageResponse=await handler(new Request(base+'cover&id='+first.id+'&v='+nextCover));
    assert.equal(imageResponse.headers.get('content-type'),'image/webp');
    assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()),extendedWebp);
    assert.equal((await handler(new Request(base+'cover&id='+first.id+'&v='+firstCover))).status,404);
    const signature='public.kinojo_home_bgm_covers_v1(text,uuid,uuid,text,text)';
    const permissions=(await db.query("select has_function_privilege('anon',$1,'execute') as anon, has_function_privilege('authenticated',$1,'execute') as authenticated, has_function_privilege('service_role',$1,'execute') as service",[signature])).rows[0];
    assert.deepEqual(permissions,{anon:false,authenticated:false,service:true});
    assert.deepEqual((await get()).map(row=>row.title),['첫 곡','다음 곡']);
    await db.exec(instMigration);
    assert.deepEqual(Object.keys((await get())[0]).sort(),['extension','hasLyrics','id','instSlot','instVersion','playCount','title']);
    const uploadInst = (token=admin, data=Buffer.from('ID3instrumental-audio')) =>
      request('upload-inst&id='+first.id,token,{headers:{'content-type':'audio/mpeg','x-bgm-extension':'mp3'},body:data});
    assert.equal((await uploadInst(null)).status,401);
    assert.equal((await uploadInst(member)).status,403);
    assert.equal((await uploadInst(admin,Buffer.alloc(20))).data.code,'INVALID_AUDIO');
    assert.equal((await get())[0].instSlot,null);
    assert.equal((await uploadInst(admin,Buffer.concat([maxAudio,Buffer.alloc(1)]))).status,413);
    rejectR2=true;
    assert.equal((await uploadInst()).data.code,'R2_FAILED');
    assert.equal((await get())[0].instSlot,null);
    rejectR2=false;
    const instFirst=(await uploadInst(admin,maxAudio)).data.track;
    assert.equal(instFirst.inst_slot,1);
    assert.equal((await get())[0].instVersion,instFirst.inst_version);
    assert.equal(objects.get(first.id+'.inst-1').byteLength,10485760);
    failPut=true;
    assert.equal((await uploadInst()).status,502);
    failPut=false;
    assert.equal((await get())[0].instSlot,1);
    const instSecond=(await uploadInst()).data.track;
    assert.equal(instSecond.inst_slot,2);
    assert.notEqual(instSecond.inst_version,instFirst.inst_version);
    assert.equal((await get())[1].instVersion,null);
    const links=async()=> (await request('playlist',null,{headers:{accept:'application/vnd.kinojo.playback+json'}})).data.playback.urls;
    assert.ok((await links())[first.id+'.mp3']);
    assert.ok((await links())[first.id+'.inst-2'].endsWith(instSecond.inst_version+'?X-Amz-Expires=7200'));
    assert.equal((await request('playlist',null)).data.playback,undefined);
    const racingVersion=crypto.randomUUID();
    await db.query("select public.kinojo_home_bgm_v1('reserve-inst',$1,$2)",[admin,JSON.stringify({id:first.id,version:racingVersion})]);
    assert.equal((await uploadInst()).data.code,'INST_UNAVAILABLE');
    assert.equal((await request('delete',admin,{body:JSON.stringify({id:first.id})})).status,409);
    await db.query("select public.kinojo_home_bgm_v1('cancel-inst',$1,$2)",[admin,JSON.stringify({id:first.id,version:racingVersion})]);
    await db.exec(instRollback);
    assert.equal(Object.hasOwn((await get())[0],'instSlot'),false);
    await db.exec(instMigration);
    assert.equal((await get())[0].instVersion,instSecond.inst_version);
    await db.exec(videoMigration);
    // Use the production library shape for upload, revision, rollback and authorization.
    await db.exec('begin');
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261226030000_bgm_library.sql'),'utf8'));
    await db.exec('create function private.kinojo_notify_bgm() returns trigger language plpgsql as $$ begin return null; end $$;');
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261230131700_bgm_r2_upload.sql'),'utf8'));
    const swap=(expected='',token=admin)=>request('replace-audio&id='+first.id+(expected?'&expected='+expected:''),token,{
      headers:{'content-type':'audio/mpeg','x-bgm-extension':'mp3'},body:Buffer.from('ID3new-original-audio')});
    const old=(await request('list')).data.tracks.find(t=>t.id===first.id);
    assert.equal((await swap('',member)).status,403);
    rejectR2=true;
    assert.equal((await swap()).data.code,'R2_FAILED');
    assert.equal((await upload('오류')).data.code,'R2_FAILED');
    assert.equal((await request('list')).data.tracks.length,2);
    rejectR2=false;
    const revised=(await swap()).data.track;
    assert.equal(revised.audio_slot,1);
    for(const k of ['id','title','inst_version','play_count','like_count','sort_order','hasLyrics'])
      assert.equal(revised[k],old[k],k);
    assert.equal((await swap()).status,409);
    const revisedAgain=(await swap(revised.audio_version)).data.track;
    assert.equal(revisedAgain.audio_slot,2);
    assert.ok((await links())[first.id+'.audio-2'].endsWith(revisedAgain.audio_version+'?X-Amz-Expires=7200'));
    failPut=true;
    assert.equal((await swap(revisedAgain.audio_version)).status,502);
    failPut=false;
    assert.equal((await request('list')).data.tracks.find(t=>t.id===first.id).audio_version,revisedAgain.audio_version);
    objects.delete(first.id+'.audio-1');
    objects.delete(first.id+'.audio-2');
    await db.exec('rollback');
    const videoId='M7lc1UVf-VE';
    const videoUpdate=(fields, token=admin)=>request('update',token,{
      body:JSON.stringify({id:first.id,title:'첫 곡',sort_order:1,...fields})
    });
    assert.equal((await get())[0].youtubeId,null);
    assert.equal((await videoUpdate({youtubeUrl:'https://youtu.be/'+videoId},member)).status,403);
    for (const link of [
      'https://www.youtube.com/watch?v='+videoId+'&list=ignored',
      'https://youtu.be/'+videoId+'?si=ignored',
      'https://www.youtube.com/shorts/'+videoId,
      'https://www.youtube.com/live/'+videoId,
      'https://www.youtube.com/embed/'+videoId
    ]) {
      assert.equal((await videoUpdate({youtubeUrl:link})).status,200);
      assert.equal((await get())[0].youtubeId,videoId);
    }
    for (const link of ['https://youtube.com.example/watch?v='+videoId,'https://youtu.be/not-an-id','javascript:alert(1)',null]) {
      assert.equal((await videoUpdate({youtubeUrl:link})).data.code,'INVALID_YOUTUBE_URL');
    }
    assert.equal((await videoUpdate({})).status,200);
    assert.equal((await get())[0].youtubeId,videoId,'saved ID survives an older client update');
    assert.equal((await get())[1].youtubeId,null,'link only applies to the edited song');
    assert.equal((await request('list')).data.tracks[0].youtube_id,videoId);
    await db.exec(videoRollback);
    assert.equal(Object.hasOwn((await get())[0],'youtubeId'),false);
    await db.exec(videoMigration);
    assert.equal((await get())[0].youtubeId,videoId,'rollback preserves the saved link');
    assert.equal((await videoUpdate({youtubeUrl:''})).status,200);
    assert.equal((await get())[0].youtubeId,null);
    assert.equal((await request('lyrics&id='+first.id,null)).data.lyrics,null);
    const lrc='[00:00.00]<00:00.00>첫 <00:02.00>가사\n[00:04.00]다음 가사';
    const lyric={body:JSON.stringify({id:first.id,lyrics:lrc})};
    assert.equal((await request('update-lyrics',null,lyric)).status,401);
    assert.equal((await request('update-lyrics',member,lyric)).status,403);
    const plainLyrics = '시간 없는 가사\n\n다음 연';
    assert.equal((await request('update-lyrics',admin,{body:JSON.stringify({id:first.id,lyrics:plainLyrics})})).status,200);
    assert.equal((await request('lyrics&id='+first.id,null)).data.lyrics,plainLyrics);
    assert.equal((await request('update-lyrics',admin,{body:JSON.stringify({id:first.id,lyrics:'[00:01]'})})).data.code,'INVALID_LYRICS');
    assert.equal((await request('update-lyrics',admin,{body:JSON.stringify({id:first.id,lyrics:'[00:01]'+ '가'.repeat(8192)})})).data.code,'INVALID_LYRICS');
    assert.equal((await request('update-lyrics',admin,lyric)).status,200);
    assert.equal((await get())[0].hasLyrics,true);
    assert.equal((await request('lyrics&id='+first.id,null)).data.lyrics,lrc);
    assert.ok(!(await request('list')).data.tracks.some(track=>Object.hasOwn(track,'lyrics_lrc')));
    assert.equal((await request('update-lyrics',admin,{body:JSON.stringify({id:first.id,lyrics:''})})).status,200);
    assert.equal((await get())[0].hasLyrics,false);
    const update={body:JSON.stringify({id:second.id,title:'순서 이동',sort_order:0})};
    assert.equal((await request('update',member,update)).status,403);
    assert.equal((await request('update',admin,update)).status,200);
    assert.deepEqual((await get()).map(row=>row.title),['순서 이동','첫 곡']);
    const vote = (id, ip, token=null, method='POST', headers={}) => request('likes&id='+id,token,{
      method,headers:{...(ip?{'cf-connecting-ip':ip}:{}),...headers}
    });
    const ip='192.0.2.10';
    assert.equal((await vote(first.id, null, null, 'POST', {'x-forwarded-for':ip})).status,503);
    const initial=(await vote(first.id,ip,null,'GET')).data;
    assert.equal(initial.count,0);
    assert.equal(initial.liked,false);
    assert.equal(new Date(initial.resetsAt).getUTCHours(),15);
    assert.ok(initial.resetAfterMs>0 && initial.resetAfterMs<=86400000);
    const duplicates=await Promise.all([
      vote(first.id,ip),vote(first.id,ip,admin,'POST',{'x-forwarded-for':'198.51.100.2'}),
      vote(first.id,'::ffff:c000:20a',member),vote(first.id,ip)
    ]);
    assert.ok(duplicates.every(r=>r.status===200 && r.data.count===1 && r.data.liked));
    assert.equal((await vote(first.id,'192.0.2.11',null,'GET')).data.liked,false);
    assert.equal((await vote(first.id,'192.0.2.11')).data.count,2);
    assert.equal((await vote(second.id,ip)).data.count,1);
    const unavailable=(await vote(first.id,'not-an-ip',null,'GET')).data;
    assert.deepEqual([unavailable.count,unavailable.available,unavailable.liked],[2,false,false]);
    assert.equal((await vote(first.id,ip,null,'POST',{origin:'https://other.test'})).status,403);
    await db.exec(`update private.kinojo_home_bgm_daily_like set like_day=like_day-2 where track_id='${first.id}'`);
    assert.equal((await vote(first.id,ip,null,'GET')).data.liked,false);
    assert.equal((await vote(first.id,ip)).data.count,3);
    assert.equal((await db.query('select count(*)::int as count from private.kinojo_home_bgm_daily_like where track_id=$1',[first.id])).rows[0].count,1);
    const likeGrants=(await db.query(`select
      has_function_privilege('anon','public.kinojo_home_bgm_likes_v1(uuid,text,boolean)','execute') as anon,
      has_function_privilege('authenticated','public.kinojo_home_bgm_likes_v1(uuid,text,boolean)','execute') as authenticated,
      has_function_privilege('service_role','public.kinojo_home_bgm_likes_v1(uuid,text,boolean)','execute') as service,
      has_table_privilege('anon','private.kinojo_home_bgm_daily_like','select') as raw`)).rows[0];
    assert.deepEqual(likeGrants,{anon:false,authenticated:false,service:true,raw:false});
    // Upgrade an existing catalogue. A new browser cannot vote twice for the same member.
    await db.exec(`create table private.kinojo_bgm_library(singleton boolean,data jsonb);
      insert into private.kinojo_bgm_library values(true,'{"cats":[{"id":"a","public":true}],"tracks":{"${first.id}":{"cat":"a","public":true}}}');
      create function public.kinojo_web_session_validate_v320(text,boolean) returns jsonb language sql as $$
        select jsonb_build_object('ok',$1 in ('${admin}','${member}'),'profile',
          jsonb_build_object('id',case when $1='${admin}' then 101 else 102 end,'canLike',true))
      $$;`);
    const upgrade=folder=>fs.readFileSync(path.join(__dirname,'../supabase/'+folder+'/20261230033237_bgm_device_hearts.sql'),'utf8');
    await db.exec(upgrade('migrations'));
    const undoSql=folder=>fs.readFileSync(path.join(__dirname,'../supabase/'+folder+'/20261230041623_bgm_heart_remove.sql'),'utf8');
    await db.exec(undoSql('migrations'));
    const heart=(device,token,id)=>request('hearts'+(id?'&id='+id:''),token,{headers:{'x-bgm-device':device}});
    const a=crypto.randomUUID(),b=crypto.randomUUID(),c=crypto.randomUUID();
    assert.equal((await heart(a,null)).data.items[0].count,3);
    assert.equal((await vote(first.id,ip)).status,400);
    assert.equal((await heart(a,null,second.id)).status,403);
    assert.equal((await heart(a,null,first.id)).data.items[0].count,4);
    assert.deepEqual((await heart(a,member,first.id)).data.items[0],{id:first.id,count:4,liked:true,mine:false,undo:'device'});
    const votes=await Promise.all([heart(b,member,first.id),heart(b,member,first.id)]);
    assert.ok(votes.every(r=>r.data.items[0].count===5 && r.data.items[0].mine));
    assert.equal((await heart(c,member,first.id)).data.items[0].count,5);
    assert.equal((await heart(b,null)).data.items[0].liked,true);
    assert.equal((await heart(b,admin)).data.items[0].mine,false);
    assert.equal((await heart(c,admin)).data.items[0].liked,false);
    assert.equal((await heart(c,'expired',first.id)).status,401);
    assert.equal((await heart('invalid',null,first.id)).status,400);
    assert.equal((await db.query("select has_function_privilege('anon','public.kinojo_bgm_hearts_v2(uuid,text,uuid)','execute') as ok")).rows[0].ok,false);
    const undo=(device,token,kind)=>request('unheart&id='+first.id+'&remove='+kind,token,{headers:{'x-bgm-device':device}});
    assert.equal((await undo(b,null,'device')).data.items[0].count,5);
    assert.equal((await undo(b,admin,'member')).data.items[0].count,5);
    assert.equal((await undo(b,admin,'device')).data.items[0].undo,null);
    assert.equal((await undo(c,member,'invalid')).status,400);
    assert.equal((await undo(c,'expired','member')).status,401);
    const removals=await Promise.all([undo(c,member,'member'),undo(b,member,'member')]);
    assert.ok(removals.every(r=>r.data.items[0].count===4&&!r.data.items[0].mine));
    assert.equal((await undo(a,null,'device')).data.items[0].count,3);
    assert.equal((await undo(a,null,'device')).data.items[0].count,3);
    assert.equal((await heart(a,null,first.id)).data.items[0].count,4);
    assert.equal((await db.query("select has_function_privilege('anon','public.kinojo_bgm_hearts_v3(uuid,text,uuid,text)','execute') as ok")).rows[0].ok,false);
    await db.exec(undoSql('rollbacks'));
    await db.exec(upgrade('rollbacks'));
    failPut=true;
    assert.equal((await upload('실패')).status,502);
    assert.equal((await get()).length,2);
    let pending=(await request('list')).data.tracks.find(t=>t.state==='UPLOADING');
    assert.equal(pending.canDelete,false);
    await db.query("update private.kinojo_home_bgm set created_at=now()-interval '6 minutes' where id=$1",[pending.id]);
    assert.equal((await request('delete',admin,{body:JSON.stringify({id:pending.id})})).status,200);
    const del={body:JSON.stringify({id:first.id})};
    assert.equal((await request('diagnostics',member)).status,403);
    const health=(await request('diagnostics',admin)).data;
    assert.ok(health.worker.ok&&health.jobs.ok&&health.r2.ok&&health.storage.ok);
    const untouched=[...r2.keys()].filter(k=>!k.includes('/'+first.id+'.'));
    const owned=()=>[...r2.keys()].filter(k=>k.includes('/'+first.id+'.'));
    const before=owned().length;
    assert.ok(before>1);
    assert.equal((await request('delete',member,del)).status,403);
    partial=true;
    assert.equal((await request('delete',admin,del)).status,502);
    partial=false;failR2Delete=true;
    assert.equal((await request('delete',admin,del)).status,502);
    assert.equal(owned().length,before);
    failR2Delete=false;failDelete=true;
    assert.equal((await request('delete',admin,del)).status,502);
    assert.equal((await get()).length,1);
    assert.equal((await recordPlay(first.id)).status,404);
    assert.equal((await request('lyrics&id='+first.id,null)).data.code,'TRACK_UNAVAILABLE');
    assert.equal(objects.size,4);
    failDelete=false;
    assert.equal((await request('delete',admin,del)).status,200);
    assert.equal(objects.size,1);
    assert.equal(owned().length,0);
    assert.deepEqual([...r2.keys()],untouched);
    assert.equal(objects.has(first.id+'.inst-1') || objects.has(first.id+'.inst-2'),false);
    assert.equal((await vote(first.id,ip)).status,404);
    assert.equal((await db.query('select count(*)::int as count from private.kinojo_home_bgm_daily_like where track_id=$1',[first.id])).rows[0].count,0);
    assert.deepEqual(await coverCatalog(),{});
    assert.equal((await db.query('select count(*)::int as count from private.kinojo_home_bgm_covers')).rows[0].count,0);
    await db.exec(coverRollback);
    assert.equal((await db.query("select has_function_privilege('service_role',$1,'execute') as access",[signature])).rows[0].access,false);
    await db.exec(likesRollback);
    assert.equal((await db.query('select like_count::int from private.kinojo_home_bgm where id=$1',[second.id])).rows[0].like_count,1);
    assert.equal((await db.query(`select has_function_privilege('service_role','public.kinojo_home_bgm_likes_v1(uuid,text,boolean)','execute') as access`)).rows[0].access,false);
    const badOrigin=await request('list',admin,{headers:{origin:'https://other.test'}});
    assert.equal(badOrigin.status,403);
    await db.exec(`insert into private.kinojo_home_bgm(id,extension,title,bytes,sort_order,state)
      select gen_random_uuid(),'mp3','fixture',100,99,'READY' from generate_series(1,19)`);
    failPut=false;
    const oldCalls=putCalls;
    assert.equal((await upload('상한')).data.code,'TRACK_LIMIT');
    assert.equal(putCalls,oldCalls);
    await request('update-lyrics',admin,{body:JSON.stringify({id:second.id,lyrics:lrc})});
    await db.exec(rollback);
    assert.equal((await get()).some(t=>Object.hasOwn(t,'hasLyrics')),false);
    assert.equal((await db.query('select lyrics_lrc from private.kinojo_home_bgm where id=$1',[second.id])).rows[0].lyrics_lrc,lrc);
  } finally { await db.close(); }
});

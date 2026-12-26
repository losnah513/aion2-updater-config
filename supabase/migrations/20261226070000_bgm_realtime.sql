-- Read-only subscription. No visitor write policy or private BGM table grants.
create policy kinojo_bgm_receive on realtime.messages
for select to anon
using (extension = 'broadcast' and topic = 'kinojo:bgm:v1'
       and (select realtime.topic()) = 'kinojo:bgm:v1');

create function private.kinojo_notify_bgm() returns trigger
language plpgsql security definer set search_path = pg_catalog
as $$
begin
  -- Multiple row changes in the same transaction need just one invalidation.
  if current_setting('kinojo.bgm_notified', true) is distinct from 'yes' then
    perform realtime.send('{}'::jsonb, 'changed', 'kinojo:bgm:v1', true);
    perform set_config('kinojo.bgm_notified', 'yes', true);
  end if;
  return null;
exception when others then
  -- A temporary Realtime outage must not prevent a save.
  raise warning 'BGM notification unavailable (%)', SQLSTATE;
  return null;
end;
$$;
revoke all on function private.kinojo_notify_bgm() from public, anon, authenticated;

create trigger kinojo_bgm_metadata_changed
after update of data on private.kinojo_bgm_library
for each row when (
  old.data->'tracks' is distinct from new.data->'tracks'
  or old.data->'settings' is distinct from new.data->'settings'
  or old.data->'cats' is distinct from new.data->'cats'
) execute function private.kinojo_notify_bgm();

-- New uploads are invisible until the admin commits the library metadata.
create trigger kinojo_bgm_track_changed
after update of title, sort_order, lyrics_lrc, youtube_id, inst_slot, inst_version, state, extension
on private.kinojo_home_bgm
for each row when (
  (old.state = 'READY' or new.state = 'READY') and
  (old.title, old.sort_order, old.lyrics_lrc, old.youtube_id, old.inst_slot, old.inst_version, old.state, old.extension)
  is distinct from
  (new.title, new.sort_order, new.lyrics_lrc, new.youtube_id, new.inst_slot, new.inst_version, new.state, new.extension)
) execute function private.kinojo_notify_bgm();

create trigger kinojo_bgm_track_removed
after delete on private.kinojo_home_bgm
for each row when (old.state = 'READY') execute function private.kinojo_notify_bgm();

create trigger kinojo_bgm_art_changed
after insert or update of version or delete on private.kinojo_home_bgm_covers
for each row execute function private.kinojo_notify_bgm();

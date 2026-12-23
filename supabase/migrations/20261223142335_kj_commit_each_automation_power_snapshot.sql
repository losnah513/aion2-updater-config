create or replace function private.kj_checkpoint_power() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.lookup_batches b join public.extension_character_payloads p on p.session_id=b.session_id
 where b.session_id=new.session_id and b.source='server_automation' and p.id=new.payload_id and p.master_sync_status is distinct from 'synced' and coalesce(p.intake_status,'') not like 'quarantined%') then
  begin
   perform public.kinojo_master_sync_payload(new.payload_id);
  exception when others then
   raise warning 'power checkpoint deferred for payload %, SQLSTATE %',new.payload_id,SQLSTATE;
  end;
 end if;
 return null;
end $$;
revoke all on function private.kj_checkpoint_power() from public,anon,authenticated;
create constraint trigger kj_checkpoint_power after insert or update of target_status,payload_id on public.lookup_session_targets deferrable initially deferred for each row when(new.target_status='lookup_done' and new.payload_id is not null) execute function private.kj_checkpoint_power();

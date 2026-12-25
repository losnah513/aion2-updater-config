-- Restore the web bundle first. Retain private receipts for recovery.
do $rollback$
declare
  src text := pg_get_functiondef('public.kinojo_web_notification_summary_v316(text)'::regprocedure);
begin
  src := replace(src,'return private.kj_with_notice_receipts(','return ');
  src := replace(src,E'\n  ));\nend;',E'\n  );\nend;');
  if md5(src)<>'1d4195105cfae4d36b1a372d85aabf3f' then
    raise exception 'Review notification summary changes before rollback';
  end if;
  execute src;
end $rollback$;
drop function public.kinojo_ack_admin_notices(text,text[]);
drop function private.kj_with_notice_receipts(jsonb);
drop function private.kj_admin_notice_keys(jsonb);
notify pgrst,'reload schema';

do $test$
declare
  s jsonb := '{"memberId":-1,"calendarAlerts":[{"at":"2026-12-25","kind":"failure","msg":"  일정   안내 "},{"at":"2026-12-23","kind":"failure","msg":"일정 안내"}],"latestCodeRequest":{"id":1,"requestId":"new"},"latestSupportRequest":{"id":2},"latestImageRequest":{"requestId":"abc"}}';
begin
  if (select array_agg(event_key order by event_key) from private.kj_admin_notice_keys(s))
     is distinct from array['CALENDAR:["failure","일정 안내"]','CODE_REQUEST:new','FORCE_REQUEST:2','IMAGE_REQUEST:abc']
    then raise exception 'wrong notice keys';end if;
  if private.kj_with_notice_receipts(s)->'confirmedNoticeKeys' is distinct from '[]'::jsonb
     or exists(select from private.kj_admin_notice_keys('{"calendarAlerts":null}'))
    then raise exception 'receipt isolation failed';end if;
  if has_table_privilege('anon','private.kj_admin_notice_receipts','SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated','private.kj_admin_notice_receipts','SELECT,INSERT,UPDATE,DELETE')
    or has_function_privilege('anon','private.kj_with_notice_receipts(jsonb)','execute')
    or not has_function_privilege('anon','public.kinojo_ack_admin_notices(text,text[])','execute')
    then raise exception 'unexpected permissions';end if;
  if public.kinojo_ack_admin_notices(null,array['x'])->>'code' is distinct from 'SESSION_INVALID'
    then raise exception 'missing session accepted';end if;
end $test$;

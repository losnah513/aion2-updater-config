-- Retire only the confirmed false alarm from the eight-item live notification queue.
-- Run after the first successful refresh. Do not clear any other notices or receipts.
update private.kj_patch_watch
set notices=coalesce((select jsonb_agg(x order by ord)
 from jsonb_array_elements(notices) with ordinality a(x,ord)
 where x <> '{"at":"2026-12-25T01:18:00.132287+00:00","kind":"failure","msg":"만렙노트 매칭표 확인 실패 · 공식 일정 유지"}'::jsonb),'[]'::jsonb)
where id and secondary='42개 서버 일치 (20261224)' and secondary_request is null
  and secondary_started_at is not null and notices @> '[{"at":"2026-12-25T01:18:00.132287+00:00"}]'::jsonb;

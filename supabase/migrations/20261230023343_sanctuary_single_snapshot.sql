-- Evaluate the stable transition snapshot once per call for both projections.
-- Preserve the existing private function identity, owner and grants.
set local lock_timeout = '2s';
do $guard$
begin
  if to_regprocedure('private.kinojo_sm_transition_snapshot_v445(date)') is null then
    raise exception 'Missing transition snapshot v445';
  end if;
end
$guard$;

CREATE OR REPLACE FUNCTION private.kinojo_sm_transition_snapshot_v445(p_month date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'private'
AS $function$
  with raw_snapshot as materialized (
    select private.kinojo_sm_transition_snapshot_raw_v445(p_month) as payload
  )
  select payload||jsonb_build_object(
    'scopeHash',
    private.kinojo_sm_transition_scope_hash_v445(payload->'targets')
  )
  from raw_snapshot
$function$;

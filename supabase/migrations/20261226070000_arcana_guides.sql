begin;
create table if not exists private.arcana_guides (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  fingerprint bytea not null,
  payload text not null check (octet_length(payload) <= 262144)
);
alter table private.arcana_guides enable row level security;
revoke all on private.arcana_guides from public, anon, authenticated;
create index if not exists arcana_guides_created on private.arcana_guides(created_at);
create index if not exists arcana_guides_match on private.arcana_guides(fingerprint);

-- Preserve target order by keeping the original JSON string.
create function public.kj_arcana_share(p_payload text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  doc jsonb;
  key_hash bytea;
  saved uuid;
begin
  if p_payload is null or octet_length(p_payload)>262144 then raise exception 'invalid size'; end if;
  doc := p_payload::jsonb;
  if (doc->>'v'='1' and jsonb_typeof(doc->'profile'->'equipped')='object'
      and jsonb_typeof(doc->'profile'->'rows')='array'
      and jsonb_typeof(doc->'routes'->0->'meta'->'rows')='array'
      and jsonb_typeof(doc->'routes'->0->'cards')='object'
      and jsonb_typeof(doc->'view')='object' and jsonb_typeof(doc->'comment')='string'
      and (doc - array['v','name','job','profile','active','passive','priority','routes','index','view','comment','parent'])='{}'::jsonb
      and jsonb_typeof(doc->'active')='object' and jsonb_typeof(doc->'passive')='object'
      and jsonb_array_length(doc->'routes') between 1 and 3
      and (doc->>'index')::integer between 0 and jsonb_array_length(doc->'routes')-1
      and length(doc->>'comment')<=200) is not true then raise exception 'invalid guide'; end if;
  key_hash := sha256(convert_to(p_payload,'UTF8'));
  perform pg_advisory_xact_lock(26072601);
  select id into saved from private.arcana_guides where fingerprint=key_hash
    and payload=p_payload and created_at>now()-interval '90 days' limit 1;
  if saved is not null then return saved; end if;
  if exists(select 1 from private.arcana_guides where created_at>now()-interval '1 minute' offset 59)
    or exists(select 1 from private.arcana_guides where created_at>now()-interval '1 day' offset 999)
    then raise exception 'guide limit'; end if;
  delete from private.arcana_guides where created_at<=now()-interval '90 days';
  -- Bound the anonymous store without removing any unexpired guides.
  if (select coalesce(sum(pg_column_size(payload)),0) from private.arcana_guides)
      + octet_length(p_payload) > 67108864 then raise exception 'guide capacity'; end if;
  insert into private.arcana_guides(fingerprint,payload) values(key_hash,p_payload) returning id into saved;
  return saved;
end $$;

create function public.kj_arcana_guide(p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select payload from private.arcana_guides where id=p_id and created_at>now()-interval '90 days'
$$;
revoke all on function public.kj_arcana_share(text), public.kj_arcana_guide(uuid) from public;
grant execute on function public.kj_arcana_share(text), public.kj_arcana_guide(uuid) to anon, authenticated;
-- Reads expire immediately. Also clean up during periods with no new shares.
do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('kj-arcana-guide-expiry','17 19 * * *',
      $task$delete from private.arcana_guides where created_at<=now()-interval '90 days'$task$);
  end if;
end $$;
notify pgrst, 'reload schema';
commit;

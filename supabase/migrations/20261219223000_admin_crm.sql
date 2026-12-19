-- Profile creation is already trigger-only under RLS. Close the redundant
-- insert grant too, including explicit column grants on privileged fields.
revoke insert on public.profiles from public, anon, authenticated;
revoke insert (is_admin,account_type), update (is_admin,account_type) on public.profiles from public, anon, authenticated;

create function public.admin_session_role(actor uuid, sid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when p.is_admin then 'manage' else 'read' end
    from auth.sessions s
    join auth.users u on u.id=s.user_id
    join auth.mfa_factors f on f.user_id=s.user_id and f.id=s.factor_id
    join public.profiles p on p.id=s.user_id
    where s.id=sid and s.user_id=actor and s.aal='aal2' and s.oauth_client_id is null
      and (s.not_after is null or s.not_after>now()) and f.status='verified'
      and p.account_type='team' and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
      and lower(u.email) ~ '^[^@]+@(rutherford\.fr|veoria\.fr|studiodelaroche\.fr)$'
$$;
revoke all on function public.admin_session_role(uuid,uuid) from public, anon, authenticated;
grant execute on function public.admin_session_role(uuid,uuid) to service_role;

-- A grant is per named administrator, confirmed address and company.
-- Never infer an entitlement from a domain, sales activity or shared client.
create schema rutherford_crm;
revoke all on schema rutherford_crm from public, anon, authenticated, service_role;
create table rutherford_crm.access (
  actor uuid not null references auth.users(id) on delete cascade,
  email text not null check (email=lower(email)),
  company text not null check (company in ('R','V')),
  granted_at timestamptz not null default now(),
  primary key(actor,company)
);
alter table rutherford_crm.access enable row level security;
revoke all on rutherford_crm.access from public, anon, authenticated, service_role;
create function public.admin_crm_scope(actor_id uuid, session_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(g.company order by g.company),array[]::text[])
    from rutherford_crm.access g
    join auth.users u on u.id=g.actor and lower(u.email)=g.email
    where g.actor=actor_id and public.admin_session_role(actor_id,session_id)='manage'
      and split_part(g.email,'@',2) in ('rutherford.fr','veoria.fr')
$$;
revoke all on function public.admin_crm_scope(uuid,uuid) from public, anon, authenticated;
grant execute on function public.admin_crm_scope(uuid,uuid) to service_role;

-- Private per-company projections, with no contact records, notes or photos.
create table rutherford_crm.snapshots (
  company text primary key check (company in ('R','V')),
  as_of timestamptz not null,
  deals jsonb not null check(jsonb_typeof(deals)='array' and jsonb_array_length(deals)>0),
  orgs jsonb not null check(jsonb_typeof(orgs)='array')
);
alter table rutherford_crm.snapshots enable row level security;
revoke all on rutherford_crm.snapshots from public, anon, authenticated, service_role;

-- Server-only. The SQL read derives the authorized companies again, even if the
-- web request ran concurrently with an administrator revoking access.
create function public.admin_crm_read(actor_id uuid, session_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  allowed text[] := public.admin_crm_scope(actor_id,session_id);
  result jsonb;
begin
  if cardinality(allowed)=0 then return null; end if;
  select jsonb_agg(to_jsonb(s) order by s.company) into result
    from rutherford_crm.snapshots s where s.company=any(allowed);
  if result is null or jsonb_array_length(result)<>cardinality(allowed) then return null; end if;
  insert into public.admin_audit_log(actor_id,action,target_type,summary)
    values (actor_id,'crm.read','crm','Consultation CRM');
  return result;
end $$;

-- Atomic replacement of authorized snapshots, with concurrency and shrink guards.
create function public.admin_crm_refresh(actor_id uuid, session_id uuid, payload jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  allowed text[] := public.admin_crm_scope(actor_id,session_id);
  part jsonb;
  current_row rutherford_crm.snapshots%rowtype;
begin
  if cardinality(allowed)=0 or payload is null or jsonb_typeof(payload)<>'array'
    or jsonb_array_length(payload)<>cardinality(allowed) then return false; end if;
  for current_row in select * from rutherford_crm.snapshots s
    where s.company=any(allowed) order by s.company for update loop
    select value into strict part from jsonb_array_elements(payload) where value->>'company'=current_row.company;
    if current_row.as_of<>(part->>'previous')::timestamptz or (part->>'previous') is null
      or current_row.as_of>now()-interval '1 minute'
      or jsonb_array_length(part->'deals')<jsonb_array_length(current_row.deals)*0.90
      or exists(select from jsonb_array_elements(part->'deals') where value->>'b' is distinct from current_row.company)
      then raise exception 'CRM refresh rejected'; end if;
    update rutherford_crm.snapshots set deals=part->'deals',orgs=part->'orgs',as_of=now()
      where company=current_row.company;
  end loop;
  if (select count(*) from rutherford_crm.snapshots s where s.company=any(allowed))<>cardinality(allowed)
    then raise exception 'Missing CRM snapshot'; end if;
  insert into public.admin_audit_log(actor_id,action,target_type,summary)
    values (actor_id,'crm.refresh','crm','Actualisation depuis Pipedrive');
  return true;
end $$;
revoke all on function public.admin_crm_read(uuid,uuid),public.admin_crm_refresh(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_read(uuid,uuid),public.admin_crm_refresh(uuid,uuid,jsonb) to service_role;

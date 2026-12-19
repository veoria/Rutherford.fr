-- Historical reporting only. No changes to customer, ticket or CRM ownership.
create table public.reseller_activity (
  key text primary key check (key ~ '^(deal|ticket|cv):[0-9]+$'),
  gid text unique check (gid ~ '^[0-9]+$'),
  ref bigint unique,
  company text not null,
  country text not null,
  machine text not null,
  domain text,
  source text check (source = 'X-Rite'),
  eligibility text check (eligibility in ('eligible','rejected','review')),
  validated date,
  won date,
  po text,
  ticket date,
  snapshot date not null,
  org_id uuid references public.organizations(id) on delete set null,
  excluded boolean not null default false,
  version int not null default 0,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  check (not excluded or org_id is null),
  check (case when ticket is not null then validated is null and won is null and gid is not null
              else validated is not null or won is not null end),
  check (won is null or ref is not null),
  check (validated is null or gid is not null)
);
create index reseller_activity_by_org on public.reseller_activity (org_id,key) where not excluded;
alter table public.reseller_activity enable row level security;
revoke all on public.reseller_activity from public, anon, authenticated;
grant select,insert,update on public.reseller_activity to service_role;

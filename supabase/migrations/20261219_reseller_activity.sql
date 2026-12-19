-- Historical reporting only. No changes to customer, ticket or CRM ownership.
create table public.reseller_activity (
  key text primary key check (key ~ '^(deal|ticket|cv):[0-9]+$'),
  gid text unique check (gid ~ '^[0-9]+$'),
  ref bigint unique,
  company text not null,
  country text not null,
  machine text not null,
  press jsonb check (press is null or (
    ticket is null and ref is not null and jsonb_typeof(press) = 'object'
    and press ? 'model'
    and (press - array['model','year','serial','units','keys','console','format','coater','identification','configuration']) = '{}'::jsonb
  )),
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

-- Reseller-owned contact details never follow a deal to another reseller.
create table public.reseller_client_files (
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_key text not null,
  company text not null,
  country text not null,
  person text not null,
  email text not null,
  phone text not null,
  notes text not null,
  action text not null,
  due text not null,
  stages jsonb not null default '{}'::jsonb check (jsonb_typeof(stages)='object'),
  version int not null check (version > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (org_id,client_key)
);
alter table public.reseller_client_files enable row level security;
revoke all on public.reseller_client_files from public, anon, authenticated;
grant select,insert,update on public.reseller_client_files to service_role;

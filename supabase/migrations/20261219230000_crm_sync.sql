-- Server jobs have no interactive admin session and can never read a snapshot.
-- Claim returns only version and size. Leases expire even after a worker crash.
create table rutherford_crm.jobs (
  source text primary key check (source in ('pipedrive','products_R','products_V')),
  lease uuid, started_at timestamptz, succeeded_at timestamptz, failed_at timestamptz
);
insert into rutherford_crm.jobs(source) values ('pipedrive'),('products_R'),('products_V');
create table rutherford_crm.catalogs (
  company text primary key check (company in ('R','V')),
  provider_id bigint not null unique check (provider_id>0),
  as_of timestamptz not null,
  products jsonb not null check (jsonb_typeof(products)='array')
);
alter table rutherford_crm.jobs enable row level security;
alter table rutherford_crm.catalogs enable row level security;
revoke all on rutherford_crm.jobs,rutherford_crm.catalogs from public,anon,authenticated,service_role;

create function public.crm_sync_claim(job text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  ticket uuid;
  parts jsonb;
begin
  update rutherford_crm.jobs set lease=gen_random_uuid(),started_at=now()
    where source=job and (started_at is null or started_at<now()-interval '3 minutes')
    returning lease into ticket;
  if ticket is null then return null; end if;
  if job='pipedrive' then
    select jsonb_agg(jsonb_build_object('company',s.company,'as_of',s.as_of,
      'count',jsonb_array_length(s.deals)) order by s.company)
      into parts from rutherford_crm.snapshots s;
    if jsonb_array_length(parts) is distinct from 2 then raise exception 'Missing CRM snapshot'; end if;
  end if;
  return jsonb_build_object('ticket',ticket,'parts',parts);
end $$;

-- A job may only publish complete data to its own destination. The two
-- pipelines commit together and compare versions against manual refreshes.
create function public.crm_sync_finish(job text, ticket uuid, payload jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  part jsonb;
  s rutherford_crm.snapshots%rowtype;
  prev rutherford_crm.catalogs%rowtype;
  brand text;
  tenant bigint;
begin
  perform from rutherford_crm.jobs where source=job and lease=ticket
    and started_at>now()-interval '3 minutes' for update;
  if not found then return false; end if;
  if payload is null then
    update rutherford_crm.jobs set lease=null,failed_at=now() where source=job;
    return false;
  end if;
  if job='pipedrive' then
    if jsonb_typeof(payload)<>'array' or jsonb_array_length(payload)<>2
      or (select count(*) from rutherford_crm.snapshots)<>2
      or exists(select from jsonb_array_elements(payload) p,
        jsonb_array_elements(p->'deals') d group by d->>'id' having count(*)>1 or d->>'id' is null)
      then raise exception 'Invalid batch'; end if;
    for s in select * from rutherford_crm.snapshots order by company for update loop
      select value into strict part from jsonb_array_elements(payload) where value->>'company'=s.company;
      if s.as_of is distinct from (part->>'previous')::timestamptz
        or jsonb_array_length(part->'deals')<jsonb_array_length(s.deals)*0.90
        or exists(select from jsonb_array_elements(part->'deals') where value->>'b' is distinct from s.company)
        or exists(select d->>'o' from jsonb_array_elements(part->'deals') d where d->>'o' is not null
          except select o->>'id' from jsonb_array_elements(part->'orgs') o)
        or exists(select o->>'id' from jsonb_array_elements(part->'orgs') o
          except select d->>'o' from jsonb_array_elements(part->'deals') d where d->>'o' is not null)
        then raise exception 'Stale or incomplete CRM update'; end if;
      update rutherford_crm.snapshots set deals=part->'deals',orgs=part->'orgs',as_of=now()
        where company=s.company;
    end loop;
  else
    brand:=right(job,1);
    tenant:=(payload->>'provider_id')::bigint;
    select * into prev from rutherford_crm.catalogs where company=brand for update;
    if payload->>'company' is distinct from brand or
       (prev.company is not null and (prev.provider_id<>tenant or
          jsonb_array_length(payload->'products')<jsonb_array_length(prev.products)*0.90))
       or exists(select from jsonb_array_elements(payload->'products') p
          group by p->>'id' having count(*)>1 or p->>'id' is null)
       then raise exception 'Invalid catalog'; end if;
    insert into rutherford_crm.catalogs(company,provider_id,as_of,products)
      values(brand,tenant,now(),payload->'products')
      on conflict (company) do update set as_of=excluded.as_of,products=excluded.products;
  end if;
  update rutherford_crm.jobs set lease=null,succeeded_at=now() where source=job;
  insert into public.admin_audit_log(action,target_type,summary,metadata)
    values('crm.auto_sync','crm','Synchronisation automatique',jsonb_build_object('source',job));
  return true;
end $$;

create function public.admin_crm_catalogs(actor_id uuid,session_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(c) order by c.company),'[]'::jsonb)
  from rutherford_crm.catalogs c where c.company=any(public.admin_crm_scope(actor_id,session_id))
$$;
revoke all on function public.crm_sync_claim(text),public.crm_sync_finish(text,uuid,jsonb),
  public.admin_crm_catalogs(uuid,uuid) from public,anon,authenticated;
grant execute on function public.crm_sync_claim(text),public.crm_sync_finish(text,uuid,jsonb),
  public.admin_crm_catalogs(uuid,uuid) to service_role;

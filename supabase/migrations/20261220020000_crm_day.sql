-- Task state is separate from the imported deal, role, and campaign data.
create table rutherford_crm.day_actions (
  company text not null check(company in ('R','V')),
  deal bigint not null check(deal>0),
  agent text not null check(agent in ('sales','network','campaigns')),
  actor uuid not null references auth.users(id) on delete cascade,
  status text not null check(status in ('done','later')),
  changed date not null, source_version text not null,
  primary key(company,deal,agent,actor)
);
-- One current anonymous work list per brand, without names, contact data or prose.
create table rutherford_crm.day_runs (
  company text primary key check(company in ('R','V')),
  source_at timestamptz not null, generated_at timestamptz not null, summary jsonb not null
);
alter table rutherford_crm.day_actions enable row level security;
alter table rutherford_crm.day_runs enable row level security;
revoke all on rutherford_crm.day_actions,rutherford_crm.day_runs from public,anon,authenticated,service_role;

create function rutherford_crm.day_owner(tenant text) returns uuid
language sql stable set search_path='' as $$
 select a.actor from rutherford_crm.access a
 join auth.users u on u.id=a.actor and a.email=lower(u.email)
 join public.profiles p on p.id=u.id and p.is_admin and p.account_type='team'
 where a.company=tenant and u.email_confirmed_at is not null and u.deleted_at is null
   and (u.banned_until is null or u.banned_until<now())
   and split_part(a.email,'@',2) in ('rutherford.fr','veoria.fr')
   and (select count(distinct actor) from rutherford_crm.access)=1
   and exists(select from auth.mfa_factors f where f.user_id=a.actor and f.status='verified')
$$;
revoke all on function rutherford_crm.day_owner(text) from public,anon,authenticated,service_role;

-- Only the minimum input for the three rule sets. Contact details stay in SQL.
create function rutherford_crm.day_input(tenant text,owner_id uuid,with_names boolean) returns jsonb
language sql stable set search_path='' as $$
 with snap as materialized (
    select * from rutherford_crm.snapshots where company=tenant
 ), orgs as (
    select (o->>'id')::bigint id, o->>'name' as name from snap,jsonb_array_elements(orgs) o
 ), audiences as (
    select a.deal_id, count(distinct lower(c.data->>'email')) as n,
      case when count(distinct coalesce(c.data->>'language',''))=1 then min(c.data->>'language') end as lang
    from rutherford_crm.contact_assignments(tenant) a
    join rutherford_crm.contacts c on c.company=a.brand_id and c.person=a.person_id
    where a.assigned_role in ('direct','end') and c.company=tenant
      and c.data @> '{"eligible":true,"marketing":"Abonné"}' and coalesce(c.data->>'email','')<>''
    group by a.deal_id
 ), parties as (
    select deal,jsonb_agg(distinct role order by role) as roles
    from rutherford_crm.deal_parties where company=tenant group by deal
 ), rows as (
    select d, o.name, n.revision, coalesce(p.roles,'[]') as roles, a.n, a.lang,
      (r.won is not null or nullif(trim(r.po),'') is not null) as historical_order,
      case when r.org_id is not null or r.source='X-Rite' or o.name ~* '(x[ -]?rite|digital view|dealer|reseller|distributor|revendeur|apporteur)' or x.data->>'role' in ('distributor','reseller','other')
        or coalesce(x.data->>'distributor','')<>'' or coalesce(x.data->>'reseller','')<>'' then 'partner' end hint,
      concat_ws('/',d->>'g',d->>'u',coalesce(n.revision,0),d->>'s',coalesce(r.version,0),r.won,r.po is not null,r.org_id is not null) as row_version
    from snap cross join jsonb_array_elements(snap.deals) d
    left join public.reseller_activity r on tenant='R' and not r.excluded and r.ref=(d->>'id')::bigint
    left join orgs o on o.id=(d->>'o')::bigint
    left join rutherford_crm.org_channels x on x.company=tenant and x.org_id=(d->>'o')::bigint
    left join parties p on p.deal=(d->>'id')::bigint
    left join rutherford_crm.deal_networks n on n.company=tenant and n.deal=(d->>'id')::bigint
    left join audiences a on a.deal_id=(d->>'id')::bigint
    where d->>'b'=tenant and d->>'s' in ('won','open')
 )
 select jsonb_build_object('brand',tenant,'asOf',s.as_of,'contactsAt',j.succeeded_at,
    'deals',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id',d->'id','b',tenant,'s',d->'s','g',d->'g','o',d->'o','u',d->'u','a',d->'a','w',d->'w',
      'todo',d->'todo','due',d->'due','po',case when historical_order or coalesce(trim(d->>'po'),'')<>'' then 'yes' end,
      'orgName',case when with_names then name end,
      'roles',roles,'partnerHint',hint,'emailCount',coalesce(n,0),'language',lang
    ))) from rows),'[]'),
    'actions',coalesce((select jsonb_object_agg(k.agent||':'||k.deal,k.status)
     from rutherford_crm.day_actions k join rows r on (r.d->>'id')::bigint=k.deal
     where k.actor=owner_id and k.company=tenant and k.source_version=r.row_version
       and (k.status='done' or k.changed=(now() at time zone 'Europe/Paris')::date)),'{}'))
 from snap s join rutherford_crm.jobs j on j.source='contacts'
$$;
revoke all on function rutherford_crm.day_input(text,uuid,boolean) from public,anon,authenticated,service_role;

create function public.admin_crm_day(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 b text:=request->>'brand'; op text:=request->>'action';
 ref bigint:=(request->>'deal')::bigint; kind text:=split_part(request->>'id',':',1);
 ver text; result jsonb;
begin
 if b is null or b not in ('R','V') or not (b=any(public.admin_crm_scope(actor_id,session_id)))
    or op is null or op not in ('list','done','later','reopen') then return null; end if;
 if op='list' then
   result:=rutherford_crm.day_input(b,actor_id,true);
 else
   if kind is null or kind not in ('sales','network','campaigns') or ref is null or ref<=0 or
     request->>'id' is distinct from kind||':'||ref then return null; end if;
   select concat_ws('/',d->>'g',d->>'u',coalesce(n.revision,0),d->>'s',coalesce(r.version,0),r.won,r.po is not null,r.org_id is not null) into ver
     from rutherford_crm.snapshots s cross join jsonb_array_elements(s.deals) d
     left join public.reseller_activity r on b='R' and not r.excluded and r.ref=(d->>'id')::bigint
     left join rutherford_crm.deal_networks n on n.company=b and n.deal=(d->>'id')::bigint
     where s.company=b and d->>'b'=b and d->>'id'=request->>'deal' and (d->>'s'='open' or (kind='network' and d->>'s'='won')) for share of s;
   if ver is null then return null; end if;
   if op='reopen' then
     delete from rutherford_crm.day_actions where company=b and actor=actor_id and deal=ref and agent=kind;
   else
     insert into rutherford_crm.day_actions(company,deal,agent,actor,status,changed,source_version)
       values(b,ref,kind,actor_id,op,(now() at time zone 'Europe/Paris')::date,ver)
       on conflict(company,deal,agent,actor) do update set status=excluded.status,
         changed=excluded.changed, source_version=excluded.source_version;
   end if;
   result:='{"ok":true}';
 end if;
 insert into public.admin_audit_log(actor_id,action,target_type,summary,metadata)
 values(actor_id,'crm.day.'||op,'crm','Ma journée',jsonb_build_object('company',b,'deal',ref,'agent',kind));
 return result;
end $$;
revoke all on function public.admin_crm_day(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_day(uuid,uuid,jsonb) to service_role;

-- No browser endpoint accepts arguments for this service-only job.
create function public.crm_daily_briefing(tenant text,summary jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 owner_id uuid:=rutherford_crm.day_owner(tenant);
 stamp timestamptz;
begin
 if owner_id is null or tenant is null or tenant not in ('R','V') then return null; end if;
 if summary is null then return rutherford_crm.day_input(tenant,owner_id,false); end if;
 select as_of into stamp from rutherford_crm.snapshots where company=tenant for share;
 if stamp is null or stamp<now()-interval '75 minutes' or stamp is distinct from (summary->>'asOf')::timestamptz
    or not exists(select from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes'
      and succeeded_at=(summary->>'contactsAt')::timestamptz)
    or jsonb_typeof(summary->'items') is distinct from 'array' then return null; end if;
 if jsonb_array_length(summary->'items')>75 or exists(
    select from jsonb_array_elements(summary->'items') i
    where coalesce(i->>'agent','') not in ('sales','network','campaigns')
    or coalesce(i->>'priority','') not in ('1','2','3')
    or coalesce(i->>'deal','') !~ '^[1-9][0-9]{0,15}$'
    or not exists(select from rutherford_crm.snapshots s where s.company=tenant
        and exists(select from jsonb_array_elements(s.deals) d where d->>'b'=tenant and d->>'id'=i->>'deal'
           and (d->>'s'='open' or (i->>'agent'='network' and d->>'s'='won'))))
 ) then return null; end if;
 insert into rutherford_crm.day_runs(company,source_at,generated_at,summary)
 select tenant,stamp,now(),coalesce(jsonb_agg(jsonb_build_object(
   'agent',i->>'agent','priority',(i->>'priority')::integer,'deal',(i->>'deal')::bigint,
   'days',case when i->>'days' ~ '^[0-9]{1,5}$' then (i->>'days')::int end,
   'guided',i->>'guided'='true'
 ) || case when i->>'topic' in ('group','roles','draft','partner','review','order','validation','negotiation','offer','project')
       then jsonb_build_object('topic',i->>'topic') else '{}'::jsonb end order by pos),'[]') from jsonb_array_elements(summary->'items') with ordinality t(i,pos)
 on conflict(company) do update set source_at=excluded.source_at, generated_at=excluded.generated_at,summary=excluded.summary;
 return '{"ok":true}';
end $$;
revoke all on function public.crm_daily_briefing(text,jsonb) from public,anon,authenticated;
grant execute on function public.crm_daily_briefing(text,jsonb) to service_role;

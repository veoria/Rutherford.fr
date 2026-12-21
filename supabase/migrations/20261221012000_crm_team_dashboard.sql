-- Web dashboard for staff. Use a distinct, small projection for the server's
-- reminder rules. No audience, deal title, note, amount or order number.
begin;

create function public.team_crm_dashboard(actor_id uuid, session_id uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text:=request->>'action';
  tenant text:=request->>'brand';
  preview boolean:=request ? 'id';
  who uuid:=actor_id;
  rights jsonb;
  permissions jsonb;
  can_orders boolean;
  can_technical boolean;
  both_sales boolean;
  kind text:=request->>'agent';
  task_state text:=request->>'state';
  ref bigint;
  ver text;
  result jsonb;
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or op is null or op not in ('overview','day','dayStatus')
    or tenant is null or tenant not in ('R','V')
    or jsonb_typeof(request->'revision') is distinct from 'number'
    or (request->>'revision') !~ '^[1-9][0-9]{0,8}$' then return null; end if;
  if op='dayStatus' then
    if preview or request - array['action','brand','revision','agent','deal','state'] <> '{}'::jsonb
      or kind is null or kind not in ('sales','network')
      or task_state is null or task_state not in ('later','done','reopen')
      or jsonb_typeof(request->'deal') is distinct from 'number'
      or (request->>'deal') !~ '^[1-9][0-9]{0,15}$' then return null; end if;
    ref:=(request->>'deal')::bigint;
    if ref>9007199254740991 then return null; end if;
  elsif request - array['action','brand','revision','id'] <> '{}'::jsonb then
    return null;
  end if;
  if preview then
    if jsonb_typeof(request->'id') is distinct from 'string'
      or (request->>'id') !~ '^[A-Fa-f0-9]{8}(-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}$'
      or not rutherford_mcp.live(actor_id,session_id) then return null; end if;
    who:=(request->>'id')::uuid;
    if who=actor_id then return null; end if;
  end if;

  -- Same grant lock and identity checks as team_crm_workspace and
  -- admin_crm_preview. Never use the administrator's scope as a fallback.
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  if preview then
    if not rutherford_mcp.live(actor_id,session_id) then return null; end if;
    select jsonb_build_object('revision',m.revision,'R',m.rights_r,'V',m.rights_v) into rights
    from rutherford_crm.team_directory m where m.id=who and m.eligible and m.assigned and m.mfa;
  else
    rights:=rutherford_crm.team_rights(actor_id,session_id);
  end if;
  -- The owner has revision zero, which can never match these staff requests.
  permissions:=rights->tenant->'permissions';
  if rights is null or rights->'revision' is distinct from request->'revision'
    or not coalesce(permissions ? 'sales',false) then return null; end if;

  if op='overview' then
    both_sales:=(rights->'R'->'permissions' ? 'sales') and (rights->'V'->'permissions' ? 'sales');
    with deals as materialized (
      select s.company,d.id,d.o,d.s,d.w,d.l from rutherford_crm.snapshots s
      cross join lateral jsonb_to_recordset(s.deals) d(id bigint,o bigint,b text,s text,w text,l text)
      where (s.company=tenant or both_sales) and d.b=s.company and d.s in ('open','won','lost')
    ), orgs as (
      select d.o,bool_or(d.company='R') as in_r,bool_or(d.company='V') as in_v
      from deals d where both_sales and d.o>0 group by d.o
    ), coverage as (
      select coalesce(jsonb_agg(o order by o) filter(where in_r and in_v),'[]'::jsonb) as shared,
        case when both_sales then jsonb_build_object(
          'R',count(*) filter(where in_r),'V',count(*) filter(where in_v)) end as counts
      from orgs
    )
    select jsonb_build_object('brand',tenant,'revision',rights->'revision',
      'asOf',to_char(snap.as_of at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'closed',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,
          'w',case when d.s='won' then coalesce(d.w,'') else '' end,
          'l',case when d.s='lost' then coalesce(d.l,'') else '' end) order by d.id)
        from deals d where d.company=tenant and d.s in ('won','lost')),'[]'::jsonb),
      'shared',c.shared,'orgCounts',c.counts)
      into result from rutherford_crm.snapshots snap cross join coverage c where snap.company=tenant;

  elsif op='day' then
    can_orders:=permissions ? 'orders';
    can_technical:=tenant='R' and permissions ? 'technical';
    with snap as materialized (
      select s.as_of,s.orgs,s.deals from rutherford_crm.snapshots s where s.company=tenant
    ), orgs as (
      select o.id,o.name from snap cross join lateral jsonb_to_recordset(snap.orgs) o(id bigint,name text)
    ), parties as (
      select p.deal,jsonb_agg(distinct p.role order by p.role) as roles
      from rutherford_crm.deal_parties p where p.company=tenant group by p.deal
    ), latest as materialized (
      -- Match workspace_page. A deletion supersedes the older copies too.
      select distinct on (v.pipedrive_deal_id) v.pipedrive_deal_id,v.created_at,v.deleted_at,v.status::text as outcome
      from public.console_validations v where can_technical and v.pipedrive_deal_id is not null
      order by v.pipedrive_deal_id,v.created_at desc,v.id desc
    ), validations as (
      select v.pipedrive_deal_id as deal,(v.created_at at time zone 'Europe/Paris')::date as stamp,
        case v.outcome when 'can_be_connected' then 'eligible' when 'rejected' then 'rejected' else 'review' end as eligibility
      from latest v where v.deleted_at is null and not exists(
        select from public.reseller_activity a where a.ref=v.pipedrive_deal_id and a.excluded)
      union all
      select a.ref,a.validated,coalesce(a.eligibility,'review')
      from public.reseller_activity a where can_technical and not a.excluded and a.validated is not null
        and not exists(select from latest v where v.pipedrive_deal_id=a.ref)
    ), entries as materialized (
      select d.id,concat('team/',d.u,'/',d.s,'/',d.g) as row_version,
        jsonb_build_object('id',d.id,'b',d.b,'s',d.s,'g',coalesce(d.g,0),'o',d.o,
          'a',coalesce(d.a,''),'u',coalesce(d.u,''),
          'w',case when d.s='won' then coalesce(d.w,'') else '' end,
          'orgName',rutherford_crm.team_label(o.name),'todo',coalesce(d.todo,0),'due',coalesce(d.due,''),
          'po',case when can_orders and (nullif(btrim(d.po),'') is not null or
              r.won is not null or nullif(btrim(r.po),'') is not null) then 'yes' else '' end,
          'val',coalesce(to_char(v.stamp,'YYYY-MM-DD'),''),
          'elig',coalesce(v.eligibility,''),
          'roles',coalesce(p.roles,'[]'::jsonb),
          'partnerHint',case when r.org_id is not null or r.source='X-Rite'
             or o.name ~* '(x[ -]?rite|digital view|dealer|reseller|distributor|revendeur|apporteur)'
             or x.data->>'role' in ('distributor','reseller','other')
             or coalesce(x.data->>'distributor','')<>'' or coalesce(x.data->>'reseller','')<>''
             then 'partner' else '' end) as payload
      from snap cross join lateral jsonb_to_recordset(snap.deals) d(
        id bigint,b text,s text,g integer,o bigint,a text,u text,w text,todo integer,due text,po text)
      left join orgs o on o.id=d.o
      left join parties p on p.deal=d.id
      left join validations v on v.deal=d.id
      left join rutherford_crm.org_channels x on x.company=tenant and x.org_id=d.o
      left join public.reseller_activity r on tenant='R' and r.ref=d.id and not r.excluded
      where d.b=tenant and d.s in ('open','won')
    )
    select jsonb_build_object('brand',tenant,'revision',rights->'revision',
      'asOf',to_char(snap.as_of at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'deals',coalesce((select jsonb_agg(e.payload order by e.id) from entries e),'[]'::jsonb),
      'actions',coalesce((select jsonb_object_agg(k.agent||':'||k.deal,k.status)
        from rutherford_crm.day_actions k join entries e on e.id=k.deal and e.row_version=k.source_version
        where k.company=tenant and k.actor=who and k.agent in ('sales','network')
          and (k.status='done' or k.changed=(now() at time zone 'Europe/Paris')::date)),'{}'::jsonb))
      into result from snap;

  else
    -- Lock the current company snapshot so a concurrent import cannot move
    -- a deal between the scope check and its personal classification.
    select concat('team/',d->>'u','/',d->>'s','/',d->>'g') into ver
    from rutherford_crm.snapshots s cross join lateral jsonb_array_elements(s.deals) d
    where s.company=tenant and d->>'b'=tenant and d->>'id'=ref::text and d->>'s' in ('open','won') for share of s;
    if ver is null then return null; end if;
    if task_state='reopen' then
      delete from rutherford_crm.day_actions k where k.company=tenant and k.deal=ref and k.actor=actor_id
        and k.agent=kind and k.source_version like 'team/%';
    else
      insert into rutherford_crm.day_actions as k(company,deal,agent,actor,status,changed,source_version)
        values(tenant,ref,kind,actor_id,task_state,(now() at time zone 'Europe/Paris')::date,ver)
        on conflict(company,deal,agent,actor) do update set status=excluded.status,
          changed=excluded.changed, source_version=excluded.source_version
        where k.source_version like 'team/%';
      if not found then return null; end if;
    end if;
    result:='{"ok":true}'::jsonb;
  end if;
  if result is null then return null; end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(actor_id,case when preview then 'crm.team.preview' when op='dayStatus' then 'crm.team.dayStatus'
                         else 'crm.team.web' end,'crm_team',who::text,
      jsonb_strip_nulls(jsonb_build_object('brand',tenant,'view',op,'revision',rights->'revision',
        'agent',kind,'state',task_state)));
  return result;
end $$;
revoke all on function public.team_crm_dashboard(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.team_crm_dashboard(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

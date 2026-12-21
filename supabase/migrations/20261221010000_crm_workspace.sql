-- Web-only, module-scoped views for the shared CRM interface. The search
-- protocol and the team/owner MCPs retain their original scope and page sizes.
begin;

-- Keep the page builder private. Only the checked wrapper below can invoke
-- it on behalf of a member. No raw record is ever returned to the API.
create function rutherford_crm.workspace_page(b text, area text, start_at integer) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  result jsonb;
begin
  if b is null or b not in ('R','V') or start_at is null or start_at not between 0 and 100000
    or start_at%500<>0 then return null; end if;
  if area in ('sales','orders') then
    with snap as materialized (
      select s.deals,s.orgs from rutherford_crm.snapshots s where s.company=b
    ), deals as materialized (
      select d, (d->>'id')::bigint as id
      from snap s cross join lateral jsonb_array_elements(s.deals) d
      where d->>'b'=b and d->>'s' in ('open','won','lost')
        and (area='sales' or d->>'s'='won')
    ), page as (
      select * from deals order by id limit 500 offset start_at
    ), orgs as (
      select o->>'id' as org_id,o->>'name' as name,o->>'country' as country
      from snap s cross join lateral jsonb_array_elements(s.orgs) o
    )
    select jsonb_build_object('total',(select count(*) from deals),
      'rows',coalesce(jsonb_agg(
        jsonb_build_object('id',p.id,'o',o.org_id::bigint,
          'name',rutherford_crm.team_label(o.name),'country',rutherford_crm.team_label(o.country))
        || case when area='orders' then jsonb_build_object(
          'po',rutherford_crm.team_label(p.d->>'po'),'w',coalesce(p.d->>'w',''))
        else jsonb_build_object('g',coalesce((p.d->>'g')::integer,0),'s',p.d->>'s',
          'a',coalesce(p.d->>'a',''),'u',coalesce(p.d->>'u','')) end
        order by p.id),'[]'::jsonb)) into result
    from page p left join orgs o on o.org_id=p.d->>'o';

  elsif area='contacts' then
    -- The directory already applies disputed-employer exclusions. Never
    -- reconstruct an association by looking up a name in another company.
    with page as (
      select c.person,c.data from rutherford_crm.contacts c
      where c.company=b order by c.person limit 500 offset start_at
    )
    select jsonb_build_object('total',(select count(*) from rutherford_crm.contacts c where c.company=b),
      'rows',coalesce(jsonb_agg(jsonb_build_object(
        'name',rutherford_crm.team_label(p.data->>'name'),
        'orgName',rutherford_crm.team_label(p.data->>'orgName'),
        'orgId',case when p.data->>'orgId' ~ '^[1-9][0-9]{0,14}$' and btrim(p.data->>'orgName')<>''
          then (p.data->>'orgId')::bigint end,
        'job',rutherford_crm.team_label(p.data->>'job'),'country',rutherford_crm.team_label(p.data->>'country'),
        'kind',coalesce(p.data->>'kind','unknown')
      ) order by p.person),'[]'::jsonb)) into result from page p;

  elsif area='technical' and b='R' then
    -- Same precedence as team_rows. Deleted or excluded validations suppress
    -- earlier copies even when the most recent record is not displayable.
    with latest as materialized (
      select distinct on (v.pipedrive_deal_id) v.pipedrive_deal_id,v.company,v.country,v.machine,
        v.status::text as outcome,v.deleted_at,v.created_at
      from public.console_validations v where v.pipedrive_deal_id is not null
      order by v.pipedrive_deal_id,v.created_at desc,v.id desc
    ), events as materialized (
      select a.key as k,a.ref,a.company,a.country,a.machine,coalesce(a.ticket,a.validated) as stamp,a.press,
        case when a.ticket is not null then 'Support' when a.eligibility='eligible' then 'Éligible'
          when a.eligibility='rejected' then 'Non éligible' else 'À vérifier' end as state
      from public.reseller_activity a
      where not a.excluded and (a.ticket is not null or (a.validated is not null and
        not exists(select from latest v where v.pipedrive_deal_id=a.ref)))
      union all
      select 'cv:'||v.pipedrive_deal_id::text,v.pipedrive_deal_id,v.company,v.country,v.machine,
        (v.created_at at time zone 'Europe/Paris')::date,a.press,
        case v.outcome when 'can_be_connected' then 'Éligible' when 'rejected' then 'Non éligible'
          else 'À vérifier' end
      from latest v
      -- A shared reference alone is insufficient to identify a press.
      left join public.reseller_activity a on a.ref=v.pipedrive_deal_id and not a.excluded
        and btrim(v.company)<>'' and lower(btrim(a.company))=lower(btrim(v.company))
        and btrim(v.machine)<>'' and lower(btrim(a.press->>'model'))=lower(btrim(v.machine))
      where v.deleted_at is null and not exists(
        select from public.reseller_activity blocked where blocked.ref=v.pipedrive_deal_id and blocked.excluded)
    ), page as (
      select * from events order by stamp desc,k limit 500 offset start_at
    )
    select jsonb_build_object('total',(select count(*) from events),
      'rows',coalesce(jsonb_agg(jsonb_build_object(
        'ref',coalesce(p.ref::text,''),'company',rutherford_crm.team_label(p.company),
        'country',rutherford_crm.team_label(p.country),'machine',rutherford_crm.team_label(p.machine),
        'date',coalesce(to_char(p.stamp,'YYYY-MM-DD'),''),'state',p.state,
        'units',case when p.press->>'configuration' is distinct from 'conflict'
          and jsonb_typeof(p.press->'units')='number' and p.press->>'units' ~ '^([1-9]|1[0-6])$'
          then (p.press->>'units')::integer end,
        'format',case when p.press->>'format' in ('B0','B1','B2') then p.press->>'format' end
      ) order by p.stamp desc,p.k),'[]'::jsonb)) into result from page p;

  elsif area='marketing' then
    with posts as materialized (
      select m.id,m.content,m.status from rutherford_crm.marketing_posts m
      where m.company=b and m.status<>'cancelled'
    ), page as (
      select * from posts order by id limit 500 offset start_at
    )
    select jsonb_build_object('total',(select count(*) from posts),
      'rows',coalesce(jsonb_agg(jsonb_build_object(
        'title',rutherford_crm.team_label(p.content->>'title'),'channel',p.content->>'channel',
        'language',coalesce(p.content->>'language','other'),
        'date',coalesce(to_char((p.content->>'scheduledAt')::timestamptz at time zone 'Europe/Paris','YYYY-MM-DD'),''),
        'status',p.status
      ) order by p.id),'[]'::jsonb)) into result from page p;
  end if;
  return result;
end $$;
revoke all on function rutherford_crm.workspace_page(text,text,integer) from public,anon,authenticated,service_role;

create function public.team_crm_workspace(actor_id uuid, session_id uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text:=request->>'brand';
  area text:=request->>'module';
  rights jsonb;
  result jsonb;
  start_at integer;
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or request->>'action' is distinct from 'workspace'
    or b is null or b not in ('R','V')
    or area is null or area not in ('sales','orders','contacts','technical','marketing')
    or (area='technical' and b<>'R')
    or request - array['action','brand','module','revision','offset'] <> '{}'::jsonb
    or jsonb_typeof(request->'revision') is distinct from 'number'
    or (request->>'revision') !~ '^(0|[1-9][0-9]{0,8})$'
    or jsonb_typeof(request->'offset') is distinct from 'number'
    or (request->>'offset') !~ '^(0|[1-9][0-9]{0,5})$' then return null; end if;
  start_at:=(request->>'offset')::integer;
  if start_at>100000 or start_at%500<>0 then return null; end if;

  -- Serialize against admin_crm_team, then re-check the live AAL2 session,
  -- the pinned email, company permission and grant revision for every page.
  perform pg_advisory_xact_lock(hashtextextended(actor_id::text,0));
  rights:=rutherford_crm.team_rights(actor_id,session_id);
  if rights is null or rights->'revision' is distinct from request->'revision'
    or not coalesce(rights->b->'permissions' ? area,false) then return null; end if;
  result:=rutherford_crm.workspace_page(b,area,start_at);
  if result is null then return null; end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(actor_id,'crm.team.web','crm_team',actor_id::text,
      jsonb_build_object('brand',b,'module',area,'mcp',false,'workspace',true,'offset',start_at));
  return result || jsonb_build_object('brand',b,'module',area,'revision',rights->'revision');
end $$;
revoke all on function public.team_crm_workspace(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.team_crm_workspace(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

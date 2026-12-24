-- The sync stores a canonical country label, never a free-form title fragment.
-- Keep the organisation's address separate in the workspace. Older snapshots
-- keep their existing fallback until the next successful sync.
begin;

create or replace function rutherford_crm.team_rows(b text, area text)
returns table (k text, heading text, subtitle text, detail text, stamp text, state text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if area in ('sales','orders') then
    return query
    with snap as (select * from rutherford_crm.snapshots s where s.company=b),
    orgs as (select o->>'id' as org_id,o->>'name' as name,o->>'country' as country
       from snap s cross join lateral jsonb_array_elements(s.orgs) o)
    select d->>'id',coalesce(nullif(o.name,''),'Affaire #'||(d->>'id')),
      concat_ws(' · ',coalesce(nullif(d->>'titleCountry',''),nullif(o.country,'')),'#'||(d->>'id')),
      case when area='orders' then coalesce(nullif(d->>'po',''),'Référence à compléter')
           else coalesce((jsonb_build_object('1','Prospection','2','Console Validation','4','Offre envoyée',
             '5','Négociation','6','Essai','13','Affaire confirmée','14','Accord client','15','Prospection',
             '16','Besoin défini','17','Présentation','18','Offre envoyée','19','Négociation','20','Attente du bon')->>(d->>'g')),'') end,
      case when area='orders' then d->>'w' else d->>'u' end,
      case d->>'s' when 'won' then 'Gagnée' when 'lost' then 'Perdue' else 'Ouverte' end
      from snap s cross join lateral jsonb_array_elements(s.deals) d left join orgs o on o.org_id=d->>'o'
      where d->>'b'=b and (area='sales' or d->>'s'='won');
  elsif area='contacts' then
    return query select c.person::text,c.data->>'name',c.data->>'orgName',
      concat_ws(' · ',nullif(c.data->>'job',''),nullif(c.data->>'country','')),'',
      case c.data->>'kind' when 'partner' then 'Partenaire' when 'client' then 'Client'
        when 'prospect' then 'Prospect' else 'À qualifier' end
      from rutherford_crm.contacts c where c.company=b;
  elsif area='technical' and b='R' then
    return query
    with latest as (
      select distinct on (v.pipedrive_deal_id) v.pipedrive_deal_id,v.company,v.country,v.machine,
        v.status::text as outcome,v.deleted_at,v.created_at
      from public.console_validations v where v.pipedrive_deal_id is not null
      order by v.pipedrive_deal_id,v.created_at desc,v.id desc
    )
    select a.key,a.company,a.machine,concat_ws(' · ',nullif(a.country,''),'#'||a.ref::text),
      coalesce(a.ticket,a.validated)::text,
      case when a.ticket is not null then 'Support' when a.eligibility='eligible' then 'Éligible'
        when a.eligibility='rejected' then 'Non éligible' else 'À vérifier' end
    from public.reseller_activity a
    where not a.excluded and (a.ticket is not null or (a.validated is not null and
      not exists(select from latest v where v.pipedrive_deal_id=a.ref)))
    union all
    select 'cv:'||v.pipedrive_deal_id::text,v.company,v.machine,
      concat_ws(' · ',nullif(v.country,''),'#'||v.pipedrive_deal_id::text), (v.created_at at time zone 'Europe/Paris')::date::text,
      case v.outcome when 'can_be_connected' then 'Éligible' when 'rejected' then 'Non éligible' else 'À vérifier' end
      from latest v where v.deleted_at is null and not exists(
        select from public.reseller_activity a where a.ref=v.pipedrive_deal_id and a.excluded);
  elsif area='marketing' then
    return query select m.id::text,m.content->>'title',
      case m.content->>'channel' when 'linkedin' then 'LinkedIn' when 'youtube' then 'YouTube'
        when 'tiktok' then 'TikTok' when 'x' then 'X' else initcap(m.content->>'channel') end,
      upper(m.content->>'language'),
      ((m.content->>'scheduledAt')::timestamptz at time zone 'Europe/Paris')::date::text,
      case m.status when 'draft' then 'Brouillon' when 'approved' then 'Validée' when 'scheduled' then 'Programmée'
        when 'published' then 'Publiée' when 'sending' then 'Envoi à vérifier' else 'Échec' end
      from rutherford_crm.marketing_posts m where m.company=b and m.status<>'cancelled';
  end if;
end $$;
revoke all on function rutherford_crm.team_rows(text,text) from public,anon,authenticated,service_role;

create or replace function rutherford_crm.workspace_page(b text, area text, start_at integer) returns jsonb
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
          'name',rutherford_crm.team_label(o.name),
          'country',rutherford_crm.team_label(coalesce(nullif(p.d->>'titleCountry',''),o.country)))
        || case when nullif(p.d->>'titleCountry','') is not null
             then jsonb_build_object('orgCountry',rutherford_crm.team_label(o.country))
             else '{}'::jsonb end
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

commit;

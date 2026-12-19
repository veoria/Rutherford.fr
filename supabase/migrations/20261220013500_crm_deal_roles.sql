-- Explicit per-deal choices live outside both Pipedrive refresh projections.
create table rutherford_crm.deal_networks (
  company text not null check(company in ('R','V')),
  deal bigint not null check(deal>0),
  revision integer not null check(revision>0),
  editor uuid not null,
  updated timestamptz not null default now(),
  primary key(company,deal)
);
create table rutherford_crm.deal_parties (
  company text not null,
  deal bigint not null,
  role text not null check(role in ('distributor','reseller','referrer','direct','end')),
  entity text not null check(entity in ('org','person')),
  party_id bigint not null check(party_id>0),
  primary key(company,deal,role,entity,party_id),
  foreign key(company,deal) references rutherford_crm.deal_networks(company,deal)
);
create index crm_party_lookup on rutherford_crm.deal_parties(company,entity,party_id);
alter table rutherford_crm.deal_networks enable row level security;
alter table rutherford_crm.deal_parties enable row level security;
revoke all on rutherford_crm.deal_networks,rutherford_crm.deal_parties from public,anon,authenticated,service_role;

-- Always resolve names against the current single-company directory. No contact
-- details are copied into the role tables. Unknown and other-brand records stay out.
create function rutherford_crm.party_options(tenant text)
returns table(entity text, id bigint, name text, org_name text, linked boolean, org_id bigint)
language sql stable set search_path='' as $$
  with companies as (
    select (o->>'id')::bigint oid,o->>'name' title,true present
      from rutherford_crm.snapshots s, jsonb_array_elements(s.orgs) o where s.company=tenant
    union all
    select (data->>'orgId')::bigint,data->>'orgName',false from rutherford_crm.contacts
      where company=tenant and data->>'orgId' is not null
  ), directory as (
    select distinct on (oid) oid,title,present from companies
    where oid>0 and coalesce(trim(title),'')<>'' order by oid,present desc,title
  )
  select 'org'::text,oid,title,null::text,present,oid from directory
  union all
  select 'person'::text,c.person,c.data->>'name',c.data->>'orgName',false,(c.data->>'orgId')::bigint
    from rutherford_crm.contacts c where c.company=tenant and tenant in ('R','V')
$$;
revoke all on function rutherford_crm.party_options(text) from public,anon,authenticated,service_role;

-- An organisation assignment targets its own directory only. A person assignment
-- targets just that person. A partner's address must not be inherited as an end user.
create function rutherford_crm.contact_assignments(tenant text)
returns table(brand_id text, deal_id bigint, person_id bigint, assigned_role text, source_entity text)
language sql stable set search_path='' as $$
  with current_deals as materialized (
    select s.company,(d->>'id')::bigint as id from rutherford_crm.snapshots s, jsonb_array_elements(s.deals) d
    where (tenant='A' or s.company=tenant) and d->>'b'=s.company
  ), links as materialized (
    select p.* from rutherford_crm.deal_parties p join current_deals d on p.company=d.company and p.deal=d.id
  ), resolved as (
    select l.company,l.deal,c.person,l.role,l.entity,c.data from links l
      join rutherford_crm.contacts c on c.company=l.company and c.person=l.party_id
      where l.entity='person'
    union all
    select l.company,l.deal,c.person,l.role,l.entity,c.data from links l
      join rutherford_crm.contacts c on c.company=l.company and (c.data->>'orgId')::bigint=l.party_id
      where l.entity='org'
  )
  select r.company,r.deal,r.person,r.role,r.entity from resolved r
    where r.role not in ('end','direct') or (
      coalesce(r.data->>'email','') !~* '@([[:alnum:]_-]+[.])*xrite[.]com$'
      and coalesce(r.data->>'channelNote','') not like 'Adresse également utilisée par un partenaire%'
      and (r.entity='person' or coalesce(r.data->>'role','') not in ('distributor','reseller','other'))
      and not exists(
        select from resolved partner where partner.company=r.company and partner.deal=r.deal
          and partner.role in ('distributor','reseller')
          and (partner.person=r.person or (coalesce(r.data->>'email','')<>''
            and lower(partner.data->>'email')=lower(r.data->>'email')))
      )
    )
$$;
revoke all on function rutherford_crm.contact_assignments(text) from public,anon,authenticated,service_role;

create function public.admin_crm_parties(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  allowed text[]:=public.admin_crm_scope(actor_id,session_id);
  b text:=request->>'brand';
  op text:=request->>'action';
  deal_id bigint:=(request->>'deal')::bigint;
  target_org bigint:=(request->>'orgId')::bigint;
  phrase text:=trim(request->>'q');
  items jsonb:=request->'parties';
  new_revision integer;
  result jsonb;
begin
  if b is null or b not in ('R','V') or not (b=any(allowed)) or op is null
    or op not in ('list','get','search','save') then return null; end if;
  if op<>'list' then
    perform from rutherford_crm.snapshots s where s.company=b and s.deals @> jsonb_build_array(jsonb_build_object('id',deal_id,'b',b)) for share;
    if not found then return null; end if;
  end if;
  if op='search' then
    if coalesce(length(phrase),0) not between 2 and 120 then return '{"error":"invalid"}'; end if;
    with hits as (
      select entity,id,name,org_name as "orgName",linked
      from rutherford_crm.party_options(b)
      where strpos(lower(concat_ws(' ',name,org_name,id::text)),lower(phrase))>0
      order by lower(name)=lower(phrase) desc,starts_with(lower(name),lower(phrase)) desc,
        entity,lower(name),id limit 30
    ) select jsonb_build_object('results',coalesce(jsonb_agg(to_jsonb(hits)),'[]')) into result from hits;
  elsif op='save' then
    if jsonb_typeof(items) is distinct from 'array' or request->>'revision' is null then return '{"error":"invalid"}'; end if;
    if jsonb_array_length(items)>30 or exists(
      select from jsonb_array_elements(items) i where
        coalesce(i->>'role','') not in ('distributor','reseller','referrer','direct','end')
        or coalesce(i->>'entity','') not in ('org','person')
        or coalesce(i->>'id','') !~ '^[1-9][0-9]{0,15}$'
    ) then return '{"error":"invalid"}'; end if;
    if exists(select from jsonb_array_elements(items) i group by i->>'role',i->>'entity',i->>'id' having count(*)>1)
       then return '{"error":"invalid"}'; end if;
    -- A direct purchase has no distributor or reseller. Referrals are independent.
    if exists(select from jsonb_array_elements(items) i where i->>'role'='direct')
       and (exists(select from jsonb_array_elements(items) i where i->>'role' in ('distributor','reseller'))
         or exists(select from jsonb_array_elements(items) i where i->>'role' in ('direct','end')
           group by i->>'entity',i->>'id' having count(*)>1))
      then return '{"error":"incompatible"}'; end if;
    -- Serialize a write with the contact sync to prevent stale cross-company links.
    perform from rutherford_crm.jobs where source='contacts' for update;
    if exists(
      select from jsonb_array_elements(items) i left join rutherford_crm.party_options(b) o
        on o.entity=i->>'entity' and o.id=(i->>'id')::bigint
      where o.id is null and not exists(
        select from rutherford_crm.deal_parties p where p.company=b and p.deal=deal_id
          and p.entity=i->>'entity' and p.party_id=(i->>'id')::bigint and p.role=i->>'role'
      )
    ) then return '{"error":"invalid"}'; end if;
    if (request->>'revision')::integer=0 then
      insert into rutherford_crm.deal_networks(company,deal,revision,editor)
        values(b,deal_id,1,actor_id) on conflict do nothing returning revision into new_revision;
    else
      update rutherford_crm.deal_networks n set revision=n.revision+1,editor=actor_id,updated=now()
        where n.company=b and n.deal=deal_id and n.revision=(request->>'revision')::integer
        returning n.revision into new_revision;
    end if;
    if new_revision is null then return '{"error":"conflict"}'; end if;
    delete from rutherford_crm.deal_parties where company=b and deal=deal_id;
    insert into rutherford_crm.deal_parties(company,deal,role,entity,party_id)
      select b,deal_id,i->>'role',i->>'entity',(i->>'id')::bigint from jsonb_array_elements(items) i;
  end if;
  if op in ('list','get','save') then
    with available as materialized (
      select (d->>'id')::bigint as id from rutherford_crm.snapshots s,jsonb_array_elements(s.deals) d
        where s.company=b and d->>'b'=b and (op='list' or (d->>'id')::bigint=deal_id)
    ), rows_by_deal as (
      select n.deal,n.revision,n.updated,coalesce(jsonb_agg(jsonb_build_object(
        'entity',p.entity,'id',p.party_id,'name',o.name,'orgName',o.org_name,
        'role',p.role,'linked',coalesce(o.linked,false),'missing',o.id is null,
        'orgId',o.org_id
      ) order by p.role,p.entity,p.party_id) filter(where p.party_id is not null),'[]') as parties
      from rutherford_crm.deal_networks n join available a on a.id=n.deal
      left join rutherford_crm.deal_parties p on p.company=n.company and p.deal=n.deal
      left join rutherford_crm.party_options(b) o on o.entity=p.entity and o.id=p.party_id
      where n.company=b and (target_org is null or o.org_id=target_org)
      group by n.company,n.deal
    )
    select case when op='list'
      then jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(r) order by updated desc) filter(where jsonb_array_length(parties)>0),'[]'))
      else coalesce((jsonb_agg(to_jsonb(r))->0),jsonb_build_object('deal',deal_id,'revision',0,'parties','[]'::jsonb,'updated',null))
    end into result from rows_by_deal r;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,summary,metadata)
    values(actor_id,'crm.parties.'||op,'crm','Intervenants d’une affaire',
      jsonb_build_object('company',b,'deal',deal_id,'revision',new_revision));
  return result;
end $$;
revoke all on function public.admin_crm_parties(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_parties(uuid,uuid,jsonb) to service_role;

-- Use the confirmed partner on the very same deal as the targeted role.
-- The company and entity are part of the key, even for the shared directory.
create function rutherford_crm.deal_partners(tenant text)
returns table(brand text,deal bigint,key text,role text,entity text,id bigint,name text)
language sql stable set search_path='' as $$
  with available as (
    select s.company,(d->>'id')::bigint deal from rutherford_crm.snapshots s,jsonb_array_elements(s.deals) d
      where (tenant='A' or s.company=tenant) and d->>'b'=s.company
  ), active as materialized (
    select p.* from rutherford_crm.deal_parties p join available a using(company,deal)
      where p.role in ('distributor','reseller','referrer')
  ), names as materialized (
    select c.company,o.entity,o.id,o.name from (select distinct company from active) c
      cross join lateral rutherford_crm.party_options(c.company) o
  )
  select a.company,a.deal,concat_ws(':',a.company,a.role,a.entity,a.party_id),a.role,a.entity,a.party_id,n.name
    from active a join names n on n.company=a.company and n.entity=a.entity and n.id=a.party_id
$$;
revoke all on function rutherford_crm.deal_partners(text) from public,anon,authenticated,service_role;

-- In the joint view a shared person appears once, not once per company.
-- Suppress stale audiences and duplicate addresses after applying the requested filters.
create or replace function public.admin_crm_contacts(actor_id uuid,session_id uuid,filters jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  allowed text[]:=public.admin_crm_scope(actor_id,session_id);
  brand text:=filters->>'brand';
  stamp timestamptz;
  result jsonb;
  page_num integer:=coalesce((filters->>'page')::integer,1);
  audience_only boolean:=coalesce(filters->>'audience','0')='1';
  phrase text:=coalesce(filters->>'q','');
begin
  if filters is null or brand is null or page_num not between 1 and 100000 or
    not ((brand in ('R','V') and brand=any(allowed)) or (brand='A' and allowed=array['R','V']))
    then return null; end if;
  select succeeded_at into stamp from rutherford_crm.jobs where source='contacts';
  if stamp is null then return null; end if;
  with roles as materialized (
    select * from rutherford_crm.contact_assignments(brand)
  ), partners as materialized (
    select * from rutherford_crm.deal_partners(brand)
  ), scoped as materialized (
    select c.person,c.company,c.data from rutherford_crm.contacts c
    where (brand='A' or c.company=brand)
      and (not filters ?| array['dealRole','linkedDeal','viaParty'] or (c.company,c.person) in (
        select a.brand_id,a.person_id from roles a
          where (not filters ? 'viaParty' or (a.brand_id,a.deal_id) in (
            select z.brand,z.deal from partners z where z.key=filters->>'viaParty'))
          and (not filters ? 'linkedDeal' or a.deal_id::text=filters->>'linkedDeal')
        and (not filters ? 'dealRole' or a.assigned_role=filters->>'dealRole'
          or (filters->>'dealRole'='end' and a.assigned_role='direct'))
      ))
  ), persons as materialized (
    select distinct on (person) person,company,data,
      array_agg(company) over (partition by person) as brands,
      bool_or((data->>'linked')::boolean) over (partition by person) as linked
    from scoped order by person,
      (data @> (filters - array['brand','dealRole','linkedDeal','viaParty','hasLinkedin','q','orgId','country','language','label','product','marketing','audience','assignment','page'])) desc,
      case data->>'kind' when 'partner' then 1 when 'client' then 2 when 'prospect' then 3 else 4 end, company
  ), filtered as (
    select person,company,brands,linked,data, (data->>'eligible')::boolean as usable,
      row_number() over(partition by lower(data->>'email') order by (data->>'eligible')::boolean desc,person) as rn
    from persons p
    where (not filters ? 'orgId' or data->>'orgId'=filters->>'orgId')
      and (not filters ? 'hasLinkedin' or (coalesce(data->>'linkedin','')<>'')=(filters->>'hasLinkedin'='1'))
      and (not filters ? 'role' or data->>'role'=filters->>'role')
      and (not filters ? 'distributor' or data->>'distributor'=filters->>'distributor')
      and (not filters ? 'reseller' or data->>'reseller'=filters->>'reseller')
      and (not filters ? 'kind' or data->>'kind'=filters->>'kind')
      and (not filters ? 'country' or data->>'country'=filters->>'country')
      and (not filters ? 'language' or data->>'language'=filters->>'language')
      and (not filters ? 'marketing' or data->>'marketing'=filters->>'marketing')
      and (not filters ? 'label' or exists(select from scoped z where z.person=p.person and z.data->'labels' ? (filters->>'label')))
      and (not filters ? 'product' or exists(select from scoped z where z.person=p.person and z.data->'products' ? (filters->>'product')))
      and (not filters ? 'assignment' or (filters->>'assignment'='unassigned')=(company='U'))
      and (phrase='' or strpos(lower(translate(concat_ws(' ',data->>'name',data->>'email',data->>'phone',data->>'job',data->>'orgName',data->>'distributor',data->>'distributorOffice',data->>'reseller',person::text),
          'àâäáãåçéèêëíìîïñóòôöõúùûüÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜŸ',
          'aaaaaaceeeeiiiinooooouuuuyAAAAAACEEEEIIIINOOOOOUUUUY')),phrase)>0)
  ), matches as materialized (
    select *, usable and rn=1 and stamp>now()-interval '75 minutes' as ok from filtered
  ), selected as (
    select * from matches where not audience_only or ok
      order by lower(data->>'name'),person offset ((page_num-1)*30) limit 30
  ), items as (
    select person, data || jsonb_build_object(
      'dealRoles',coalesce((select jsonb_agg(jsonb_build_object('brand',x.brand_id,'deal',x.deal_id,
        'role',x.assigned_role,'entity',x.source_entity) order by x.deal_id desc,x.assigned_role) from (
        select distinct on (a.brand_id,a.deal_id,a.assigned_role) a.* from roles a where a.person_id=t.person
        order by a.brand_id,a.deal_id,a.assigned_role,a.source_entity desc
      ) x),'[]'::jsonb),
      'brands',array_remove(brands,'U'),'linked',linked,'eligible',ok,
      'reason',case when not usable then data->>'reason' when rn>1 then 'Adresse déjà représentée dans la sélection'
        when not ok then 'Relevé trop ancien' else '' end,
      'labels',coalesce((select jsonb_agg(distinct val) from scoped s, jsonb_array_elements_text(s.data->'labels') val where s.person=t.person),'[]'::jsonb),
      'products',coalesce((select jsonb_agg(distinct val) from scoped s, jsonb_array_elements_text(s.data->'products') val where s.person=t.person),'[]'::jsonb)
    ) as row_data from selected t
  )
  select jsonb_build_object('asOf',stamp,'page',page_num,
    'total',count(*) filter(where not audience_only or ok),
    'clients',count(*) filter(where data->>'kind'='client'),
    'prospects',count(*) filter(where data->>'kind'='prospect'),
    'subscribed',count(*) filter(where data->>'marketing'='Abonné'),
    'audience',count(*) filter(where ok),
    'unassigned',(select count(*) from persons where company='U'),
    'channels',coalesce((select jsonb_agg(c.data order by c.company) from rutherford_crm.org_channels c
      where c.org_id=(filters->>'orgId')::bigint and (brand='A' or c.company=brand)), '[]'::jsonb),
    'facets',jsonb_build_object(
      'viaParty',coalesce((select jsonb_agg(to_jsonb(z) order by z.role,lower(z.name),z.key)
        from (select distinct p.key,p.name,p.role,p.entity,p.id,p.brand from partners p) z),'[]'::jsonb),
      'distributor',array(select distinct data->>'distributor' from scoped where data->>'distributor'<>'' order by 1),
      'reseller',array(select distinct data->>'reseller' from scoped where data->>'reseller'<>''
        and (not filters ? 'distributor' or data->>'distributor'=filters->>'distributor') order by 1),
      'country',array(select distinct data->>'country' from persons order by 1),
      'language',array(select distinct data->>'language' from persons order by 1),
      'marketing',array(select distinct data->>'marketing' from persons order by 1),
      'label',array(select distinct jsonb_array_elements_text(data->'labels') from scoped order by 1),
      'product',array(select distinct jsonb_array_elements_text(data->'products') from scoped order by 1)
    ),
    'rows',coalesce((select jsonb_agg(row_data order by lower(row_data->>'name'),person) from items),'[]'::jsonb)
  ) into result from matches;
  insert into public.admin_audit_log(actor_id,action,target_type,summary,metadata)
    values(actor_id,'crm.contacts.read','crm','Consultation des contacts',jsonb_build_object('company',brand,'audience',audience_only));
  return result;
end $$;
revoke all on function public.admin_crm_contacts(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_contacts(uuid,uuid,jsonb) to service_role;

create or replace function rutherford_crm.candidates(tenant text,filters jsonb)
returns table(pid bigint,details jsonb,usable boolean)
language sql stable set search_path='' as $$
  with selected as (
    select person,data,coalesce((data->>'eligible')::boolean,false)
      and data->>'marketing'='Abonné' and coalesce(data->>'email','')<>'' as ok
    from rutherford_crm.contacts p
    where (not filters ? 'orgId' or data->>'orgId'=filters->>'orgId')
      and (not filters ? 'hasLinkedin' or (coalesce(data->>'linkedin','')<>'')=(filters->>'hasLinkedin'='1'))
      and (not filters ? 'role' or data->>'role'=filters->>'role')
      and (not filters ? 'distributor' or data->>'distributor'=filters->>'distributor')
      and (not filters ? 'reseller' or data->>'reseller'=filters->>'reseller')
      and (not filters ? 'kind' or data->>'kind'=filters->>'kind')
      and (not filters ? 'country' or data->>'country'=filters->>'country')
      and (not filters ? 'language' or data->>'language'=filters->>'language')
      and (not filters ? 'marketing' or data->>'marketing'=filters->>'marketing')
      and (not filters ? 'label' or data->'labels' ? (filters->>'label'))
      and (not filters ? 'product' or data->'products' ? (filters->>'product'))
      and (not filters ? 'assignment' or (filters->>'assignment'='unassigned')=(company='U'))
      and ((coalesce(filters->>'q',''))='' or strpos(lower(translate(concat_ws(' ',data->>'name',data->>'email',data->>'phone',data->>'job',data->>'orgName',data->>'distributor',data->>'distributorOffice',data->>'reseller',person::text),
          'àâäáãåçéèêëíìîïñóòôöõúùûüÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜŸ',
          'aaaaaaceeeeiiiinooooouuuuyAAAAAACEEEEIIIINOOOOOUUUUY')),(coalesce(filters->>'q','')))>0)
      and company=tenant and tenant in ('R','V')
      and (not filters ?| array['dealRole','linkedDeal','viaParty'] or person in (
        select a.person_id from rutherford_crm.contact_assignments(tenant) a
        where a.brand_id=tenant
          and (not filters ? 'viaParty' or a.deal_id in (
            select z.deal from rutherford_crm.deal_partners(tenant) z where z.key=filters->>'viaParty'))
          and (not filters ? 'linkedDeal' or a.deal_id::text=filters->>'linkedDeal')
        and (not filters ? 'dealRole' or a.assigned_role=filters->>'dealRole'
          or (filters->>'dealRole'='end' and a.assigned_role='direct'))
      ))
  ), ranked as (
    select *,row_number() over(partition by lower(data->>'email') order by ok desc,person) as rn
    from selected
  )
  select person,data,ok and rn=1 from ranked
  where coalesce(filters->>'audience','0')<>'1' or (ok and rn=1)
$$;
revoke all on function rutherford_crm.candidates(text,jsonb) from public,anon,authenticated,service_role;

-- Version only the selected company's active assignments. Revision counters
-- change even on same-transaction edits or a replacement with an equal count.
-- The contact import timestamp is checked independently by the campaign RPC.
create function rutherford_crm.party_audience_revision(tenant text, filters jsonb)
returns text language sql stable set search_path='' as $$
  with live_deals as (
    select (d->>'id')::bigint as deal from rutherford_crm.snapshots s,
      jsonb_array_elements(s.deals) d
    where s.company=tenant and d->>'b'=tenant
      and (not filters ? 'linkedDeal' or d->>'id'=filters->>'linkedDeal')
  )
  select encode(sha256(convert_to(jsonb_build_array(tenant,filters,
    jsonb_agg(jsonb_build_array(n.deal,n.revision) order by n.deal))::text,'UTF8')),'hex')
    from rutherford_crm.deal_networks n join live_deals d on n.deal=d.deal
    where n.company=tenant and exists (
      select from rutherford_crm.deal_parties p where p.company=tenant and p.deal=n.deal
        and (not filters ? 'dealRole' or p.role=filters->>'dealRole'
          or (filters->>'dealRole'='end' and p.role='direct'))
    )
$$;
revoke all on function rutherford_crm.party_audience_revision(text,jsonb) from public,anon,authenticated,service_role;

create or replace function public.admin_crm_campaigns(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  allowed text[]:=public.admin_crm_scope(actor_id,session_id);
  b text:=request->>'brand';
  op text:=request->>'action';
  page_num integer:=coalesce((request->>'page')::integer,1);
  selected_id uuid:=(request->>'id')::uuid;
  active_id bigint:=(request->>'person')::bigint;
  entry rutherford_crm.campaigns%rowtype;
  member_row rutherford_crm.campaign_members%rowtype;
  stamp timestamptz;
  fresh boolean;
  person_data jsonb;
  step_data jsonb;
  n integer;
  result jsonb;
begin
  if b is null or b not in ('R','V') or not (b=any(allowed)) or op is null
    or op not in ('list','preview','save','get','prepare','pause','resume','archive','approve','done','skip','replied','stop')
    or page_num not between 1 and 9999 then return null; end if;
  -- Same ordering as role writes: snapshot first, then contacts job. The
  -- draft's stored filters are authoritative and read after these locks.
  if op='prepare' or (op='preview' and request->'filters' ?| array['dealRole','linkedDeal','viaParty']) then
    perform from rutherford_crm.snapshots where company=b for share;
  end if;
  select succeeded_at into stamp from rutherford_crm.jobs where source='contacts' for share;
  fresh:=coalesce(stamp>now()-interval '75 minutes',false);
  insert into public.admin_audit_log(actor_id,action,target_type,summary,metadata)
    values(actor_id,'crm.campaign.'||op,'crm','Campagnes CRM',jsonb_build_object('company',b,'id',selected_id));
  if op='list' then
    select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(t) order by updated desc),'[]'::jsonb),
      'asOf',stamp,'fresh',fresh) into result from (
      select c.id,c.name,c.state,c.revision,c.updated,jsonb_array_length(c.steps) as length,
        (select jsonb_agg(s->>'channel') from jsonb_array_elements(c.steps) s) as channels,
        count(m.person) as total,count(*) filter(where m.status='pending' and m.due<=now() and c.state='active') as due,
        count(*) filter(where m.status='replied') as replies,
        count(*) filter(where m.status='completed') as completed,
        count(*) filter(where m.history @> '[{"action":"done"}]') as reached
      from rutherford_crm.campaigns c left join rutherford_crm.campaign_members m on m.campaign=c.id and m.company=b
      where c.company=b group by c.id
    ) t;
    return result;
  end if;
  if op='preview' then
    with candidates as materialized (
      select pid,details,usable and fresh as ok from rutherford_crm.candidates(b,coalesce(request->'filters','{}'))
    ), subset as (
      select * from candidates where ok order by lower(details->>'name'),pid limit 20 offset (page_num-1)*20
    )
    select jsonb_build_object('total',count(*),'eligible',count(*) filter(where ok),
      'linkedin',count(*) filter(where ok and coalesce(details->>'linkedin','')<>''),
      'phone',count(*) filter(where ok and coalesce(details->>'phone','')<>''),
      'rows',coalesce((select jsonb_agg(details order by lower(details->>'name'),pid) from subset),'[]'::jsonb),
      'asOf',stamp,'fresh',fresh) into result from candidates;
    if request->'filters' ?| array['dealRole','linkedDeal','viaParty'] then
      result:=result || jsonb_build_object('audienceRevision',
        rutherford_crm.party_audience_revision(b,request->'filters'));
    end if;
    return result;
  end if;
  if selected_id is not null then
    select * into entry from rutherford_crm.campaigns c where c.id=selected_id and c.company=b for update;
    if not found then return null; end if;
    if op<>'get' and entry.revision is distinct from (request->>'revision')::integer
      then return '{"error":"conflict"}'; end if;
  elsif op<>'save' then return null;
  end if;
  if op='save' then
    if (selected_id is not null and entry.state<>'draft') or coalesce(trim(request->>'name'),'')=''
      or jsonb_typeof(request->'filters') is distinct from 'object'
      or jsonb_typeof(request->'steps') is distinct from 'array' or jsonb_array_length(request->'steps') not between 1 and 8
      or exists(select from jsonb_array_elements(request->'steps') s where coalesce(s->>'channel','') not in ('email','linkedin','invite','call')
          or coalesce((s->>'delay')::integer,-1) not between 0 and 90)
      then return '{"error":"invalid"}'; end if;
    if selected_id is null then
      insert into rutherford_crm.campaigns(company,name,filters,steps)
        values(b,trim(request->>'name'),request->'filters',request->'steps') returning * into entry;
      selected_id:=entry.id;
    else
      update rutherford_crm.campaigns set name=trim(request->>'name'),filters=request->'filters',steps=request->'steps',
        revision=revision+1,updated=now() where id=selected_id and company=b returning * into entry;
    end if;
  elsif op='prepare' then
    if entry.state<>'draft' or not fresh then return '{"error":"unavailable"}'; end if;
    if request ? 'asOf' and (request->>'asOf')::timestamptz is distinct from stamp
      then return '{"error":"refresh"}'; end if;
    if entry.filters ?| array['dealRole','linkedDeal','viaParty'] and (
        not request ? 'asOf' or request->>'audienceRevision' is distinct from
          rutherford_crm.party_audience_revision(b,entry.filters))
      then return '{"error":"refresh"}'; end if;
    if exists(select from jsonb_array_elements(entry.steps) s where trim(coalesce(s->>'body',''))=''
      or (s->>'channel'='email' and trim(coalesce(s->>'subject',''))='')) then return '{"error":"incomplete"}'; end if;
    insert into rutherford_crm.campaign_members(company,campaign,person,destination)
      select b,selected_id,pid,rutherford_crm.destination(details) from rutherford_crm.candidates(b,entry.filters) where usable;
    get diagnostics n = row_count;
    if n=0 then return '{"error":"empty"}'; end if;
    update rutherford_crm.campaigns set state='active',revision=revision+1,updated=now()
      where id=selected_id and company=b returning * into entry;
  elsif op in ('pause','resume','archive') then
    if op='pause' and entry.state<>'active' or op='resume' and entry.state<>'paused' or entry.state='archived'
      then return '{"error":"conflict"}'; end if;
    update rutherford_crm.campaigns set state=case op when 'pause' then 'paused' when 'resume' then 'active' else 'archived' end,
      revision=revision+1,updated=now() where id=selected_id and company=b returning * into entry;
  elsif op in ('approve','done','skip','replied','stop') then
    select * into member_row from rutherford_crm.campaign_members m
      where m.campaign=selected_id and m.person=active_id and m.company=b for update;
    if not found or entry.state not in ('paused','active') or member_row.status in ('replied','stopped')
       or (member_row.status='completed' and op<>'replied') then return '{"error":"conflict"}'; end if;
    step_data:=entry.steps->member_row.step;
    if op in ('approve','done','skip') and (entry.state<>'active' or member_row.due>now() or step_data is null)
      then return '{"error":"unavailable"}'; end if;
    if op in ('approve','done') then
      select details into person_data from rutherford_crm.candidates(b,entry.filters) where pid=active_id and usable;
      if not fresh or person_data is null or rutherford_crm.destination(person_data)<>member_row.destination or
         (step_data->>'channel' in ('invite','linkedin') and coalesce(person_data->>'linkedin','')='') or
         (step_data->>'channel'='call' and coalesce(person_data->>'phone','')='')
        then return '{"error":"unavailable"}'; end if;
    end if;
    if op='approve' and (step_data->>'channel' not in ('invite','linkedin')
       or member_row.approved is not null or length(trim(coalesce(request->>'text',''))) not between 1 and
         case when step_data->>'channel'='invite' then 200 else 3000 end
       or strpos(request->>'text','{{')>0 or strpos(request->>'text','}}')>0
       or (step_data->>'channel'='linkedin' and request->'connected' is distinct from 'true'::jsonb))
      then return '{"error":"invalid"}'; end if;
    if op='done' and step_data->>'channel' in ('invite','linkedin') and member_row.approved is null
      then return '{"error":"unavailable"}'; end if;
    n:=member_row.step+case when op in ('done','skip') then 1 else 0 end;
    update rutherford_crm.campaign_members m
      set status=case when op='replied' then 'replied' when op='stop' then 'stopped'
        when n>=jsonb_array_length(entry.steps) then 'completed' else 'pending' end,
      approved=case when op='approve' then trim(request->>'text') else null end,
      history=history||jsonb_build_array(jsonb_build_object('action',op,'step',m.step,'at',now())),
      step=n,due=case when op in ('done','skip') and n<jsonb_array_length(entry.steps)
        then now()+make_interval(days=>(entry.steps->n->>'delay')::integer) else m.due end
      where m.company=b and m.campaign=selected_id and m.person=active_id;
    update rutherford_crm.campaigns set revision=revision+1,updated=now()
      where id=selected_id and company=b returning * into entry;
  end if;
  with all_members as materialized (
    select m.person,m.step,m.status,m.due,m.history,coalesce(fresh and c.usable and
      m.destination=rutherford_crm.destination(c.details),false) as valid
    from rutherford_crm.campaign_members m
    left join rutherford_crm.candidates(b,entry.filters) c on c.pid=m.person
    where m.campaign=selected_id and m.company=b
  ), subset as (
    select m.*,case when m.valid and entry.state='active' then t2.approved end as approved,
      case when m.valid then t.data else jsonb_build_object('name',t.data->>'name','orgName',t.data->>'orgName') end as contact
    from all_members m join rutherford_crm.campaign_members t2 on t2.campaign=selected_id and t2.company=b and t2.person=m.person
    left join rutherford_crm.contacts t on t.company=b and t.person=m.person
    order by (m.status='pending') desc,m.due,m.person limit 20 offset (page_num-1)*20
  )
  select jsonb_build_object('campaign',to_jsonb(entry),'fresh',fresh,'asOf',stamp,'total',count(*),
    'due',count(*) filter(where status='pending' and due<=now()),
    'replies',count(*) filter(where status='replied'),'completed',count(*) filter(where status='completed'),
    'reached',count(*) filter(where history @> '[{"action":"done"}]'),
    'rows',coalesce((select jsonb_agg(to_jsonb(t) order by (t.status='pending') desc,t.due,t.person) from subset t),'[]'::jsonb))
    into result from all_members;
  return result;
end $$;
revoke all on function public.admin_crm_campaigns(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_campaigns(uuid,uuid,jsonb) to service_role;

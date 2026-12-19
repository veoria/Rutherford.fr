-- Scoped organisation links travel with the directory, even when an account
-- has no contact. Publish both projections in the same transaction.
create table rutherford_crm.org_channels (
  company text not null check(company in ('R','V')),
  org_id bigint not null check(org_id > 0),
  data jsonb not null check(data->>'role' in ('end','distributor','reseller','other','review')),
  primary key(company,org_id)
);
alter table rutherford_crm.org_channels enable row level security;
revoke all on rutherford_crm.org_channels from public,anon,authenticated,service_role;

-- The production API enforces safeupdate. Keep that protection enabled.
create or replace function public.crm_contacts_finish(ticket uuid,payload jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  previous_count integer;
  new_count integer;
  ambiguous boolean;
  channel_rows jsonb;
  people_rows jsonb;
begin
  perform from rutherford_crm.jobs where source='contacts' and lease=ticket
    and started_at>now()-interval '3 minutes' for update;
  if not found then return false; end if;
  if payload is null then
    update rutherford_crm.jobs set lease=null,failed_at=now() where source='contacts';
    return false;
  end if;
  select count(distinct person) into previous_count from rutherford_crm.contacts;
  if jsonb_typeof(payload)<>'array' or jsonb_array_length(payload)=0 then raise exception 'Missing contacts'; end if;
  select jsonb_agg(e) filter(where e->'data'->>'entity'='organization'),
         jsonb_agg(e) filter(where e->'data'->>'entity' is distinct from 'organization')
    into channel_rows,people_rows from jsonb_array_elements(payload) e;
  if people_rows is null then raise exception 'Missing contacts'; end if;
  -- During deployment the previous worker may still submit a contacts-only snapshot.
  if channel_rows is not null then
    if exists (
      with totals as (select e->>'brand' as b,count(*) as n from jsonb_array_elements(channel_rows) e group by 1)
      select from (values ('R'),('V')) companies(b) left join totals using (b)
      where n is null or n < (select count(*)*0.9 from rutherford_crm.org_channels c where c.company=companies.b)
    ) then raise exception 'Incomplete organisation links'; end if;
    insert into rutherford_crm.org_channels as c(company,org_id,data)
      select e->>'brand',(e->'data'->>'id')::bigint,
        jsonb_build_object('brand',e->>'brand','role',e->'data'->>'role',
          'distributor',e->'data'->>'distributor','distributorOffice',e->'data'->>'distributorOffice',
          'reseller',e->'data'->>'reseller','endCustomer',e->'data'->>'endCustomer',
          'channelNote',e->'data'->>'channelNote')
      from jsonb_array_elements(channel_rows) e
      on conflict (company,org_id) do update set data=excluded.data where c.data is distinct from excluded.data;
    delete from rutherford_crm.org_channels c where (c.company,c.org_id) in (
      select company,org_id from rutherford_crm.org_channels
      except select e->>'brand',(e->'data'->>'id')::bigint from jsonb_array_elements(channel_rows) e
    );
  end if;
  payload:=people_rows;
  -- Validate the complete source before changing any existing contact.
  with incoming as (
    select e->>'brand' as company, (e->'data'->>'id')::bigint as person
    from jsonb_array_elements(payload) e
  )
  select count(*),bool_or(mixed) into new_count,ambiguous from (
    select person,bool_or(company='U') and count(*)>1 as mixed from incoming group by person
  ) grouped_people;
  if new_count<previous_count*0.9 or new_count=0 or ambiguous
     then raise exception 'Incomplete contact batch'; end if;

  -- Retain stable rows, update only changed data and prune only missing keys.
  insert into rutherford_crm.contacts as c (company,person,data)
    select e->>'brand',(e->'data'->>'id')::bigint,e->'data' from jsonb_array_elements(payload) e
    on conflict (company,person) do update set data=excluded.data
    where c.data is distinct from excluded.data;
  delete from rutherford_crm.contacts as c
    where (c.company,c.person) in (
      select company,person from rutherford_crm.contacts
      except
      select e->>'brand',(e->'data'->>'id')::bigint from jsonb_array_elements(payload) e
    );
  update rutherford_crm.jobs set lease=null,succeeded_at=now() where source='contacts';
  insert into public.admin_audit_log(action,target_type,summary,metadata)
    values('crm.auto_sync','crm','Synchronisation des contacts',jsonb_build_object('source','contacts','count',new_count));
  return true;
end $$;
revoke all on function public.crm_contacts_finish(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.crm_contacts_finish(uuid,jsonb) to service_role;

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
  with scoped as materialized (
    select person,company,data from rutherford_crm.contacts where brand='A' or company=brand
  ), persons as materialized (
    select distinct on (person) person,company,data,
      array_agg(company) over (partition by person) as brands,
      bool_or((data->>'linked')::boolean) over (partition by person) as linked
    from scoped order by person,
      (data @> (filters - array['brand','q','orgId','country','language','label','product','marketing','audience','assignment','page'])) desc,
      case data->>'kind' when 'partner' then 1 when 'client' then 2 when 'prospect' then 3 else 4 end, company
  ), filtered as (
    select person,company,brands,linked,data, (data->>'eligible')::boolean as usable,
      row_number() over(partition by lower(data->>'email') order by (data->>'eligible')::boolean desc,person) as rn
    from persons p
    where (not filters ? 'orgId' or data->>'orgId'=filters->>'orgId')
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
revoke all on function public.crm_contacts_finish(uuid,jsonb),public.admin_crm_contacts(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.crm_contacts_finish(uuid,jsonb),public.admin_crm_contacts(uuid,uuid,jsonb) to service_role;

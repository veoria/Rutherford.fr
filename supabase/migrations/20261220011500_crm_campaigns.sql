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
      (data @> (filters - array['brand','hasLinkedin','q','orgId','country','language','label','product','marketing','audience','assignment','page'])) desc,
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

-- Planning and user-recorded tasks only. No sending, webhooks or background worker.
create table rutherford_crm.campaigns (
  id uuid primary key default gen_random_uuid(),
  company text not null check(company in ('R','V')),
  name text not null check(length(name) between 1 and 120),
  filters jsonb not null check(jsonb_typeof(filters)='object'),
  steps jsonb not null check(jsonb_array_length(steps) between 1 and 8),
  revision integer not null default 1,
  state text not null default 'draft' check(state in ('draft','active','paused','archived')),
  updated timestamptz not null default now(),
  unique(company,id)
);
create table rutherford_crm.campaign_members (
  company text not null, campaign uuid not null, person bigint not null,
  destination text not null,
  approved text check(length(approved) between 1 and 3000),
  step integer not null default 0 check(step between 0 and 8),
  due timestamptz not null default now(),
  status text not null default 'pending' check(status in ('pending','completed','replied','stopped')),
  history jsonb not null default '[]'::jsonb,
  primary key(campaign,person),
  foreign key(company,campaign) references rutherford_crm.campaigns(company,id)
);
alter table rutherford_crm.campaigns enable row level security;
alter table rutherford_crm.campaign_members enable row level security;
revoke all on rutherford_crm.campaigns,rutherford_crm.campaign_members from public,anon,authenticated,service_role;

-- Changing the person’s organisation or endpoints requires a new review.
create function rutherford_crm.destination(d jsonb) returns text language sql immutable strict set search_path='' as $$
  select encode(sha256(convert_to(jsonb_build_array(lower(d->>'email'),d->>'orgId',d->>'phone',d->>'linkedin',d->>'name',d->>'orgName')::text,'UTF8')),'hex')
$$;
revoke all on function rutherford_crm.destination(jsonb) from public,anon,authenticated,service_role;

create function rutherford_crm.candidates(tenant text,filters jsonb)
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
  ), ranked as (
    select *,row_number() over(partition by lower(data->>'email') order by ok desc,person) as rn
    from selected
  )
  select person,data,ok and rn=1 from ranked
  where coalesce(filters->>'audience','0')<>'1' or (ok and rn=1)
$$;
revoke all on function rutherford_crm.candidates(text,jsonb) from public,anon,authenticated,service_role;

create function public.admin_crm_campaigns(actor_id uuid,session_id uuid,request jsonb) returns jsonb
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

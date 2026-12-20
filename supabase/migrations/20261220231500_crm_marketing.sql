-- Editorial records belong to one company. No direct PostgREST table access,
-- even with a service key. Existing read-only MCP grants do not authorize writes.
begin;
create table rutherford_crm.marketing_posts (
  id uuid primary key,
  company text not null check (company in ('R','V')),
  revision int not null default 1,
  content jsonb not null check (
    jsonb_typeof(content)='object' and content ?& array['channel','title','text','mediaUrl','scheduledAt','track']
    and content->>'channel' in ('linkedin','facebook','instagram','x','tiktok','youtube')
    and length(content->>'title') between 1 and 100 and length(content->>'text') between 1 and 5000
  ),
  status text not null default 'draft' check (status in ('draft','approved','sending','scheduled','published','failed','cancelled')),
  approved_at timestamptz,
  source text check(source in ('manual','buffer')),
  provider_id text unique,
  permalink text not null default '',
  metrics jsonb not null default '{}'::jsonb,
  synced_at timestamptz,
  changed_at timestamptz not null default now()
);
create index marketing_brand on rutherford_crm.marketing_posts(company,changed_at desc);
create unique index marketing_link on rutherford_crm.marketing_posts(company,permalink) where permalink<>'';
create table rutherford_crm.marketing_conversions (
  validation_id uuid primary key references public.console_validations(id) on delete cascade,
  post_id uuid not null references rutherford_crm.marketing_posts(id),
  approved_at timestamptz
);
create index marketing_post_matches on rutherford_crm.marketing_conversions(post_id);
alter table rutherford_crm.marketing_posts enable row level security;
alter table rutherford_crm.marketing_conversions enable row level security;
revoke all on rutherford_crm.marketing_posts,rutherford_crm.marketing_conversions from public,anon,authenticated,service_role;

-- Called after a successful console submission only. A shared tracking link
-- is a signal of origin, not permission to read the post or the customer.
create function public.crm_tag_validation(cv uuid, post uuid, network text) returns void
language sql security definer set search_path = '' as $$
  insert into rutherford_crm.marketing_conversions(validation_id,post_id,approved_at)
  select v.id,p.id,p.approved_at from public.console_validations v cross join rutherford_crm.marketing_posts p
    where v.id=cv and v.deleted_at is null and p.id=post and p.company='R'
      and p.content->>'channel'=network and p.content->'track'='true'::jsonb
      and p.status in ('approved','scheduled','published') and (p.content->>'scheduledAt')::timestamptz<=now()
  on conflict (validation_id) do nothing
$$;
revoke all on function public.crm_tag_validation(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.crm_tag_validation(uuid,uuid,text) to service_role;

create function public.admin_crm_marketing(actor_id uuid, session_id uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text := request->>'brand';
  op text := request->>'action';
  pid uuid := (request->>'id')::uuid;
  p rutherford_crm.marketing_posts%rowtype;
  payload jsonb;
  conflict constant jsonb := '{"conflict":true}';
begin
  if public.admin_crm_scope(actor_id,session_id) is distinct from array['R','V']::text[]
    or (select count(distinct actor) from rutherford_crm.access)<>1
    or b is null or b not in ('R','V') then return null; end if;
  if op='list' then
    select coalesce(jsonb_agg(m.content || jsonb_build_object(
      'id',m.id,'revision',m.revision,'status',m.status,'approvedAt',m.approved_at,
      'source',m.source,'permalink',m.permalink,'metrics',m.metrics,'syncedAt',m.synced_at,
      'conversions',a.n,'deals',coalesce(a.ids,'[]'::jsonb))
      order by m.changed_at desc,m.id),'[]'::jsonb) into payload
    from rutherford_crm.marketing_posts m
    left join lateral (
      select count(*) as n,jsonb_agg(distinct v.pipedrive_deal_id)
          filter(where v.pipedrive_deal_id>0) as ids
      from rutherford_crm.marketing_conversions c join public.console_validations v on v.id=c.validation_id
      where c.post_id=m.id and m.company='R' and m.status='published' and v.deleted_at is null
        and c.approved_at is not distinct from m.approved_at
    ) a on true where m.company=b;
  elsif op='create' then
    insert into rutherford_crm.marketing_posts(id,company,content) values(pid,b,request->'content')
      on conflict do nothing returning * into p;
    if not found then return conflict; end if;
  else
    select * into p from rutherford_crm.marketing_posts m where m.id=pid and m.company=b for update;
    if not found or p.revision is distinct from (request->>'revision')::int then return conflict; end if;
    if op='save' and p.status in ('draft','approved') then
      p.content:=request->'content'; p.status:='draft'; p.approved_at:=null;
    elsif op='approve' and p.status='draft' and request->>'confirm'='true' then
      p.status:='approved'; p.approved_at:=now();
    elsif op='cancel' and p.status in ('approved','draft') then
      p.status:='cancelled'; p.approved_at:=null;
    elsif op='reopen' and p.status in ('approved','cancelled','failed') and p.provider_id is null then
      p.status:='draft'; p.source:=null; p.approved_at:=null;
    elsif op='record' and (p.status in ('draft','approved') or (p.status='published' and p.source='manual'))
      and (p.content->>'scheduledAt')::timestamptz<=now() and length(request->>'permalink')>0
      and request->>'channel'=p.content->>'channel' and request->>'confirm'='true' then
      p.status:='published'; p.source:='manual'; p.permalink:=request->>'permalink';
      p.metrics:=request->'metrics'; p.synced_at:=now();
    elsif op='claim' and p.status='approved' and p.approved_at is not null and request->>'confirm'='true'
      and (p.content->>'scheduledAt')::timestamptz>now()+interval '2 minutes' then
      -- Commit the lock before the provider call. A timeout never permits an automatic retry.
      p.status:='sending'; p.source:='buffer';
    elsif op='settle' and p.status='sending' then
      if request->>'status'='scheduled' and length(request->>'providerId')>0 then
        p.status:='scheduled'; p.provider_id:=request->>'providerId';
      elsif request->>'status'='failed' then p.status:='failed'; p.source:=null;
      else return conflict; end if;
    elsif op='lookup' and p.status in ('scheduled','published') and p.provider_id is not null then
      payload:=jsonb_build_object('providerId',p.provider_id,'channel',p.content->>'channel');
    elsif op='sync' and p.provider_id is not null and
      ((p.status='scheduled' and request->>'status' in ('scheduled','published','failed','cancelled'))
        or (p.status='published' and request->>'status'='published')) then
      p.status:=request->>'status'; p.synced_at:=now(); p.metrics:=p.metrics || (request->'metrics');
      p.permalink:=coalesce(nullif(request->>'permalink',''),p.permalink);
    else return conflict;
    end if;
    if op<>'lookup' then
      update rutherford_crm.marketing_posts set
        revision=p.revision+1,changed_at=now(),content=p.content,status=p.status,
        source=p.source,provider_id=p.provider_id,approved_at=p.approved_at,
        metrics=p.metrics,synced_at=p.synced_at,permalink=p.permalink
        where id=pid and company=b returning * into p;
    end if;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,summary,metadata)
    values (actor_id,'crm.marketing.'||op,'marketing',pid::text,'Marketing · '||b,
      jsonb_build_object('brand',b,'revision',p.revision,'status',p.status));
  if op='claim' then return p.content || jsonb_build_object('revision',p.revision); end if;
  return coalesce(payload,jsonb_build_object('id',p.id,'revision',p.revision));
exception when unique_violation then return conflict;
end $$;
revoke all on function public.admin_crm_marketing(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_marketing(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

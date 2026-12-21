-- No sends, no changes to tasks and no delegation of CRM access to a model.
-- Absence of a per-company campaign opt-in always means disabled.
begin;

create table rutherford_crm.prospect_settings (
  company text not null,
  campaign uuid not null,
  owner_id uuid not null,
  primary key (company,campaign),
  foreign key (company,campaign) references rutherford_crm.campaigns(company,id) on delete cascade,
  foreign key (owner_id,company) references rutherford_crm.access(actor,company) on delete cascade
);
create table rutherford_crm.prospect_drafts (
  company text not null,
  campaign uuid not null,
  person bigint not null,
  operator_id uuid not null,
  context_id bytea not null,
  attempts smallint not null check (attempts between 1 and 3),
  attempted_at timestamptz not null,
  lease uuid unique,
  suggestion jsonb,
  check (lease is null or suggestion is null),
  primary key(company,campaign,person),
  foreign key(company,campaign) references rutherford_crm.prospect_settings(company,campaign) on delete cascade,
  foreign key(campaign,person) references rutherford_crm.campaign_members(campaign,person) on delete cascade
);
-- A separate bucket prevents settings changes or discarded drafts from
-- refunding any attempts. No customer information in daily counters.
create table rutherford_crm.prospect_usage (
  company text not null check (company in ('R','V')),
  utc_day date not null,
  attempts smallint not null check (attempts between 1 and 30),
  primary key(company,utc_day)
);
alter table rutherford_crm.prospect_settings enable row level security;
alter table rutherford_crm.prospect_drafts enable row level security;
alter table rutherford_crm.prospect_usage enable row level security;
revoke all on rutherford_crm.prospect_settings,rutherford_crm.prospect_drafts,rutherford_crm.prospect_usage
  from public,anon,authenticated,service_role;

-- Changing a draft's audience, sequence or assignment needs a new opt-in.
-- Approval, completion and postponement never rewrite the campaign model.
create function rutherford_crm.prospect_invalidate() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from rutherford_crm.prospect_settings where company=old.company and campaign=old.id;
  return new;
end $$;
revoke all on function rutherford_crm.prospect_invalidate() from public,anon,authenticated,service_role;
create trigger prospect_invalidate after update of steps,filters,state on rutherford_crm.campaigns
for each row when (new.state='archived' or old.steps<>new.steps or old.filters<>new.filters)
execute function rutherford_crm.prospect_invalidate();

-- Reject free text containing obvious contact coordinates. In particular,
-- an address pasted directly in a template must not reach the worker.
create function rutherford_crm.prospect_safe(value text) returns boolean
language sql immutable strict set search_path = '' as $$
  select value !~* '(@|https?://|www\.|mailto:|tel:|[0-9][0-9 .()/-]{6,}[0-9])'
    and translate(value,E'\r\n\t','') !~ '[[:cntrl:]]'
$$;
revoke all on function rutherford_crm.prospect_safe(text) from public,anon,authenticated,service_role;

-- One projection for claiming, completing and reading. Keep the same
-- subscription, destination, freshness and operator checks as acquisition.
-- Campaign revisions also change on actions by OTHER contacts. Bind a
-- proposal to its own step, owner, grant and data, not those unrelated edits.
create function rutherford_crm.prospect_targets(tenant text, selected uuid[])
returns table(campaign uuid,version integer,person bigint,step integer,due timestamptz,
  operator_id uuid,context_id bytea,channel text,body text,lang text,country text,job text)
language sql stable set search_path = '' as $$
  with campaigns as materialized (
    select c.id,c.revision,c.filters,c.steps,s.owner_id
    from rutherford_crm.prospect_settings s
    join rutherford_crm.campaigns c on c.id=s.campaign and c.company=s.company
    join auth.users u on u.id=s.owner_id
    join public.profiles p on p.id=u.id
    where c.company=tenant and c.state='active' and (selected is null or c.id=any(selected))
      and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
      and p.account_type='team' and p.is_admin and split_part(lower(u.email),'@',2) in ('rutherford.fr','veoria.fr')
      and exists(select from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
      and (select count(*)=2 from rutherford_crm.access)
      and (select count(*)=2 from rutherford_crm.access a where a.actor=u.id and a.email=lower(u.email))
      and exists(select from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes')
      and exists(select from rutherford_crm.campaign_members m where m.campaign=c.id and m.company=tenant
        and m.status='pending' and m.approved is null and m.due<=now())
  ), tasks as (
    select c.id,c.revision,m.person,m.step,m.due,m.destination,c.owner_id,
      coalesce(d.id,c.owner_id) as operator_id,d.revision as grant_version,
      s.stage->>'channel' as channel,s.stage->>'body' as body,t.details,
      lower(btrim(t.details->>'language')) as lang,
      coalesce(t.details->>'job','') as job,coalesce(t.details->>'country','') as country
    from campaigns c
    cross join lateral rutherford_crm.candidates(tenant,c.filters) t
    join rutherford_crm.campaign_members m on m.campaign=c.id and m.person=t.pid and m.company=tenant
    cross join lateral (select c.steps->m.step as stage) s
    left join rutherford_crm.team_directory d on to_jsonb(d.id)=s.stage->'assignee'
      and d.eligible and d.assigned and d.mfa and
      (case tenant when 'R' then d.rights_r when 'V' then d.rights_v end)->'permissions' ?& array['sales','contacts']
    where m.status='pending' and m.approved is null and m.due<=now()
      and (not (s.stage ? 'assignee') or d.id is not null)
      and s.stage->>'channel' in ('email','invite','linkedin','call')
      and t.usable and m.destination=rutherford_crm.destination(t.details)
      and rutherford_crm.acquisition_endpoint(t.details,s.stage->>'channel') is not null
  )
  select t.id,t.revision,t.person,t.step,t.due,t.operator_id,
    sha256(convert_to(jsonb_build_array(tenant,t.id,t.person,t.step,t.operator_id,t.grant_version,
      t.owner_id,t.destination,t.channel,t.body,t.lang,t.country,t.job,t.details->>'firstName',
      t.details->>'reseller',t.details->>'distributor')::text,'UTF8')),
    t.channel,t.body,
    case when t.lang ~ '^[a-z]{2}([-_][a-z]{2})?$' then left(t.lang,2)
      when t.lang in ('français','francais','french') then 'fr'
      when t.lang in ('anglais','english') then 'en'
      when t.lang in ('allemand','deutsch','german') then 'de'
      when t.lang in ('espagnol','español','spanish') then 'es'
      when t.lang in ('italien','italiano','italian') then 'it'
      when t.lang in ('portugais','português','portuguese') then 'pt'
      else '' end,t.country,t.job
  from tasks t
  where length(t.country)<=80 and length(t.job)<=100 and length(btrim(t.body)) between 1 and 3000
    and rutherford_crm.prospect_safe(t.body) and rutherford_crm.prospect_safe(t.country)
    and rutherford_crm.prospect_safe(t.job)
    and not exists(
      select from unnest(array[t.details->>'name',t.details->>'firstName',t.details->>'orgName']) v
      where length(btrim(v))>=3 and strpos(lower(concat_ws(' ',t.body,t.job,t.country)),lower(btrim(v)))>0
    )
$$;
revoke all on function rutherford_crm.prospect_targets(text,uuid[]) from public,anon,authenticated,service_role;

create function public.crm_prospect_agents(request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text:=request->>'action';
  b text:=request->>'brand';
  id_pattern constant text:='^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$';
  actor_id uuid;
  sid uuid;
  cid uuid;
  wanted uuid[];
  rights jsonb;
  consent boolean;
  fresh boolean;
  draft rutherford_crm.prospect_drafts%rowtype;
  item record;
  payload jsonb:=request->'result';
  accepted boolean:=false;
  output jsonb:='[]';
  batch_limit integer;
  bucket date;
  token uuid;
begin
  if jsonb_typeof(request) is distinct from 'object' or b is null or b not in ('R','V')
    or op is null or op not in ('settings','suggestions','collect','finish') then return null; end if;
  if op in ('settings','suggestions') then
    if coalesce(request->>'actor','') !~ id_pattern or coalesce(request->>'session','') !~ id_pattern then return null; end if;
    actor_id:=(request->>'actor')::uuid;
    sid:=(request->>'session')::uuid;
    perform pg_advisory_xact_lock(hashtextextended(actor_id::text,0));
    if op='settings' then
      if request-array['action','actor','session','brand','campaign','version','enabled']<>'{}'::jsonb
        or coalesce(request->>'campaign','') !~ id_pattern
        or jsonb_typeof(request->'version') is distinct from 'number'
        or (request ? 'enabled' and jsonb_typeof(request->'enabled') is distinct from 'boolean')
        or not rutherford_mcp.live(actor_id,sid) then return null; end if;
      cid:=(request->>'campaign')::uuid;
      perform from rutherford_crm.campaigns c where c.company=b and c.id=cid
        and c.revision::text=request->>'version' and c.state in ('active','draft','paused') for update;
      if not found or not rutherford_mcp.live(actor_id,sid) then return null; end if;
      if request ? 'enabled' then
        if request->'enabled'='true' then
          begin
            insert into rutherford_crm.prospect_settings(company,campaign,owner_id)
              values(b,cid,actor_id) on conflict do nothing;
          exception when check_violation then
            -- Automatic sends and AI proposals are mutually exclusive.
            return null;
          end;
        else
          delete from rutherford_crm.prospect_settings where company=b and campaign=cid;
        end if;
        insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
          values(actor_id,'crm.prospect.settings','crm',cid::text,
            jsonb_build_object('brand',b,'enabled',request->'enabled','version',request->'version'));
      end if;
      consent:=exists(select from rutherford_crm.prospect_settings where company=b and campaign=cid and owner_id=actor_id);
      return jsonb_build_object('enabled',consent,'ready',case when not consent then 0 else (
        select count(*) from rutherford_crm.prospect_targets(b,array[cid]) t
        join rutherford_crm.prospect_drafts d on d.campaign=t.campaign and d.person=t.person and d.company=b
          and d.context_id=t.context_id and d.operator_id=t.operator_id where d.suggestion is not null) end);
    end if;

    -- Recompute both operator permissions and the visible subset. An admin
    -- preview, a supplied operator id or a prior draft grants no access.
    if request-array['action','actor','session','brand','revision','items']<>'{}'::jsonb
      or jsonb_typeof(request->'items') is distinct from 'array' then return null; end if;
    if jsonb_array_length(request->'items')>30 or exists(
      select from jsonb_array_elements(request->'items') x
      where case when jsonb_typeof(x)<>'object' then true else
        x-array['campaign','version','person','step']<>'{}'::jsonb
        or coalesce(x->>'campaign','') !~ id_pattern
        or jsonb_typeof(x->'version') is distinct from 'number' or x->>'version' !~ '^[1-9][0-9]{0,9}$'
        or jsonb_typeof(x->'person') is distinct from 'number' or x->>'person' !~ '^[1-9][0-9]{0,15}$'
        or jsonb_typeof(x->'step') is distinct from 'number' or x->>'step' !~ '^[0-7]$' end
      ) then return null; end if;
    rights:=rutherford_crm.team_rights(actor_id,sid);
    if rights is null or rights->'revision' is distinct from request->'revision'
      or not coalesce(rights->b->'permissions' ?& array['sales','contacts'],false) then return null; end if;
    select coalesce(array_agg(distinct (x->>'campaign')::uuid),'{}') into wanted from jsonb_array_elements(request->'items') x;
    select coalesce(jsonb_agg(jsonb_build_object('campaign',t.campaign,'version',t.version,'person',t.person,
      'step',t.step,'body',d.suggestion->'body','advice',d.suggestion->'advice') order by t.due,t.campaign,t.person),'[]')
    into output
    from rutherford_crm.prospect_targets(b,wanted) t
    join rutherford_crm.prospect_drafts d on d.company=b and d.campaign=t.campaign and d.person=t.person
      and d.context_id=t.context_id and d.operator_id=t.operator_id
    where t.operator_id=actor_id and d.suggestion is not null
      and exists(select from jsonb_array_elements(request->'items') x
        where (x->>'campaign')::uuid=t.campaign and x->>'version'=t.version::text
          and x->>'person'=t.person::text and x->>'step'=t.step::text);
    return output;
  end if;

  -- Serialize the private writers per company. No lock is held during
  -- generation itself. A reserved job counts even if the worker crashes.
  perform pg_advisory_xact_lock(hashtextextended('prospect_agent:'||b,0));
  perform from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes' for share;
  fresh:=found;
  if op='collect' then
    if request-array['action','brand','limit']<>'{}'::jsonb or jsonb_typeof(request->'limit') is distinct from 'number'
      or request->>'limit' !~ '^[1-8]$' then return null; end if;
    if not fresh then return output; end if;
    bucket:=(clock_timestamp() at time zone 'UTC')::date;
    batch_limit:=least((request->>'limit')::integer,30-coalesce(
      (select attempts from rutherford_crm.prospect_usage where company=b and utc_day=bucket),0));
    if batch_limit<=0 then return output; end if;
    for item in
      select t.*,case when d.context_id=t.context_id then d.attempts+1 else 1 end as attempt
      from rutherford_crm.prospect_targets(b,null) t
      join rutherford_crm.campaigns c on c.id=t.campaign and c.company=b and c.revision=t.version
      join rutherford_crm.campaign_members m on m.campaign=c.id and m.company=b and m.person=t.person
        and m.step=t.step and m.status='pending' and m.approved is null and m.due<=now()
      left join rutherford_crm.prospect_drafts d on d.company=b and d.campaign=c.id and d.person=m.person
      where d.context_id is distinct from t.context_id or
        (d.suggestion is null and d.attempts<3 and d.attempted_at<=now()-interval '10 minutes')
      order by d.attempted_at nulls first,t.due,t.campaign,t.person
      limit batch_limit for share of c,m skip locked
    loop
      -- Do not wait on a concurrent permission edit behind a campaign lock.
      if not pg_try_advisory_xact_lock(hashtextextended(item.operator_id::text,0)) then continue; end if;
      token:=gen_random_uuid();
      insert into rutherford_crm.prospect_drafts(company,campaign,person,operator_id,context_id,attempts,attempted_at,lease)
        values(b,item.campaign,item.person,item.operator_id,item.context_id,item.attempt,now(),token)
        on conflict (company,campaign,person) do update set operator_id=excluded.operator_id,context_id=excluded.context_id,
          attempts=excluded.attempts,attempted_at=excluded.attempted_at,lease=excluded.lease,suggestion=null;
      output:=output||jsonb_build_array(jsonb_build_object('lease',token,'channel',item.channel,'body',item.body,
        'step',item.step,'language',item.lang,'country',item.country,'job',item.job));
    end loop;
    if jsonb_array_length(output)>0 then
      insert into rutherford_crm.prospect_usage as u(company,utc_day,attempts)
        values(b,bucket,jsonb_array_length(output))
        on conflict (company,utc_day) do update set attempts=u.attempts+excluded.attempts;
    end if;
    return output;
  end if;

  if request-array['action','brand','lease','result']<>'{}'::jsonb or coalesce(request->>'lease','') !~ id_pattern
    or payload is null then return null; end if;
  token:=(request->>'lease')::uuid;
  select * into draft from rutherford_crm.prospect_drafts where company=b and lease=token;
  if not found then return '{"ok":false}'; end if;
  if fresh and draft.attempted_at>now()-interval '5 minutes'
    and pg_try_advisory_xact_lock(hashtextextended(draft.operator_id::text,0)) then
    perform from rutherford_crm.campaigns where id=draft.campaign and company=b for share;
    perform from rutherford_crm.campaign_members where campaign=draft.campaign and company=b and person=draft.person for share;
    select t.channel,t.body into item from rutherford_crm.prospect_targets(b,array[draft.campaign]) t
      where t.person=draft.person and t.context_id=draft.context_id and t.operator_id=draft.operator_id;
    if found then
      if payload='null'::jsonb then
        accepted:=true;
      elsif jsonb_typeof(payload)='object' then
        accepted:=payload-array['body','advice']='{}'::jsonb
          and jsonb_typeof(payload->'body')='string' and jsonb_typeof(payload->'advice')='string'
          and length(payload->>'body') between 1 and (case when item.channel='invite' then 200 else 3000 end)
          and length(payload->>'advice') between 1 and 400
          and payload->>'body' ~ '[^[:space:]]' and payload->>'advice' ~ '[^[:space:]]'
          and rutherford_crm.prospect_safe(payload->>'body') and rutherford_crm.prospect_safe(payload->>'advice')
          and payload->>'advice' !~ '[{}]'
          and regexp_replace(payload->>'body','\{\{(prenom|nom|organisation|pays|revendeur|distributeur|societe)\}\}','','g') !~ '[{}]'
          and array(select a from regexp_matches(payload->>'body','\{\{(\w+)\}\}','g') a order by a)
            =array(select a from regexp_matches(item.body,'\{\{(\w+)\}\}','g') a order by a);
      end if;
    end if;
  end if;
  update rutherford_crm.prospect_drafts set lease=null,
    suggestion=case when accepted and payload<>'null'::jsonb then payload end
    where company=b and lease=token;
  return jsonb_build_object('ok',found and coalesce(accepted,false));
end $$;
revoke all on function public.crm_prospect_agents(jsonb) from public,anon,authenticated;
grant execute on function public.crm_prospect_agents(jsonb) to service_role;
notify pgrst,'reload schema';
commit;

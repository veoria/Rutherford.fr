-- Rutherford only. No account, mailbox or campaign gets send authority
-- from this migration. Every campaign requires its sender's explicit opt-in.
begin;
alter table rutherford_crm.mailboxes add column can_send boolean not null default false;

create table rutherford_crm.mail_operators (
  actor uuid primary key references auth.users(id) on delete cascade,
  email text not null unique check (email=lower(email) and email ~ '^[^@[:space:]]+@rutherford\.fr$')
);
create function rutherford_crm.mail_operator(who uuid,login text,as_owner boolean)
returns boolean language sql stable set search_path = '' as $$
  select rutherford_crm.mail_authorized(who,'R',login,as_owner)
    and (as_owner or exists(select from rutherford_crm.mail_operators o where o.actor=who and o.email=login))
$$;
revoke all on function rutherford_crm.mail_operator(uuid,text,boolean) from public,anon,authenticated,service_role;

create table rutherford_crm.mail_approvals (
  company text not null default 'R' check (company='R'),
  campaign uuid primary key,
  foreign key(company,campaign) references rutherford_crm.campaigns(company,id),
  actor uuid not null,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  enabled boolean not null default true,
  stage text not null default 'idle' check (stage in ('idle','checking','sending','incident')),
  attempted_at timestamptz,
  person bigint,
  step integer,
  lease uuid unique,
  marker uuid unique,
  check ((lease is not null)=(stage in ('checking','sending'))),
  check ((marker is not null)=(lease is not null)),
  check ((person is not null)=(stage<>'idle')),
  check ((step is not null)=(stage<>'idle'))
);
-- Burn one slot immediately before the network operation. Never reclaim
-- an ambiguous attempt or store a subject, address, body or token here.
create table rutherford_crm.mail_sends (
  campaign uuid not null,
  person bigint not null,
  step integer not null,
  account uuid not null,
  utc_day date not null,
  outcome text not null default 'sending' check (outcome in ('sending','accepted','unknown')),
  primary key(campaign,person,step)
);
create index mail_sends_daily on rutherford_crm.mail_sends(account,utc_day);
alter table rutherford_crm.mail_operators enable row level security;
alter table rutherford_crm.mail_approvals enable row level security;
alter table rutherford_crm.mail_sends enable row level security;
revoke all on rutherford_crm.mail_operators,rutherford_crm.mail_approvals,rutherford_crm.mail_sends
  from public,anon,authenticated,service_role;

-- Loss of a grant, change of account, pause or campaign edit permanently
-- interrupts the authorization. Keep evidence of any in-flight call.
create function rutherford_crm.mail_interrupt() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name='campaigns' then
    update rutherford_crm.mail_approvals set enabled=false where campaign=old.id and enabled;
  else
    update rutherford_crm.mail_approvals set enabled=false where actor=old.actor and enabled;
    -- If the operator is removed, an idle approval has nobody left to
    -- dismiss it. Never clear a delivery in progress or an unresolved incident.
    if tg_table_name='mail_operators' or (tg_table_name='team_permissions' and tg_op='DELETE') then
      delete from rutherford_crm.mail_approvals where actor=old.actor and stage='idle';
    end if;
  end if;
  return null;
end $$;
revoke all on function rutherford_crm.mail_interrupt() from public,anon,authenticated,service_role;
create trigger mail_pause after update of state,steps,filters on rutherford_crm.campaigns
  for each row when (new.state<>'active' or old.steps<>new.steps or old.filters<>new.filters)
  execute function rutherford_crm.mail_interrupt();
create trigger mail_disconnect after delete on rutherford_crm.mailboxes
  for each row execute function rutherford_crm.mail_interrupt();
create trigger mail_revoke after update on rutherford_crm.mailboxes
  for each row when (not new.can_send or new.ciphertext is null or new.account<>old.account
    or new.email<>old.email or new.consented_at<>old.consented_at or new.as_owner<>old.as_owner)
  execute function rutherford_crm.mail_interrupt();
create trigger mail_operator_revoke after update or delete on rutherford_crm.mail_operators
  for each row execute function rutherford_crm.mail_interrupt();
create trigger mail_assignment_change after update or delete on rutherford_crm.team_permissions
  for each row execute function rutherford_crm.mail_interrupt();

-- The admin and team RPCs already lock the campaign before modifying a
-- member. Neither manual completion nor skipping can race an automatic send.
-- Explicit stop and reply must stay available, including during an incident.
create function rutherford_crm.mail_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists(select from rutherford_crm.mail_approvals a where a.campaign=new.campaign) then return new; end if;
  if tg_table_name='prospect_settings' then
    raise exception 'Campaign already managed by mail automation' using errcode='23514';
  end if;
  if new.status in ('stopped','replied') and new.step=old.step then return new; end if;
  if new.history#>>'{-1,source}'='microsoft365_auto' and new.step=old.step+1 and exists(
    select from rutherford_crm.mail_sends s where s.campaign=old.campaign and s.person=old.person
      and s.step=old.step and s.outcome='accepted') then return new; end if;
  raise exception 'Campaign already managed by mail automation' using errcode='23514';
end $$;
revoke all on function rutherford_crm.mail_guard() from public,anon,authenticated,service_role;
create trigger mail_guard before update on rutherford_crm.campaign_members
  for each row when (old.company='R') execute function rutherford_crm.mail_guard();
create trigger mail_guard before insert on rutherford_crm.prospect_settings
  for each row when (new.company='R') execute function rutherford_crm.mail_guard();

-- A manual stop or the independent reply worker may close the final contact.
-- Leave any worker holding a lease to settle its own attempt.
create function rutherford_crm.mail_end_if_complete() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from rutherford_crm.mail_approvals a where a.campaign=new.campaign and a.stage='idle'
    and not exists(select from rutherford_crm.campaign_members m where m.campaign=new.campaign and m.status='pending');
  return null;
end $$;
revoke all on function rutherford_crm.mail_end_if_complete() from public,anon,authenticated,service_role;
create trigger mail_end_if_complete after update of status on rutherford_crm.campaign_members
  for each row when (old.company='R' and old.status='pending' and new.status in ('stopped','replied'))
  execute function rutherford_crm.mail_end_if_complete();

-- Private canonical snapshot for preview, consent, claim and final preflight.
-- Keep *all* original recipients in the digest so removals or additions
-- invalidate approval. Only pending contacts are projected to the sender.
create function rutherford_crm.mail_batch(cid uuid,who uuid) returns jsonb
language sql stable set search_path = '' as $$
  with plan as materialized (
    select c.id,c.filters,c.steps,b.account,b.email,b.consented_at,b.as_owner,
      case when b.as_owner then 0 else d.revision end as grant_version
    from rutherford_crm.campaigns c
    join rutherford_crm.mailboxes b on b.company=c.company and b.actor=who
    left join rutherford_crm.team_directory d on d.id=who
    where c.company='R' and c.id=cid and c.state='active' and b.can_send and b.ciphertext is not null
      and rutherford_crm.mail_operator(who,b.email,b.as_owner)
      and not exists(select from rutherford_crm.prospect_settings p where p.campaign=c.id)
      and exists(select from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes')
      and (select count(*) from rutherford_crm.campaign_members m where m.campaign=c.id) between 1 and 30
      and not exists(
        select from jsonb_array_elements(c.steps) with ordinality t(s,i)
        where s->>'channel' is distinct from 'email'
          or (case when b.as_owner then s ? 'assignee' else s->'assignee' is distinct from to_jsonb(who) end)
          or jsonb_typeof(s->'delay') is distinct from 'number'
          or (case when i=1 then s->>'delay'<>'0' else s->>'delay' !~ '^([1-9]|[1-8][0-9]|90)$' end)
          or jsonb_typeof(s->'subject') is distinct from 'string' or jsonb_typeof(s->'body') is distinct from 'string'
          or length(s->>'subject') not between 1 and 160 or length(s->>'body') not between 1 and 3000
          or s->>'subject' ~ '[[:cntrl:]]' or s->>'subject' !~ '[^[:space:]]' or s->>'body' !~ '[^[:space:]]'
          or translate(s->>'body',E'\n\r\t','') ~ '[[:cntrl:]]'
      )
  ), audience as materialized (
    select p.id,p.email as sender,m.person,m.status,m.step,m.history,m.approved,m.destination,t.usable,t.details,
      rutherford_crm.acquisition_endpoint(t.details,'email') as recipient,
      jsonb_build_object('name',rutherford_crm.team_label(t.details->>'name'),
        'firstName',rutherford_crm.team_label(t.details->>'firstName'),
        'orgName',rutherford_crm.team_label(t.details->>'orgName'),
        'country',rutherford_crm.team_label(t.details->>'country'),
        'reseller',rutherford_crm.team_label(t.details->>'reseller'),
        'distributor',rutherford_crm.team_label(t.details->>'distributor')) as vars
    from plan p join rutherford_crm.campaign_members m on m.campaign=p.id and m.company='R'
    left join lateral rutherford_crm.candidates('R',p.filters) t on t.pid=m.person
  ), checked as (
    select id,
      bool_and(usable is true and recipient is not null and lower(recipient)<>sender and approved is null
        and destination=rutherford_crm.destination(details)) as valid,
      bool_and(status='pending' and step=0 and history='[]') as pristine,
      jsonb_agg(jsonb_build_array(person,destination,recipient,vars) order by person) as snapshot,
      jsonb_agg(jsonb_build_object('person',person,'email',recipient,'name',vars->'name','orgName',vars->'orgName',
        'vars',vars) order by person) filter(where status='pending') as recipients
    from audience group by id
  )
  select jsonb_build_object('fingerprint',encode(sha256(convert_to(jsonb_build_array(
      p.id,p.filters,p.steps,who,p.account,p.email,extract(epoch from p.consented_at),p.as_owner,p.grant_version,
      a.snapshot)::text,'UTF8')),'hex'),
    'pristine',a.pristine,'recipients',a.recipients,
    'steps',(select jsonb_agg(jsonb_build_object('delay',s->'delay','subject',s->'subject','body',s->'body') order by i)
      from jsonb_array_elements(p.steps) with ordinality t(s,i)))
    from plan p join checked a on p.id=a.id where a.valid and a.recipients is not null
$$;
revoke all on function rutherford_crm.mail_batch(uuid,uuid) from public,anon,authenticated,service_role;

-- The web server may only request flags for an independently authorized
-- set of campaign IDs. Never expose the provider's account or private state.
create function public.crm_automated_campaigns(request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(request) is distinct from 'object' or request->>'brand' is distinct from 'R'
    or request-array['brand','campaigns']<>'{}' or jsonb_typeof(request->'campaigns') is distinct from 'array'
    then return null; end if;
  if jsonb_array_length(request->'campaigns')>100 or exists(select from jsonb_array_elements(request->'campaigns') v
     where jsonb_typeof(v)<>'string' or (v#>>'{}') !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$') then return null; end if;
  return (select coalesce(jsonb_agg(a.campaign order by a.campaign),'[]') from rutherford_crm.mail_approvals a
    where a.campaign in (select v::uuid from jsonb_array_elements_text(request->'campaigns') v));
end $$;
revoke all on function public.crm_automated_campaigns(jsonb) from public,anon,authenticated;
grant execute on function public.crm_automated_campaigns(jsonb) to service_role;

create function public.crm_mail_automation(request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text:=request->>'action';
  outcome text:=request->>'result';
  id_pattern constant text:='^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$';
  ok constant jsonb:='{"ok":true}';
  denied constant jsonb:='{"ok":false}';
  who uuid;
  sid uuid;
  cid uuid;
  ticket uuid;
  marker_id uuid;
  rights jsonb;
  login text;
  owner_view boolean;
  connected boolean;
  fresh boolean;
  warn boolean;
  actual boolean;
  snapshot jsonb;
  recipient jsonb;
  output jsonb:='[]';
  candidate record;
  box rutherford_crm.mailboxes%rowtype;
  entry rutherford_crm.campaigns%rowtype;
  member_row rutherford_crm.campaign_members%rowtype;
  approval rutherford_crm.mail_approvals%rowtype;
  prior jsonb;
  next_step integer;
  bucket date;
begin
  if jsonb_typeof(request) is distinct from 'object' or request->>'brand' is distinct from 'R'
    or op is null or op not in ('list','approve','disable','claim','begin','finish') then return null; end if;
  if op in ('list','approve','disable') then
    if coalesce(request->>'actor','') !~ id_pattern or coalesce(request->>'session','') !~ id_pattern then return null; end if;
    who:=(request->>'actor')::uuid;
    sid:=(request->>'session')::uuid;
    perform pg_advisory_xact_lock(hashtextextended(who::text,0));
    rights:=rutherford_crm.team_rights(who,sid);
    owner_view:=rights->>'revision'='0';
    select lower(u.email) into login from auth.users u where u.id=who;
    if not coalesce(rights->'R'->'permissions' ?& array['sales','contacts'],false) then return null; end if;
    if not coalesce(rutherford_crm.mail_operator(who,login,owner_view),false) then
      if op='list' and request-array['action','brand','actor','session']='{}' then
        return '{"connected":false,"campaigns":[]}';
      end if;
      return null;
    end if;
    select * into box from rutherford_crm.mailboxes where actor=who and company='R' for update;
    connected:=found and box.email=login and box.as_owner=owner_view and box.can_send and box.ciphertext is not null;
    if op='list' then
      if request-array['action','brand','actor','session']<>'{}' then return null; end if;
      for entry in select c.* from rutherford_crm.campaigns c
        where c.company='R' and (
          exists(select from rutherford_crm.mail_approvals a where a.campaign=c.id and a.actor=who)
          or (connected and c.state='active' and c.steps->0->>'channel'='email'
            and (case when owner_view then not (c.steps->0 ? 'assignee') else c.steps->0->'assignee'=to_jsonb(who) end)
            and not exists(select from rutherford_crm.mail_approvals a where a.campaign=c.id)))
        order by c.updated desc,c.id
      loop
        select * into approval from rutherford_crm.mail_approvals where campaign=entry.id and actor=who;
        snapshot:=rutherford_crm.mail_batch(entry.id,who);
        if approval.campaign is null and not coalesce((snapshot->>'pristine')::boolean,false) then continue; end if;
        if approval.campaign is not null and snapshot->>'fingerprint' is distinct from approval.fingerprint then snapshot:=null; end if;
        warn:=approval.campaign is not null and (not approval.enabled or snapshot is null
          or approval.stage='incident' or (approval.stage='sending' and approval.attempted_at<now()-interval '5 minutes'));
        output:=output||jsonb_build_array(jsonb_build_object('campaign',entry.id,'version',entry.revision,
          'name',rutherford_crm.team_label(entry.name),'enabled',approval.campaign is not null and not warn,
          'warning',warn,'incidentPerson',case when warn and approval.stage in ('sending','incident') then approval.person end,
          'steps',coalesce(snapshot->'steps','[]'),'recipients',coalesce(snapshot->'recipients','[]'),
          'fingerprint',coalesce(approval.fingerprint,snapshot->>'fingerprint')));
      end loop;
      return jsonb_build_object('connected',connected,'campaigns',output);
    end if;
    if request-array['action','brand','actor','session','campaign','version','fingerprint']<>'{}'
      or coalesce(request->>'campaign','') !~ id_pattern or jsonb_typeof(request->'version') is distinct from 'number'
      or coalesce(request->>'fingerprint','') !~ '^[0-9a-f]{64}$' then return null; end if;
    cid:=(request->>'campaign')::uuid;
    perform from rutherford_crm.jobs where source='contacts' for share;
    select * into entry from rutherford_crm.campaigns where id=cid and company='R' for update;
    if not found or entry.revision::text<>request->>'version'
      or rutherford_crm.team_rights(who,sid) is distinct from rights then return denied; end if;
    select * into approval from rutherford_crm.mail_approvals where campaign=cid for update;
    if op='approve' then
      if found or not connected then return denied; end if;
      snapshot:=rutherford_crm.mail_batch(cid,who);
      if snapshot->>'fingerprint' is distinct from request->>'fingerprint'
        or snapshot->'pristine' is distinct from 'true'::jsonb then return denied; end if;
      -- Don't enroll the same endpoint in simultaneous automatic sequences.
      perform pg_advisory_xact_lock(hashtextextended('R:mail:audience',0));
      if exists(select from rutherford_crm.mail_approvals a
        join rutherford_crm.campaign_members m on m.campaign=a.campaign and m.status='pending'
        join rutherford_crm.contacts t on t.company='R' and t.person=m.person
        join jsonb_array_elements(snapshot->'recipients') x on lower(x->>'email')=lower(t.data->>'email'))
        then return denied; end if;
      insert into rutherford_crm.mail_approvals(campaign,actor,fingerprint) values(cid,who,request->>'fingerprint');
    else
      if not found or approval.actor<>who or approval.fingerprint<>request->>'fingerprint' then return denied; end if;
      if approval.stage='sending' and approval.attempted_at>=now()-interval '5 minutes' then
        -- An external request already started. Do not lose its outcome.
        update rutherford_crm.mail_approvals set enabled=false where campaign=cid;
      else
        if approval.stage in ('incident','sending') and exists(
          select from rutherford_crm.campaign_members m where m.campaign=cid and m.person=approval.person
            and m.status not in ('replied','stopped')) then return denied; end if;
        update rutherford_crm.mailboxes set lease=null where actor=who and company='R' and lease=approval.marker;
        delete from rutherford_crm.mail_approvals where campaign=cid;
      end if;
    end if;
    update rutherford_crm.campaigns set revision=revision+1,updated=now() where id=cid;
    insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
      values(who,'crm.automation.'||op,'crm_campaign',cid::text,
        jsonb_build_object('brand','R','version',entry.revision,'fingerprint',request->>'fingerprint'));
    return ok;
  end if;

  if op='claim' then
    if request<>'{"action":"claim","brand":"R"}'::jsonb then return null; end if;
    perform from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes' for share;
    if not found then return null; end if;
    for candidate in
      select a.actor,a.campaign,m.person from rutherford_crm.mail_approvals a
      join rutherford_crm.campaign_members m on m.campaign=a.campaign and m.company='R'
      where a.enabled and (a.stage='idle' or (a.stage='checking' and a.attempted_at<now()-interval '5 minutes'))
        and m.status='pending' and m.due<=now()
      order by a.attempted_at nulls first,m.due,m.campaign,m.person
    loop
      cid:=candidate.campaign;
      who:=candidate.actor;
      if not pg_try_advisory_xact_lock(hashtextextended(who::text,0)) then continue; end if;
      select * into box from rutherford_crm.mailboxes m where m.actor=who and m.company='R'
        and (m.lease is null or m.attempted_at<now()-interval '5 minutes') for update skip locked;
      if not found then continue; end if;
      bucket:=(clock_timestamp() at time zone 'UTC')::date;
      if (select count(*) from rutherford_crm.mail_sends where account=box.account and utc_day=bucket)>=30 then continue; end if;
      select * into entry from rutherford_crm.campaigns c where c.id=cid and c.company='R' for update skip locked;
      if not found then continue; end if;
      select * into member_row from rutherford_crm.campaign_members m
        where m.campaign=cid and m.person=candidate.person and m.status='pending' and m.due<=now() for update skip locked;
      if not found then continue; end if;
      select * into approval from rutherford_crm.mail_approvals a where a.campaign=cid and a.actor=who and a.enabled
        and (a.stage='idle' or (a.stage='checking' and a.attempted_at<now()-interval '5 minutes')) for update;
      if not found then continue; end if;
      snapshot:=rutherford_crm.mail_batch(cid,who);
      if snapshot->>'fingerprint' is distinct from approval.fingerprint then
        update rutherford_crm.mail_approvals set enabled=false where campaign=cid;
        continue;
      end if;
      select x into recipient from jsonb_array_elements(snapshot->'recipients') x where x->>'person'=member_row.person::text;
      if not found or exists(select from rutherford_crm.mail_sends s where s.campaign=cid
        and s.person=member_row.person and s.step=member_row.step) then continue; end if;
      select coalesce(jsonb_agg(jsonb_build_object('at',to_char(h.at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'subject',entry.steps->h.step->>'subject') order by h.step),'[]')
        into prior from jsonb_to_recordset(member_row.history) h(action text,step int,at timestamptz,actor uuid,source text)
        where h.action='done' and h.actor=who and h.source='microsoft365_auto' and h.step<member_row.step;
      if jsonb_array_length(prior)<>member_row.step then continue; end if;
      ticket:=gen_random_uuid();
      marker_id:=gen_random_uuid();
      update rutherford_crm.mailboxes set lease=marker_id,attempted_at=now(),claimed='[]' where actor=who and company='R';
      update rutherford_crm.mail_approvals set marker=marker_id,lease=ticket,stage='checking',attempted_at=now(),
        person=member_row.person,step=member_row.step where campaign=cid;
      return jsonb_build_object('lease',ticket,'user',who,'account',box.account,'email',box.email,
        'token',box.ciphertext,'consentedAt',to_char(box.consented_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'recipient',recipient->>'email','vars',recipient->'vars','prior',prior,
        'subject',entry.steps->member_row.step->>'subject','body',entry.steps->member_row.step->>'body');
    end loop;
    return null;
  end if;

  if coalesce(request->>'lease','') !~ id_pattern then return null; end if;
  ticket:=(request->>'lease')::uuid;
  select a.actor,a.campaign into who,cid from rutherford_crm.mail_approvals a where a.lease=ticket;
  if not found then return denied; end if;
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  select * into box from rutherford_crm.mailboxes where actor=who and company='R' for update;
  perform from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes' for share;
  fresh:=found;
  select * into entry from rutherford_crm.campaigns where id=cid and company='R' for update;
  select * into approval from rutherford_crm.mail_approvals where campaign=cid and lease=ticket for update;
  if not found then return denied; end if;
  select * into member_row from rutherford_crm.campaign_members m where m.campaign=cid and m.person=approval.person for update;
  actual:=found and member_row.status='pending' and member_row.step=approval.step and member_row.due<=now();

  if op='begin' then
    if request-array['action','brand','lease','token']<>'{}' or jsonb_typeof(request->'token') is distinct from 'string'
      or not rutherford_crm.mail_envelope(request->>'token') then return null; end if;
    if not fresh or not actual or not approval.enabled or approval.stage<>'checking'
      or box.lease is distinct from approval.marker or approval.attempted_at<clock_timestamp()-interval '5 minutes'
      then return denied; end if;
    if rutherford_crm.mail_batch(cid,who)->>'fingerprint' is distinct from approval.fingerprint then
      -- A discovered change cancels consent, including if the previous
      -- contact data is later restored by another synchronization.
      update rutherford_crm.mail_approvals set enabled=false where campaign=cid;
      return denied;
    end if;
    bucket:=(clock_timestamp() at time zone 'UTC')::date;
    if (select count(*) from rutherford_crm.mail_sends where account=box.account and utc_day=bucket)>=30 then return denied; end if;
    insert into rutherford_crm.mail_sends(campaign,person,step,account,utc_day)
      values(cid,approval.person,approval.step,box.account,bucket) on conflict do nothing;
    if not found then return denied; end if;
    update rutherford_crm.mailboxes set ciphertext=request->>'token',attempted_at=now() where actor=who and company='R';
    update rutherford_crm.mail_approvals set stage='sending',attempted_at=now() where campaign=cid;
    return ok;
  end if;

  if request-array['action','brand','lease','result']<>'{}' or outcome is null
    or outcome not in ('retry','replied','unknown','accepted','blocked') then return null; end if;
  if (approval.stage='sending')<>(outcome in ('unknown','accepted')) then return denied; end if;
  if approval.stage='sending' then
    update rutherford_crm.mail_sends set outcome=request->>'result'
      where campaign=cid and person=approval.person and step=approval.step and mail_sends.outcome='sending';
    if not found then return denied; end if;
  elsif outcome='replied' and (not actual or not fresh or not approval.enabled
      or box.lease is distinct from approval.marker or approval.attempted_at<clock_timestamp()-interval '5 minutes'
      or rutherford_crm.mail_batch(cid,who)->>'fingerprint' is distinct from approval.fingerprint) then
    return denied;
  end if;
  -- Settle a started call even if permissions were subsequently withdrawn.
  -- Never reopen a member stopped while the external request was in flight.
  if actual and outcome in ('accepted','replied') then
    next_step:=member_row.step+case when outcome='accepted' then 1 else 0 end;
    update rutherford_crm.campaign_members m set
      status=case when outcome='replied' then 'replied' when next_step>=jsonb_array_length(entry.steps)
        then 'completed' else 'pending' end,
      history=m.history||jsonb_build_array(jsonb_build_object('action',case when outcome='replied' then 'replied' else 'done' end,
        'step',m.step,'actor',who,'source','microsoft365_auto','at',now())),
      step=next_step,approved=null,
      due=case when outcome='accepted' and next_step<jsonb_array_length(entry.steps) then
        now()+interval '24 hours'*(entry.steps->next_step->>'delay')::integer else m.due end
      where m.campaign=cid and m.person=approval.person;
    update rutherford_crm.campaigns set revision=revision+1,updated=now() where id=cid;
  end if;
  update rutherford_crm.mailboxes set lease=null where actor=who and company='R' and lease=approval.marker;
  if outcome in ('unknown','blocked') then
    update rutherford_crm.mail_approvals set enabled=false,stage='incident',lease=null,marker=null where campaign=cid;
  elsif not approval.enabled or not exists(select from rutherford_crm.campaign_members m where m.campaign=cid and m.status='pending') then
    delete from rutherford_crm.mail_approvals where campaign=cid;
  else
    update rutherford_crm.mail_approvals set stage='idle',lease=null,marker=null,person=null,step=null where campaign=cid;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(who,'crm.automation.'||outcome,'crm_campaign',cid::text,jsonb_build_object('brand','R','step',approval.step));
  return ok;
end $$;
revoke all on function public.crm_mail_automation(jsonb) from public,anon,authenticated;
grant execute on function public.crm_mail_automation(jsonb) to service_role;
notify pgrst,'reload schema';
commit;

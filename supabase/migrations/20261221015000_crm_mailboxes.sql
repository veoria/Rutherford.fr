-- Delegated Microsoft 365 consent is personal, per company, and independent
-- from the website sender. No Outlook messages or headers are stored here.
begin;

create function rutherford_crm.mail_envelope(value text) returns boolean
language sql immutable strict set search_path = '' as $$
  select length(value) between 45 and 32000 and
    value ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$'
$$;
revoke all on function rutherford_crm.mail_envelope(text) from public,anon,authenticated,service_role;

create table rutherford_crm.mailboxes (
  actor uuid not null references auth.users(id) on delete cascade,
  company text not null check(company in ('R','V')),
  as_owner boolean not null,
  email text not null check(email=lower(email)),
  account uuid not null,
  -- Authenticated encryption in the server, key kept outside Postgres.
  -- NULL retains the consent date but disables polling until reconnection.
  ciphertext text check (rutherford_crm.mail_envelope(ciphertext)),
  consented_at timestamptz not null default now(),
  checked_at timestamptz,
  attempted_at timestamptz,
  lease uuid,
  claimed jsonb not null default '[]',
  cursor_key text not null default '',
  primary key(actor,company),
  unique(account,company)
);
alter table rutherford_crm.mailboxes enable row level security;
revoke all on rutherford_crm.mailboxes from public,anon,authenticated,service_role;

-- A removed grant cannot revive a previous connection if later regranted.
-- A change unrelated to the mailbox, e.g. ChatGPT logout, is not a revocation.
create function rutherford_crm.revoke_mailbox() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' or tg_table_name='access' then
    delete from rutherford_crm.mailboxes where actor=old.actor;
  else
    delete from rutherford_crm.mailboxes m where m.actor=old.actor and
      (new.actor<>old.actor or new.email<>m.email or
       not ((case m.company when 'R' then new.rights_r else new.rights_v end)->'permissions' ? 'sales') or
       ((case m.company when 'R' then new.rights_r else new.rights_v end)->'permissions' ? 'contacts') is distinct from
       ((case m.company when 'R' then old.rights_r else old.rights_v end)->'permissions' ? 'contacts'));
  end if;
  return null;
end $$;
revoke all on function rutherford_crm.revoke_mailbox() from public,anon,authenticated,service_role;
create trigger revoke_mailbox after update or delete on rutherford_crm.team_permissions
  for each row execute function rutherford_crm.revoke_mailbox();
create trigger revoke_mailbox after update of actor,email,company or delete on rutherford_crm.access
  for each row execute function rutherford_crm.revoke_mailbox();

-- Both issuance and each background read/commit must still match a verified
-- internal account, the exact grant and current MFA enrollment. Background
-- checks use the delegated grant, not an expired browser session.
create function rutherford_crm.mail_authorized(who uuid,b text,login text,as_owner boolean)
returns boolean language sql stable set search_path = '' as $$
  select (select count(*)=2 and count(distinct actor)=1 from rutherford_crm.access)
    and case when as_owner then exists(
      select from auth.users u join public.profiles p on p.id=u.id
      where u.id=who and lower(u.email)=login and u.email_confirmed_at is not null
        and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
        and p.is_admin and p.account_type='team'
        and exists(select from auth.mfa_factors f where f.user_id=who and f.status='verified')
        and split_part(login,'@',2) in ('rutherford.fr','veoria.fr')
        and (select count(*) from rutherford_crm.access g where g.actor=who and g.email=login)=2
    ) else exists(
      select from rutherford_crm.team_directory m where m.id=who and m.email=login
        and m.eligible and m.mfa and m.assigned
        and (case b when 'R' then m.rights_r when 'V' then m.rights_v end)
          ->'permissions' ?& array['sales','contacts']
    ) end
$$;
revoke all on function rutherford_crm.mail_authorized(uuid,text,text,boolean) from public,anon,authenticated,service_role;

create function public.team_crm_mailbox(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text:=request->>'brand';
  op text:=request->>'action';
  rights jsonb;
  login text;
  owner_view boolean;
  profile_only boolean;
  mailbox_id uuid;
  box rutherford_crm.mailboxes%rowtype;
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or b is null or b not in ('R','V') or op is null or op not in ('connect','disconnect','status')
    or (op<>'connect' and request - array['action','brand'] <> '{}')
    or (op='connect' and request - array['action','brand','account','email','token'] <> '{}')
    then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor_id::text,0));
  rights:=rutherford_crm.team_rights(actor_id,session_id);
  if not coalesce(rights->b->'permissions' ? 'sales',false) then return null; end if;
  profile_only:=not (rights->b->'permissions' ? 'contacts');
  owner_view:=rights->>'revision'='0';
  select lower(u.email) into login from auth.users u where u.id=actor_id;
  -- A member with only Sales can link an identity, never a mailbox token.
  -- Both the profile and a mail connection require the latest AAL2 grant.
  if profile_only then
    if owner_view or not exists(select from rutherford_crm.team_directory m where m.id=actor_id and
        m.eligible and m.mfa and m.assigned and m.email=login) then return null; end if;
  elsif not rutherford_crm.mail_authorized(actor_id,b,login,owner_view) then return null; end if;

  if op='connect' then
    if jsonb_typeof(request->'email') is distinct from 'string' or lower(request->>'email') is distinct from login
      or jsonb_typeof(request->'account') is distinct from 'string'
      or request->>'account' !~ '^[A-Fa-f0-9]{8}(-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}$'
      or (profile_only and request ? 'token')
      or (not profile_only and (jsonb_typeof(request->'token') is distinct from 'string'
          or not rutherford_crm.mail_envelope(request->>'token'))) then return null; end if;
    mailbox_id:=(request->>'account')::uuid;
    perform pg_advisory_xact_lock(hashtextextended(mailbox_id::text,1));
    if exists(select from rutherford_crm.mailboxes m where m.account=mailbox_id and m.actor<>actor_id)
      then return null; end if;
    -- Reauthorizing the same identity preserves pending work. A different
    -- Graph account requires an explicit disconnect and a new consent date.
    insert into rutherford_crm.mailboxes as m(actor,company,as_owner,email,account,ciphertext)
      values(actor_id,b,owner_view,login,mailbox_id,request->>'token')
      on conflict (actor,company) do update set ciphertext=excluded.ciphertext,
        lease=null,claimed='[]',attempted_at=null
      where m.account=excluded.account and m.email=excluded.email and m.as_owner=excluded.as_owner;
    if not found then return null; end if;
  elsif op='disconnect' then
    delete from rutherford_crm.mailboxes m where m.actor=actor_id and m.company=b;
  end if;
  if op<>'status' then
    insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
      values(actor_id,'crm.mailbox.'||op,'crm_mailbox',actor_id::text,jsonb_build_object('brand',b));
  end if;
  select * into box from rutherford_crm.mailboxes m
    where m.actor=actor_id and m.company=b and m.email=login and m.as_owner=owner_view;
  if profile_only then
    return jsonb_build_object('email',login,'connected',box.actor is not null,
      'profileOnly',true,'checkedAt',null,'needsReconnect',false);
  end if;
  return jsonb_build_object('email',login,'connected',box.ciphertext is not null,
    'checkedAt',to_char(box.checked_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'needsReconnect',box.actor is not null and box.ciphertext is null);
end $$;
revoke all on function public.team_crm_mailbox(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.team_crm_mailbox(uuid,uuid,jsonb) to service_role;

-- Only confirmed outbound e-mail steps. The original owner-only editor writes
-- no actor. The team action endpoint records an actor even for the owner.
create view rutherford_crm.confirmed_mail with (security_invoker=true) as
  select m.company,m.campaign,m.person,m.destination,m.status,c.state,c.filters,
    h.step,h.at,h.actor,s.stage->>'assignee' as assignee,s.stage->>'subject' as subject,
    lower(rutherford_crm.acquisition_endpoint(t.data,'email')) as recipient
  from rutherford_crm.campaign_members m join rutherford_crm.campaigns c
    on c.id=m.campaign and c.company=m.company
  join rutherford_crm.contacts t on t.company=m.company and t.person=m.person
  cross join lateral jsonb_to_recordset(m.history) h(action text,step int,at timestamptz,actor uuid)
  cross join lateral (select c.steps->h.step as stage) s
  where h.action='done' and h.step>=0 and h.step<m.step and s.stage->>'channel'='email'
    and m.destination=rutherford_crm.destination(t.data);
revoke all on rutherford_crm.confirmed_mail from public,anon,authenticated,service_role;

-- A confirmation corresponds to a Sent Items window of -2h .. +2min.
-- If another sequence of this operator could match the same outbound mail,
-- leave both for manual review, even across brands and paused campaigns.
create function rutherford_crm.mail_work(who uuid,b text,owner_view boolean,since_at timestamptz)
returns table(campaign uuid,person bigint,step integer,at timestamptz,recipient text,subject text,vars jsonb)
language sql stable set search_path = '' as $$
  with sent as materialized (
    select * from rutherford_crm.confirmed_mail h where
      (case when owner_view then h.assignee is null and (h.actor is null or h.actor=who)
        else h.assignee=who::text and h.actor=who end)
  ), verified as materialized (
    select s.* from sent s where s.company=b and s.state in ('active','paused') and s.status='pending'
      and s.at>=since_at and s.at<=now()-interval '2 minutes' and s.recipient is not null
      and not exists(
        select from sent other where other.recipient=s.recipient
          and (other.campaign,other.person)<>(s.campaign,s.person)
          and other.at between s.at-interval '122 minutes' and s.at+interval '122 minutes')
  ), audience as materialized (
    select c.campaign,p.pid,p.details from (select distinct campaign,filters from verified) c
      cross join lateral rutherford_crm.candidates(b,c.filters) p where p.usable
  )
  select v.campaign,v.person,v.step,v.at,v.recipient,v.subject,
    jsonb_build_object('name',rutherford_crm.team_label(a.details->>'name'),
      'orgName',rutherford_crm.team_label(a.details->>'orgName'),
      'firstName',rutherford_crm.team_label(a.details->>'firstName'),
      'country',rutherford_crm.team_label(a.details->>'country'),
      'reseller',rutherford_crm.team_label(a.details->>'reseller'),
      'distributor',rutherford_crm.team_label(a.details->>'distributor'))
    from verified v join audience a on a.campaign=v.campaign and a.pid=v.person
$$;
revoke all on function rutherford_crm.mail_work(uuid,text,boolean,timestamptz) from public,anon,authenticated,service_role;

-- Only the trusted worker receives encrypted refresh credentials, for a
-- bounded, leased set of confirmed steps. No browser route exposes this RPC.
create function public.crm_mail_sync(request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text:=request->>'action';
  outcome text:=request->>'result';
  b text:=request->>'brand';
  who uuid;
  box rutherford_crm.mailboxes%rowtype;
  batch jsonb:='[]';
  items jsonb;
  claims jsonb;
  next_key text;
  fresh boolean;
  stopped integer:=0;
  n integer;
  current_campaign uuid;
  uuid_pattern constant text:='^[A-Fa-f0-9]{8}(-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}$';
begin
  if jsonb_typeof(request) is distinct from 'object' then return null; end if;
  if request='{"action":"collect"}'::jsonb then
    perform from rutherford_crm.jobs where source='contacts' and succeeded_at>now()-interval '75 minutes' for share;
    if not found then return batch; end if;
    for box in select m.* from rutherford_crm.mailboxes m
      where m.ciphertext is not null and (m.lease is null or m.attempted_at<now()-interval '5 minutes')
      order by m.attempted_at nulls first,m.actor,m.company for update skip locked
    loop
      if not pg_try_advisory_xact_lock(hashtextextended(box.actor::text,0))
        or not rutherford_crm.mail_authorized(box.actor,box.company,box.email,box.as_owner) then continue; end if;

      -- Round-robin cursor also advances on an abandoned lease, so a noisy
      -- mailbox or one recurring error cannot starve the rest of the tasks.
      with selection as (
        select w.*,concat(w.campaign,'/',w.person,'/',w.step) as key
        from rutherford_crm.mail_work(box.actor,box.company,box.as_owner,box.consented_at) w
      ), page as (
        select s.*,row_number() over(order by key<=box.cursor_key,key) as ord
        from selection s order by ord limit 20
      )
      select jsonb_agg(to_jsonb(p)-array['key','ord']||jsonb_build_object('at',
          to_char(p.at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by ord),
        jsonb_agg(jsonb_build_object('campaign',p.campaign,'person',p.person,'step',p.step)),
        (array_agg(key order by ord desc))[1]
        into items,claims,next_key from page p;
      if items is null then continue; end if;

      update rutherford_crm.mailboxes m set lease=gen_random_uuid(),attempted_at=now(),
        claimed=claims,cursor_key=next_key where m.actor=box.actor and m.company=box.company
        returning * into box;
      batch:=batch||jsonb_build_array(jsonb_build_object('user',box.actor,'brand',box.company,
        'email',box.email,'account',box.account,'token',box.ciphertext,'lease',box.lease,
        'consentedAt',to_char(box.consented_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'checkedAt',to_char(box.checked_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'items',items));
      exit when jsonb_array_length(batch)>=6;
    end loop;
    return batch;
  end if;

  if op is distinct from 'finish' or b is null or b not in ('R','V')
    or outcome is null or outcome not in ('ok','retry','reconnect')
    or request-array['action','user','brand','lease','result','token','replies']<>'{}'
    or coalesce(request->>'user','') !~ uuid_pattern or coalesce(request->>'lease','') !~ uuid_pattern
    or jsonb_typeof(request->'replies') is distinct from 'array'
    or (request ? 'token' and not coalesce(rutherford_crm.mail_envelope(request->>'token'),false))
    then return null; end if;
  if jsonb_array_length(request->'replies')>20 or exists(
    select from jsonb_array_elements(request->'replies') r where jsonb_typeof(r)<>'object'
      or not (r ?& array['campaign','person','step'])) then return null; end if;
  who:=(request->>'user')::uuid;
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  select * into box from rutherford_crm.mailboxes m where m.actor=who and m.company=b
    and m.lease=(request->>'lease')::uuid and m.attempted_at>=now()-interval '5 minutes' for update;
  if not found or not (request->'replies' <@ box.claimed)
    or not rutherford_crm.mail_authorized(who,b,box.email,box.as_owner) then return null; end if;

  if outcome<>'reconnect' and request->'replies'<>'[]'::jsonb then
    select succeeded_at>now()-interval '75 minutes' into fresh from rutherford_crm.jobs
      where source='contacts' for share;
    if fresh then
      -- Same locks as manual tasks. Stop *this* membership only, whatever
      -- the channel/assignee of the next step, including while paused.
      for current_campaign in
        select c.id from rutherford_crm.campaigns c where c.company=b and c.state in ('active','paused')
          and exists(select from jsonb_array_elements(request->'replies') r where r->>'campaign'=c.id::text)
          order by c.id for update
      loop
        update rutherford_crm.campaign_members m set status='replied',approved=null,
          history=m.history||jsonb_build_array(jsonb_build_object(
            'action','replied','step',m.step,'at',now(),'source','microsoft365'))
          where m.company=b and m.campaign=current_campaign and m.status='pending' and exists(
            select from rutherford_crm.mail_work(who,b,box.as_owner,box.consented_at) w
            where w.campaign=m.campaign and w.person=m.person
              and request->'replies' @> jsonb_build_array(jsonb_build_object(
                'campaign',w.campaign,'person',w.person,'step',w.step)));
        get diagnostics n = row_count;
        if n>0 then
          update rutherford_crm.campaigns set revision=revision+1,updated=now()
            where id=current_campaign and company=b;
          insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
            values(who,'crm.mailbox.replied','crm_campaign',current_campaign::text,
              jsonb_build_object('brand',b,'count',n));
          stopped:=stopped+n;
        end if;
      end loop;
    end if;
  end if;
  update rutherford_crm.mailboxes m set lease=null,claimed='[]',
    ciphertext=case when outcome='reconnect' then null else coalesce(request->>'token',m.ciphertext) end,
    checked_at=case when outcome='ok' and fresh is not false then now() else m.checked_at end
    where m.actor=who and m.company=b;
  return jsonb_build_object('stopped',stopped);
end $$;
revoke all on function public.crm_mail_sync(jsonb) from public,anon,authenticated;
grant execute on function public.crm_mail_sync(jsonb) to service_role;
notify pgrst,'reload schema';
commit;

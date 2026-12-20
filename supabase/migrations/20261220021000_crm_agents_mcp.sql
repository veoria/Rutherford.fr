-- Only the server can invoke the two RPCs. No MCP bearer token, PKCE verifier,
-- email, customer note or Supabase session token is persisted here.
-- Restrict the projection at source, including text searches. No contact
-- domains, private files, machine serials or raw order numbers in this view.
create view public.admin_mcp_activity with (security_invoker = true) as
  select key, ref, company, country, machine, validated, won, ticket, eligibility,
    source, snapshot, version, org_id, excluded, null::text as gid, null::text as domain,
    case when press is not null then press - 'serial' end as press,
    case when nullif(po,'') is not null then dense_rank() over (order by upper(btrim(po)))::text end as po
  from public.reseller_activity where not excluded;
revoke all on public.admin_mcp_activity from public, anon, authenticated;
grant select on public.admin_mcp_activity to service_role;

create schema rutherford_mcp;
revoke all on schema rutherford_mcp from public, anon, authenticated, service_role;

create table rutherford_mcp.links (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null references auth.users(id) on delete cascade,
  sid uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '8 hours',
  revoked boolean not null default false,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
create index on rutherford_mcp.links (actor);
create index on rutherford_mcp.links (expires_at);

-- Fixed issuer, resource, client, callback and scope. No generic token exchange.
create table rutherford_mcp.credentials (
  digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
  link uuid not null references rutherford_mcp.links on delete cascade,
  kind text not null check (kind in ('code','access','refresh')),
  challenge text,
  expires_at timestamptz not null,
  consumed boolean not null default false,
  check ((kind = 'code') = (challenge is not null))
);
create index on rutherford_mcp.credentials (link);
alter table rutherford_mcp.links enable row level security;
alter table rutherford_mcp.credentials enable row level security;
revoke all on all tables in schema rutherford_mcp from public, anon, authenticated, service_role;

-- Pin the connection to the sole named CRM administrator. admin_crm_scope
-- rechecks the verified address, both explicit grants and admin_session_role
-- (active first-party AAL2 session) on each call. Adding a second CRM user,
-- even for just one company, disables this private integration.
create function rutherford_mcp.live(actor uuid, sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.admin_crm_scope(actor,sid)=array['R','V']::text[]
    and (select count(distinct g.actor) from rutherford_crm.access g)=1,false)
$$;
revoke all on function rutherford_mcp.live(uuid,uuid) from public, anon, authenticated, service_role;

-- Lock the link first for token exchanges, revocation and tool checks.
create function public.admin_mcp_access(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l rutherford_mcp.links%rowtype;
  c rutherford_mcp.credentials%rowtype;
  who uuid;
  ttl integer;
  event text;
begin
  if op in ('issue','disconnect','status') then
    who := (args->>'actor')::uuid;
    if not rutherford_mcp.live(who,(args->>'sid')::uuid) then return null; end if;
    if op='status' then
      return jsonb_build_object('connections',(select count(*) from rutherford_mcp.links x
        where x.actor=who and not x.revoked and x.expires_at>now() and rutherford_mcp.live(x.actor,x.sid)
        and exists(select from rutherford_mcp.credentials t where t.link=x.id and t.kind='refresh' and not t.consumed)));
    end if;
    if op='disconnect' then
      update rutherford_mcp.links set revoked=true where actor=who;
    else
      delete from rutherford_mcp.links where expires_at<=now() or revoked;
      if (select count(*) from rutherford_mcp.links where actor=who and created_at>now()-interval '1 minute')>=5
        then return null; end if;
      insert into rutherford_mcp.links(actor,sid) values(who,(args->>'sid')::uuid) returning * into l;
      insert into rutherford_mcp.credentials(digest,link,kind,challenge,expires_at)
        values(args->>'digest',l.id,'code',args->>'challenge',now()+interval '90 seconds');
    end if;
    event := op;
  else
    select * into l from rutherford_mcp.links where id=(
      select link from rutherford_mcp.credentials where digest=args->>'digest'
    ) for update;
    if not found or l.revoked or l.expires_at<=now() then return null; end if;
    select * into c from rutherford_mcp.credentials where digest=args->>'digest' and link=l.id;
    if not found then return null; end if;
    who:=l.actor;
    if op='revoke' and c.kind<>'code' then
      update rutherford_mcp.links set revoked=true where id=l.id;
      event:='revoke';
    elsif not rutherford_mcp.live(who,l.sid) then
      update rutherford_mcp.links set revoked=true where id=l.id;
      return null;
    elsif op in ('code','refresh') then
      if c.kind<>op or c.expires_at<=now() or
         (op='code' and c.challenge is distinct from (args->>'challenge')) then return null; end if;
      if c.consumed then
        update rutherford_mcp.links set revoked=true where id=l.id;
        insert into public.admin_audit_log(actor_id,action) values(who,'mcp.replay_blocked');
        return null;
      end if;
      update rutherford_mcp.credentials set consumed=true where digest=c.digest;
      delete from rutherford_mcp.credentials where link=l.id and kind='access';
      ttl:=least(900,floor(extract(epoch from (l.expires_at-now())))::integer);
      if ttl<1 then return null; end if;
      insert into rutherford_mcp.credentials(digest,link,kind,expires_at) values
        (args->>'access',l.id,'access',now()+make_interval(secs=>ttl)),
        (args->>'refresh',l.id,'refresh',l.expires_at);
      event:=op;
    elsif op='authenticate' and c.kind='access' and not c.consumed and c.expires_at>now() then
      if l.window_start <= now()-interval '1 minute' then
        update rutherford_mcp.links set window_start=now(),hits=1 where id=l.id;
      elsif l.hits>=60 then return jsonb_build_object('limited',true);
      else update rutherford_mcp.links set hits=hits+1 where id=l.id; end if;
      event:='request';
    else return null;
    end if;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id)
    values(who,'mcp.'||event,'mcp',l.id::text);
  -- The session id is only for the server-side authenticated grant.
  return jsonb_build_object('actor',who,'link',l.id,'ttl',ttl,
    'sid',case when event='request' then l.sid end);
end $$;

-- Check authorization again after the read and before returning a result.
-- No tool can write to the reseller, campaign, contact or deal tables.
create function public.admin_mcp_tool(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l rutherford_mcp.links%rowtype;
  company text;
begin
  if op in ('sales_manager','partner_network','campaign_drafts') then
    company:=args->>'brand';
    if company is null or company not in ('R','V') then return null; end if;
  elsif op is null or op not in ('list_resellers','reseller_report','search_activity') then
    return null;
  end if;
  select * into l from rutherford_mcp.links where id=(args->>'link')::uuid for update;
  if not found or l.revoked or l.expires_at<=now()
    or l.actor is distinct from (args->>'actor')::uuid
    or l.sid is distinct from (args->>'sid')::uuid
    or not rutherford_mcp.live(l.actor,l.sid)
    or not exists(select from rutherford_mcp.credentials
      where link=l.id and digest=args->>'digest' and kind='access' and not consumed and expires_at>now())
    then return null; end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(l.actor,'mcp.'||op,'mcp',l.id::text,
      jsonb_strip_nulls(jsonb_build_object('brand',company)));
  return jsonb_build_object('ok',true);
end $$;

revoke all on function public.admin_mcp_access(text,jsonb), public.admin_mcp_tool(text,jsonb)
  from public, anon, authenticated;
grant execute on function public.admin_mcp_access(text,jsonb), public.admin_mcp_tool(text,jsonb) to service_role;
notify pgrst, 'reload schema';

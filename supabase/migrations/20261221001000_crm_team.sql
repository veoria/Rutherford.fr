-- Staff grants do not confer an admin profile, a CRM administrator grant
-- or access to the private administrator MCP. Initially there are no grants.
begin;

create function rutherford_crm.valid_team_grant(g jsonb, brand text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  rights jsonb := g->'permissions';
begin
  if jsonb_typeof(g) is distinct from 'object' or brand is null or brand not in ('R','V')
    or jsonb_typeof(rights) is distinct from 'array'
    or jsonb_typeof(g->'chatgpt') is distinct from 'boolean' then return false; end if;
  return g - array['permissions','chatgpt'] = '{}'::jsonb
    and jsonb_array_length(rights) <= 6
    and not exists (select from jsonb_array_elements(rights) p
      where jsonb_typeof(p) <> 'string')
    and rights <@ '["sales","contacts","technical","orders","marketing","drafts"]'::jsonb
    and (select count(distinct p) from jsonb_array_elements_text(rights) p) = jsonb_array_length(rights)
    and (brand='R' or not rights ? 'technical')
    and (not rights ? 'drafts' or rights ? 'marketing')
    and (rights <> '[]'::jsonb or g->'chatgpt'='false'::jsonb);
end $$;
revoke all on function rutherford_crm.valid_team_grant(jsonb,text) from public,anon,authenticated,service_role;

create table rutherford_crm.team_permissions (
  actor uuid primary key references auth.users(id) on delete cascade,
  email text not null check (email=lower(email) and email ~ '^[^@[:space:]]+@(rutherford\.fr|veoria\.fr|studiodelaroche\.fr)$'),
  revision integer not null check (revision>0),
  rights_r jsonb not null check (rutherford_crm.valid_team_grant(rights_r,'R')),
  rights_v jsonb not null check (rutherford_crm.valid_team_grant(rights_v,'V')),
  changed_at timestamptz not null default now()
);
create table rutherford_mcp.team_links (
  like rutherford_mcp.links including all,
  revision integer not null default 0 check (revision>=0),
  foreign key(actor) references auth.users(id) on delete cascade
);
alter table rutherford_crm.team_permissions enable row level security;
alter table rutherford_mcp.team_links enable row level security;
revoke all on rutherford_crm.team_permissions,rutherford_mcp.team_links from public,anon,authenticated,service_role;

-- New addresses are never silently substituted on existing grants. Retain the
-- previous internal address on a disabled grant so the owner can still revoke it.
create view rutherford_crm.team_directory with (security_invoker=true) as
  with accounts as (
    select u.id,lower(u.email) as current_email,u.email_confirmed_at is not null as confirmed,
      u.deleted_at is null and (u.banned_until is null or u.banned_until<now()) as active,
      coalesce(p.account_type='team' and p.is_admin is false and
        lower(u.email) ~ '^[^@[:space:]]+@(rutherford\.fr|veoria\.fr|studiodelaroche\.fr)$',false) as internal,
      g.email as pinned,g.revision,g.rights_r,g.rights_v,
      coalesce(g.rights_r->'permissions'<>'[]'::jsonb or g.rights_v->'permissions'<>'[]'::jsonb,false) as assigned
    from auth.users u
    left join public.profiles p on p.id=u.id
    left join rutherford_crm.team_permissions g on g.actor=u.id
    where not exists (select from rutherford_crm.access a where a.actor=u.id)
  )
  select id,case when assigned then pinned else current_email end as email,
    confirmed, exists(select from auth.mfa_factors f where f.user_id=accounts.id and f.status='verified') as mfa,
    internal and active and confirmed and (not assigned or pinned=current_email) as eligible,
    coalesce(revision,0) as revision,assigned,
    coalesce(rights_r,'{"permissions":[],"chatgpt":false}'::jsonb) as rights_r,
    coalesce(rights_v,'{"permissions":[],"chatgpt":false}'::jsonb) as rights_v
  from accounts where internal or assigned;
revoke all on rutherford_crm.team_directory from public,anon,authenticated,service_role;

-- Session identity is independently checked even for a request with an
-- unexpired OAuth token. The owner's team connection only receives read rights.
create function rutherford_crm.team_rights(who uuid, sid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when rutherford_mcp.live(who,sid) then
    '{"revision":0,
      "R":{"permissions":["sales","contacts","technical","orders","marketing"],"chatgpt":true},
      "V":{"permissions":["sales","contacts","orders","marketing"],"chatgpt":true}}'::jsonb
  when public.admin_session_role(who,sid)='read'
    and (select count(*)=2 and count(distinct actor)=1 from rutherford_crm.access) then
    (select jsonb_build_object('revision',m.revision,'R',m.rights_r,'V',m.rights_v)
     from rutherford_crm.team_directory m where m.id=who and m.assigned and m.eligible)
  end
$$;
revoke all on function rutherford_crm.team_rights(uuid,uuid) from public,anon,authenticated,service_role;

-- team_credentials is created in the companion team OAuth migration.
create function public.admin_crm_team(actor_id uuid, session_id uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text := request->>'action';
  conflict constant jsonb := '{"conflict":true}';
  none constant jsonb := '{"permissions":[],"chatgpt":false}';
  who uuid;
  member rutherford_crm.team_directory%rowtype;
  rights_r jsonb;
  rights_v jsonb;
  payload jsonb;
begin
  if not rutherford_mcp.live(actor_id,session_id) then return null; end if;
  if op='list' and request='{"action":"list"}'::jsonb then
    with members as materialized (
      select m.*, (
        select count(*) from rutherford_mcp.team_links l
        where l.actor=m.id and l.revision=m.revision and not l.revoked and l.expires_at>now()
          and rutherford_crm.team_rights(l.actor,l.sid) is not null
          and exists(select from rutherford_mcp.team_credentials t
            where t.link=l.id and t.kind='refresh' and not t.consumed and t.expires_at>now())
      ) as connections
      from rutherford_crm.team_directory m
    ), identities as (
      select id,email from members
      union all select actor,email from rutherford_crm.access where actor=actor_id and company='R'
    ), events as (
      select a.created_at as at,src.email,a.action,dst.email as subject,
        case when a.metadata->>'brand' in ('R','V') then a.metadata->>'brand' end as brand
      from public.admin_audit_log a
      left join identities src on src.id=a.actor_id
      left join identities dst on dst.id::text=a.target_id
      where a.action like 'crm.team.%' and a.action<>'crm.team.list'
      order by a.created_at desc,a.id desc limit 100
    )
    select jsonb_build_object(
      'admin',jsonb_build_object('email',(select email from identities where id=actor_id)),
      'members',coalesce((select jsonb_agg(jsonb_build_object(
        'id',m.id,'email',m.email,'confirmed',m.confirmed,'mfa',m.mfa,'eligible',m.eligible,
        'revision',m.revision,'connections',m.connections,'R',m.rights_r,'V',m.rights_v
      ) order by m.email,m.id) from members m),'[]'::jsonb),
      'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.at desc) from events e),'[]'::jsonb)
    ) into payload;
    insert into public.admin_audit_log(actor_id,action,target_type,summary)
      values(actor_id,'crm.team.list','crm','Consultation des accès de l’équipe');
    return payload;
  end if;
  if op is null or op not in ('save','revoke','disconnect')
    or jsonb_typeof(request->'id') is distinct from 'string'
    or jsonb_typeof(request->'revision') is distinct from 'number'
    or (request->>'revision') !~ '^(0|[1-9][0-9]{0,8})$'
    or (request->>'id') !~ '^[A-Fa-f0-9]{8}(-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}$'
    or (op='save' and request - array['action','id','revision','email','R','V'] <> '{}'::jsonb)
    or (op<>'save' and request - array['action','id','revision'] <> '{}'::jsonb)
    then return conflict; end if;
  who := (request->>'id')::uuid;
  if who=actor_id then return conflict; end if;
  -- Same ordering as team OAuth issuance. A grant change retires every team
  -- connection, including unexchanged authorizations. Keep revoked revisions.
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  if not rutherford_mcp.live(actor_id,session_id) then return null; end if;
  select * into member from rutherford_crm.team_directory m where m.id=who;
  if not found or member.revision<>(request->>'revision')::int then return conflict; end if;
  if op='save' then
    if not member.eligible or request->'email' is distinct from to_jsonb(member.email)
      or not rutherford_crm.valid_team_grant(request->'R','R')
      or not rutherford_crm.valid_team_grant(request->'V','V') then return conflict; end if;
    rights_r := request->'R';
    rights_v := request->'V';
  else
    if not member.assigned then return conflict; end if;
    rights_r := case when op='revoke' then none else member.rights_r end;
    rights_v := case when op='revoke' then none else member.rights_v end;
  end if;
  insert into rutherford_crm.team_permissions as t(actor,email,revision,rights_r,rights_v)
    values(who,member.email,member.revision+1,rights_r,rights_v)
    on conflict(actor) do update set
      email=excluded.email,revision=excluded.revision,rights_r=excluded.rights_r,rights_v=excluded.rights_v,
      changed_at=now() where t.revision=member.revision;
  if not found then return conflict; end if;
  update rutherford_mcp.team_links set revoked=true where actor=who and not revoked;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,summary,metadata)
    values(actor_id,'crm.team.'||op,'crm_team',who::text,
      case op when 'save' then 'Modification des permissions de l’équipe'
              when 'revoke' then 'Retrait des accès de l’équipe'
              else 'Déconnexion des sessions ChatGPT de l’équipe' end,
      jsonb_build_object('revision',member.revision+1,'R',rights_r,'V',rights_v));
  return '{"ok":true}'::jsonb;
end $$;
revoke all on function public.admin_crm_team(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.admin_crm_team(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

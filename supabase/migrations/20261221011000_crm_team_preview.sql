-- Read-only preview. The live caller is always the sole CRM administrator.
-- No session, OAuth grant, or mutation is made on behalf of the employee.
begin;

create function public.admin_crm_preview(actor_id uuid, session_id uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text:=request->>'action';
  b text:=request->>'brand';
  area text:=request->>'module';
  who uuid;
  start_at integer;
  member rutherford_crm.team_directory%rowtype;
  result jsonb;
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or op is null or op not in ('me','workspace')
    or jsonb_typeof(request->'id') is distinct from 'string'
    or (request->>'id') !~ '^[A-Fa-f0-9]{8}(-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}$'
    or jsonb_typeof(request->'revision') is distinct from 'number'
    or (request->>'revision') !~ '^[1-9][0-9]{0,8}$' then return null; end if;
  who:=(request->>'id')::uuid;
  if who=actor_id or not rutherford_mcp.live(actor_id,session_id) then return null; end if;

  if op='me' then
    if request - array['action','id','revision'] <> '{}'::jsonb then return null; end if;
  else
    if request - array['action','id','revision','brand','module','offset'] <> '{}'::jsonb
      or b is null or b not in ('R','V')
      or area is null or area not in ('sales','orders','contacts','technical','marketing')
      or (area='technical' and b<>'R')
      or jsonb_typeof(request->'offset') is distinct from 'number'
      or (request->>'offset') !~ '^(0|[1-9][0-9]{0,5})$' then return null; end if;
    start_at:=(request->>'offset')::integer;
    if start_at>100000 or start_at%500<>0 then return null; end if;
  end if;

  -- Serialize against admin_crm_team. Recheck both identities after any
  -- wait. live() requires a first-party AAL2 session with both named grants.
  -- team_directory.eligible checks the active profile and pinned address.
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  if not rutherford_mcp.live(actor_id,session_id) then return null; end if;
  select * into member from rutherford_crm.team_directory m
    where m.id=who and m.eligible and m.assigned and m.mfa
      and m.revision=(request->>'revision')::integer;
  if not found then return null; end if;

  if op='me' then
    result:=jsonb_build_object('email',member.email,'revision',member.revision,
      'R',member.rights_r,'V',member.rights_v);
  else
    if not coalesce((case b when 'R' then member.rights_r else member.rights_v end)
        ->'permissions' ? area,false) then return null; end if;
    result:=rutherford_crm.workspace_page(b,area,start_at);
    if result is null then return null; end if;
    result:=result || jsonb_build_object('brand',b,'module',area,'revision',member.revision);
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(actor_id,'crm.team.preview','crm_team',who::text,
      jsonb_strip_nulls(jsonb_build_object('view',op,'brand',b,'module',area,
        'offset',start_at,'revision',member.revision)));
  return result;
end $$;
revoke all on function public.admin_crm_preview(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_preview(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

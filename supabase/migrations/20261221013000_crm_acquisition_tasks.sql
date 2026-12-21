-- A task is the current step of one campaign member. Do not copy contacts,
-- queue deliveries or create a second source of truth for completion.
begin;

-- Admin-only campaign edits can nominate an internal operator for a step.
-- Recheck the saved draft at preparation, before any work becomes visible.
create function rutherford_crm.check_step_operators() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' and old.steps=new.steps and old.company=new.company
    and not (old.state='draft' and new.state='active') then return new; end if;
  -- The invitation and later messages must come from the same account.
  if (select count(distinct coalesce(s->>'assignee','admin')) from jsonb_array_elements(new.steps) s
      where s->>'channel' in ('invite','linkedin')) > 1 or exists (
    select from jsonb_array_elements(new.steps) s
    where s ? 'assignee' and not exists (
      select from rutherford_crm.team_directory m
      where to_jsonb(m.id)=s->'assignee' and m.eligible and m.mfa and m.assigned
        and (case new.company when 'R' then m.rights_r when 'V' then m.rights_v end)
          ->'permissions' ?& array['sales','contacts']
    )
  ) then
    raise exception 'Invalid campaign assignee' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function rutherford_crm.check_step_operators() from public,anon,authenticated,service_role;
create trigger check_step_operators before insert or update of steps,company,state on rutherford_crm.campaigns
for each row execute function rutherford_crm.check_step_operators();

-- Keep the existing planner and audience checks intact behind a private
-- function. Only the assigned operator may approve or confirm delegated work.
-- The administrator can still stop the sequence, record a reply or skip a step.
alter function public.admin_crm_campaigns(uuid,uuid,jsonb) set schema rutherford_crm;
revoke all on function rutherford_crm.admin_crm_campaigns(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.admin_crm_campaigns(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text:=request->>'brand';
  stages jsonb;
begin
  if not coalesce(b=any(public.admin_crm_scope(actor_id,session_id)),false) then return null; end if;
  if request->>'action' in ('approve','done') then
    -- Same lock order as the planner, held until its mutation commits.
    perform from rutherford_crm.jobs where source='contacts' for share;
    select c.steps into stages from rutherford_crm.campaigns c
      where c.company=b and c.id=(request->>'id')::uuid for update;
    if not found then return null; end if;
    if exists (select from rutherford_crm.campaign_members m
      where m.company=b and m.campaign=(request->>'id')::uuid and m.person=(request->>'person')::bigint
        and stages->m.step ? 'assignee' for update)
      then return '{"error":"conflict"}'; end if;
  end if;
  return rutherford_crm.admin_crm_campaigns(actor_id,session_id,request);
end $$;
revoke all on function public.admin_crm_campaigns(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_campaigns(uuid,uuid,jsonb) to service_role;

-- Only the destination the operator needs to perform this particular step.
create function rutherford_crm.acquisition_endpoint(details jsonb,channel text) returns text
language sql immutable strict set search_path = '' as $$
  select case
    when channel in ('invite','linkedin') and details->>'linkedin' ~
      '^https://www\.linkedin\.com/in/[a-zA-Z0-9]([a-zA-Z0-9-]{0,98}[a-zA-Z0-9])?$' then details->>'linkedin'
    when channel='email' and length(details->>'email')<=200 and details->>'email' ~
      '^[^[:cntrl:][:space:]@?&,;:#<>]+@[^[:cntrl:][:space:]@?&,;:#<>]+\.[^[:cntrl:][:space:]@?&,;:#<>]+$' then details->>'email'
    when channel='call' and details->>'phone' ~ '^[+]?[0-9 ().-]{4,54}$' and details->>'phone' ~ '[0-9]'
      then details->>'phone'
  end
$$;
revoke all on function rutherford_crm.acquisition_endpoint(jsonb,text) from public,anon,authenticated,service_role;

create function public.team_crm_acquisition(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text:=request->>'brand';
  op text:=request->>'action';
  task_state text:=request->>'state';
  preview boolean:=request ? 'id';
  who uuid:=actor_id;
  rights jsonb;
  permissions jsonb;
  admin_view boolean;
  can_work boolean;
  fresh boolean;
  start_at integer;
  entry rutherford_crm.campaigns%rowtype;
  member_row rutherford_crm.campaign_members%rowtype;
  current_step jsonb;
  channel text;
  proposal text;
  next_step integer;
  result jsonb;
  conflict constant jsonb:='{"conflict":true}';
  uuid_pattern constant text:='^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$';
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or b is null or b not in ('R','V') or op is null or op not in ('acquisition','acquisitionStatus')
    or jsonb_typeof(request->'revision') is distinct from 'number'
    or request->>'revision' !~ '^(0|[1-9][0-9]{0,8})$' then return null; end if;

  if op='acquisition' then
    if request - array['action','brand','revision','id','offset'] <> '{}'::jsonb
      or jsonb_typeof(request->'offset') is distinct from 'number'
      or request->>'offset' !~ '^(0|[1-9][0-9]{0,5})$' then return null; end if;
    start_at:=(request->>'offset')::integer;
    if start_at>100000 or start_at%30<>0 then return null; end if;
    if preview then
      if jsonb_typeof(request->'id') is distinct from 'string' or request->>'id' !~ uuid_pattern
        or not rutherford_mcp.live(actor_id,session_id) then return null; end if;
      who:=(request->>'id')::uuid;
      if who=actor_id then return null; end if;
    end if;
  else
    if preview or request - array['action','brand','revision','campaign','version','person','step',
          'state','text','connected'] <> '{}'::jsonb
      or task_state is null or task_state not in ('approve','done','later','replied','stop')
      or jsonb_typeof(request->'campaign') is distinct from 'string' or request->>'campaign' !~ uuid_pattern
      or jsonb_typeof(request->'version') is distinct from 'number' or request->>'version' !~ '^[1-9][0-9]{0,9}$'
      or jsonb_typeof(request->'person') is distinct from 'number' or request->>'person' !~ '^[1-9][0-9]{0,15}$'
      or jsonb_typeof(request->'step') is distinct from 'number' or request->>'step' !~ '^[0-7]$'
      then return null; end if;
    if (request->>'person')::bigint>9007199254740991 then return null; end if;
    if task_state='approve' then
      if jsonb_typeof(request->'connected') is distinct from 'boolean'
        or jsonb_typeof(request->'text') is distinct from 'string' then return null; end if;
      proposal:=regexp_replace(request->>'text','^[[:space:]]+|[[:space:]]+$','','g');
      if length(proposal) not between 1 and 3000 or proposal ~ '[{}]{2}'
        or translate(proposal,E'\r\n\t','') ~ '[[:cntrl:]]' then return null; end if;
    elsif request ?| array['text','connected'] then return null;
    end if;
  end if;

  -- Same grant lock as admin_crm_team, including a recheck after any wait.
  -- Owner receives only steps with no assignee. A preview never inherits
  -- owner rights and does not support writes, even for an unassigned step.
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  if preview then
    if not rutherford_mcp.live(actor_id,session_id) then return null; end if;
    select jsonb_build_object('revision',m.revision,'R',m.rights_r,'V',m.rights_v) into rights
    from rutherford_crm.team_directory m where m.id=who and m.eligible and m.assigned and m.mfa;
  else
    rights:=rutherford_crm.team_rights(actor_id,session_id);
  end if;
  permissions:=rights->b->'permissions';
  if rights is null or rights->'revision' is distinct from request->'revision'
    or not coalesce(permissions ? 'sales',false) then return null; end if;
  admin_view:=rights->>'revision'='0';
  can_work:=permissions ? 'contacts';
  if op='acquisitionStatus' and not can_work then return null; end if;

  -- Keep the job/entry/member lock order of admin_crm_campaigns.
  select succeeded_at>now()-interval '75 minutes' into fresh from rutherford_crm.jobs
    where source='contacts' for share;

  if op='acquisition' then
    with due as materialized (
      select m.campaign,m.person,m.step,m.due
      from rutherford_crm.campaign_members m join rutherford_crm.campaigns c
        on c.id=m.campaign and c.company=m.company
      where can_work and m.company=b and c.state='active' and m.status='pending' and m.due<=now()
        and c.steps->m.step is not null and
        (case when admin_view then not (c.steps->m.step ? 'assignee')
          else c.steps->m.step->'assignee'=to_jsonb(who) end)
    ), page as materialized (
      select * from due order by due,campaign,person offset start_at limit 30
    ), targets as materialized (
      -- Re-evaluate the current audience once per campaign on this page.
      select c.id,p.pid,p.details
      from (select distinct campaign from page) x join rutherford_crm.campaigns c on c.id=x.campaign
      cross join lateral rutherford_crm.candidates(c.company,c.filters) p
      where fresh and c.company=b and p.usable and exists(
        select from page q where q.campaign=c.id and q.person=p.pid)
    ), scoped as (
      select q.*,c.name as title,c.revision,c.steps->q.step as stage,jsonb_array_length(c.steps) as len,
        m.approved,t.data,
        case when rutherford_crm.destination(p.details)=m.destination then
          rutherford_crm.acquisition_endpoint(p.details,c.steps->q.step->>'channel') end as endpoint
      from page q join rutherford_crm.campaigns c on c.id=q.campaign and c.company=b
      join rutherford_crm.campaign_members m on m.campaign=q.campaign and m.person=q.person and m.company=b
      left join targets p on p.id=q.campaign and p.pid=q.person
      left join rutherford_crm.contacts t on t.company=b and t.person=q.person
    ), items as (
      select s.*,jsonb_build_object(
        'campaign',s.campaign,'version',s.revision,'title',rutherford_crm.team_label(s.title),
        'person',s.person,'step',s.step,'length',s.len,'channel',s.stage->>'channel',
        'due',to_char(s.due at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'name',rutherford_crm.team_label(s.data->>'name'),'orgName',rutherford_crm.team_label(s.data->>'orgName'),
        'valid',s.endpoint is not null,'destination',coalesce(s.endpoint,''),
        'approved',coalesce(case when s.endpoint is not null then s.approved end,''),
        'body',coalesce(case when s.endpoint is not null then s.stage->>'body' end,''),
        'subject',coalesce(case when s.endpoint is not null and s.stage->>'channel'='email'
          then s.stage->>'subject' end,''),
        'vars',jsonb_build_object(
          'firstName',rutherford_crm.team_label(case when s.endpoint is not null then s.data->>'firstName' end),
          'country',rutherford_crm.team_label(case when s.endpoint is not null then s.data->>'country' end),
          'reseller',rutherford_crm.team_label(case when s.endpoint is not null then s.data->>'reseller' end),
          'distributor',rutherford_crm.team_label(case when s.endpoint is not null then s.data->>'distributor' end))
      ) as item from scoped s
    )
    select jsonb_build_object('brand',b,'revision',rights->'revision','total',(select count(*) from due),
      'items',coalesce(jsonb_agg(i.item order by i.due,i.campaign,i.person),'[]'::jsonb)) into result from items i;
  else
    select * into entry from rutherford_crm.campaigns c
      where c.company=b and c.id=(request->>'campaign')::uuid for update;
    if not found or entry.state<>'active' or entry.revision::text<>request->>'version' then return conflict; end if;
    select * into member_row from rutherford_crm.campaign_members m
      where m.campaign=entry.id and m.company=b and m.person=(request->>'person')::bigint for update;
    if not found or member_row.status<>'pending' or member_row.due>now()
      or member_row.step::text<>request->>'step' then return conflict; end if;
    current_step:=entry.steps->member_row.step;
    if current_step is null or (admin_view and current_step ? 'assignee')
      or (not admin_view and current_step->'assignee' is distinct from to_jsonb(who)) then return conflict; end if;

    -- Revalidate even after an approval, so changes to a profile, consent or
    -- the audience cannot advance the sequence with an obsolete destination.
    channel:=current_step->>'channel';
    if not coalesce(fresh,false) or not exists (
      select from rutherford_crm.candidates(b,entry.filters) p
      where p.pid=member_row.person and p.usable and rutherford_crm.destination(p.details)=member_row.destination
        and rutherford_crm.acquisition_endpoint(p.details,channel) is not null
    ) then return conflict; end if;
    if task_state='approve' and (channel not in ('invite','linkedin') or member_row.approved is not null
      or (channel='invite' and length(proposal)>200)
      or (channel='linkedin' and request->'connected' is distinct from 'true'::jsonb))
      then return conflict; end if;
    if task_state='done' and channel in ('invite','linkedin') and member_row.approved is null
      then return conflict; end if;

    next_step:=member_row.step + case when task_state='done' then 1 else 0 end;
    update rutherford_crm.campaign_members m set
      status=case when task_state='replied' then 'replied' when task_state='stop' then 'stopped'
        when next_step>=jsonb_array_length(entry.steps) then 'completed' else 'pending' end,
      approved=case when task_state='approve' then proposal when task_state='later' then m.approved end,
      history=m.history||jsonb_build_array(jsonb_build_object(
        'action',task_state,'step',m.step,'at',now(),'actor',actor_id)),
      step=next_step,
      due=case when task_state='later' then
          ((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris'
        when task_state='done' and next_step<jsonb_array_length(entry.steps)
          then now()+make_interval(days=>(entry.steps->next_step->>'delay')::integer)
        else m.due end
    where m.campaign=entry.id and m.company=b and m.person=member_row.person;
    update rutherford_crm.campaigns set revision=revision+1,updated=now() where id=entry.id and company=b;
    result:='{"ok":true}';
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(actor_id,case when preview then 'crm.team.preview' else 'crm.team.'||op end,'crm_team',who::text,
      jsonb_strip_nulls(jsonb_build_object('brand',b,'view',op,'revision',rights->'revision',
        'state',task_state,'campaign',request->'campaign','step',request->'step','offset',start_at)));
  return result;
end $$;
revoke all on function public.team_crm_acquisition(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.team_crm_acquisition(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

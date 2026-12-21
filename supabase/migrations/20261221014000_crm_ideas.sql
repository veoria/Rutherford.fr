-- Company discussion board for the authenticated internal CRM only.
begin;
create table rutherford_crm.ideas (
  id uuid primary key,
  company text not null check(company in ('R','V')),
  author uuid references auth.users(id) on delete set null,
  title text not null check(length(title) between 3 and 100),
  description text not null check(length(description) between 1 and 1500),
  status text not null default 'review' check(status in ('review','accepted','progress','done','declined')),
  response text not null default '' check(length(response)<=1000),
  version integer not null default 1,
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  check(status<>'declined' or btrim(response)<>'')
);
create index ideas_company_latest on rutherford_crm.ideas(company,updated desc,id);
alter table rutherford_crm.ideas enable row level security;
revoke all on rutherford_crm.ideas from public,anon,authenticated,service_role;

create function public.team_crm_ideas(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text:=request->>'brand';
  op text:=request->>'action';
  target uuid:=actor_id;
  preview boolean:=request ? 'id';
  rights jsonb;
  category text:=request->>'filter';
  new_state text:=request->>'status';
  states constant text[]:=array['review','accepted','progress','done','declined'];
  first_row integer;
  result jsonb;
  key_pattern constant text:='^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$';
  item_id uuid;
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or op is null or op not in ('ideas','suggest','decide') or b is null or b not in ('R','V')
    or jsonb_typeof(request->'revision') is distinct from 'number'
    or request->>'revision' !~ '^(0|[1-9][0-9]{0,8})$' then return null; end if;
  if preview then
    if op<>'ideas' or jsonb_typeof(request->'id') is distinct from 'string' or request->>'id' !~ key_pattern
      or not rutherford_mcp.live(actor_id,session_id) then return null; end if;
    target:=(request->>'id')::uuid;
    if target=actor_id then return null; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target::text,0));
  if preview then
    if not rutherford_mcp.live(actor_id,session_id) then return null; end if;
    select jsonb_build_object('revision',m.revision,'R',m.rights_r,'V',m.rights_v) into rights
      from rutherford_crm.team_directory m where m.id=target and m.eligible and m.mfa and m.assigned;
  else
    rights:=rutherford_crm.team_rights(actor_id,session_id);
  end if;
  if rights is null or rights->'revision' is distinct from request->'revision'
    or coalesce(jsonb_array_length(rights->b->'permissions'),0)=0 then return null; end if;

  if op='ideas' then
    if request - array['action','brand','revision','id','offset','filter'] <> '{}'::jsonb
      or category is null or not (category in ('all','mine') or category=any(states))
      or jsonb_typeof(request->'offset') is distinct from 'number'
      or request->>'offset' !~ '^(0|[1-9][0-9]{0,5})$' then return null; end if;
    first_row:=(request->>'offset')::integer;
    if first_row>100000 or first_row%20<>0 then return null; end if;
    with filtered as (
      select * from rutherford_crm.ideas i where i.company=b
        and (category='all' or i.status=category or (category='mine' and i.author=target))
    ), page as (
      select * from filtered order by updated desc,id offset first_row limit 20
    )
    select jsonb_build_object('brand',b,'revision',rights->'revision','total',(select count(*) from filtered),
      'items',coalesce(jsonb_agg(jsonb_build_object(
        'idea',p.id,'version',p.version,'title',p.title,'description',p.description,
        'status',p.status,'response',p.response,'mine',coalesce(p.author=target,false),
        'author',case when exists(select from rutherford_crm.access a where a.actor=p.author and a.company=b)
          then 'Administration' else coalesce(initcap(replace(split_part(m.email,'@',1),'.',' ')),'Équipe') end,
        'created',p.created,'updated',p.updated
      ) order by p.updated desc,p.id),'[]'::jsonb)) into result
      from page p left join rutherford_crm.team_directory m on m.id=p.author and m.eligible;
  else
    if jsonb_typeof(request->'idea') is distinct from 'string'
      or request->>'idea' !~* '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
      then return null; end if;
    item_id:=(request->>'idea')::uuid;
    if op='suggest' then
      if request - array['action','brand','revision','idea','title','description'] <> '{}'::jsonb
        or jsonb_typeof(request->'title') is distinct from 'string'
        or jsonb_typeof(request->'description') is distinct from 'string'
        or length(btrim(request->>'title')) not between 3 and 100
        or (request->>'title') ~ '[[:cntrl:]]'
        or request->>'description' !~ '[^[:space:]]'
        or length(btrim(request->>'description')) not between 1 and 1500 then return null; end if;
      insert into rutherford_crm.ideas(id,company,author,title,description)
        values(item_id,b,actor_id,btrim(request->>'title'),btrim(request->>'description'))
        on conflict(id) do nothing;
      if not found then
        if exists(select from rutherford_crm.ideas i where i.id=item_id and i.company=b and i.author=actor_id
           and i.title=btrim(request->>'title') and i.description=btrim(request->>'description'))
          then return '{"ok":true}'; end if;
        return '{"conflict":true}';
      end if;
    else
      if rights->>'revision'<>'0' or not rutherford_mcp.live(actor_id,session_id)
        or request - array['action','brand','revision','idea','version','status','response'] <> '{}'::jsonb
        or jsonb_typeof(request->'version') is distinct from 'number' or request->>'version' !~ '^[1-9][0-9]{0,8}$'
        or new_state is null or not new_state=any(states)
        or jsonb_typeof(request->'response') is distinct from 'string' or length(request->>'response')>1000
        or (new_state='declined' and (request->>'response') !~ '[^[:space:]]') then return null; end if;
      update rutherford_crm.ideas i set status=new_state,response=btrim(request->>'response'),
        version=i.version+1,updated=now()
        where i.id=item_id and i.company=b and i.version=(request->>'version')::integer;
      if not found then return '{"conflict":true}'; end if;
    end if;
    result:='{"ok":true}';
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(actor_id,case when preview then 'crm.team.preview' else 'crm.team.'||op end,'crm_team',target::text,
      jsonb_strip_nulls(jsonb_build_object('brand',b,'view',op,'idea',item_id,'status',new_state)));
  return result;
end $$;
revoke all on function public.team_crm_ideas(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.team_crm_ideas(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

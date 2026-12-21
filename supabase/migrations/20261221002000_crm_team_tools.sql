-- Separate audience, separate credentials. No rights flow from the private admin connector.
begin;
create table rutherford_mcp.team_credentials (
  like rutherford_mcp.credentials including all,
  foreign key (link) references rutherford_mcp.team_links(id) on delete cascade
);
alter table rutherford_mcp.team_credentials enable row level security;
revoke all on rutherford_mcp.team_credentials from public, anon, authenticated, service_role;

-- Only the explicitly enabled companies are visible in ChatGPT, even in consent.
create function rutherford_mcp.team_scope(who uuid, sid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select rutherford_crm.team_rights(who,sid) as rights)
  select jsonb_build_object('revision',rights->'revision','companies',
    jsonb_object_agg(b,rights->b->'permissions'))
  from r cross join unnest(array['R','V']) b
  where rights->b->'chatgpt'='true'::jsonb and jsonb_array_length(rights->b->'permissions')>0
  group by rights
$$;
revoke all on function rutherford_mcp.team_scope(uuid,uuid) from public,anon,authenticated,service_role;

create function public.team_mcp_access(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l rutherford_mcp.team_links%rowtype;
  c rutherford_mcp.team_credentials%rowtype;
  who uuid; sid uuid; ttl integer; allowed jsonb; event text;
begin
  if op in ('issue','disconnect','status') then
    who:=(args->>'actor')::uuid; sid:=(args->>'sid')::uuid;
    perform pg_advisory_xact_lock(hashtextextended(who::text,0));
    allowed:=rutherford_mcp.team_scope(who,sid);
    if allowed is null then return null; end if;
    if op='status' then
      return allowed || jsonb_build_object('connections',(select count(*) from rutherford_mcp.team_links x
        where x.actor=who and not x.revoked and x.expires_at>now() and x.revision=(allowed->>'revision')::int
        and rutherford_mcp.team_scope(x.actor,x.sid)=allowed and exists(select from rutherford_mcp.team_credentials t
          where t.link=x.id and t.kind='refresh' and not t.consumed and t.expires_at>now())));
    elsif op='disconnect' then
      update rutherford_mcp.team_links set revoked=true where actor=who;
    else
      if (allowed->>'revision')::int is distinct from (args->>'revision')::int then return null; end if;
      delete from rutherford_mcp.team_links where expires_at<=now();
      if (select count(*) from rutherford_mcp.team_links where actor=who and created_at>now()-interval '1 minute')>=5
        then return null; end if;
      insert into rutherford_mcp.team_links(actor,sid,revision)
        values(who,sid,(allowed->>'revision')::int) returning * into l;
      insert into rutherford_mcp.team_credentials(digest,link,kind,challenge,expires_at)
        values(args->>'digest',l.id,'code',args->>'challenge',now()+interval '90 seconds');
    end if;
    event:=op;
  else
    select * into l from rutherford_mcp.team_links where id=(
      select link from rutherford_mcp.team_credentials where digest=args->>'digest'
    ) for update;
    if not found or l.revoked or l.expires_at<=now() then return null; end if;
    select * into c from rutherford_mcp.team_credentials where digest=args->>'digest' and link=l.id;
    if not found then return null; end if;
    who:=l.actor;
    allowed:=rutherford_mcp.team_scope(who,l.sid);
    if op='revoke' and c.kind<>'code' then
      update rutherford_mcp.team_links set revoked=true where id=l.id;
      event:='disconnect';
    elsif allowed is null or l.revision is distinct from (allowed->>'revision')::int then
      update rutherford_mcp.team_links set revoked=true where id=l.id;
      return null;
    elsif op in ('code','refresh') then
      if c.kind<>op or c.expires_at<=now() or
         (op='code' and c.challenge is distinct from (args->>'challenge')) then return null; end if;
      if c.consumed then
        update rutherford_mcp.team_links set revoked=true where id=l.id;
        insert into public.admin_audit_log(actor_id,action) values(who,'crm.team.replay_blocked');
        return null;
      end if;
      update rutherford_mcp.team_credentials set consumed=true where digest=c.digest;
      delete from rutherford_mcp.team_credentials where link=l.id and kind='access';
      ttl:=least(900,floor(extract(epoch from (l.expires_at-now())))::integer);
      if ttl<1 then return null; end if;
      insert into rutherford_mcp.team_credentials(digest,link,kind,expires_at) values
        (args->>'access',l.id,'access',now()+make_interval(secs=>ttl)),
        (args->>'refresh',l.id,'refresh',l.expires_at);
      event:=op;
    elsif op='authenticate' and c.kind='access' and not c.consumed and c.expires_at>now() then
      if l.window_start <= now()-interval '1 minute' then
        update rutherford_mcp.team_links set window_start=now(),hits=1 where id=l.id;
      elsif l.hits>=60 then return jsonb_build_object('limited',true);
      else update rutherford_mcp.team_links set hits=hits+1 where id=l.id; end if;
      return jsonb_build_object('actor',who,'link',l.id,'sid',l.sid);
    else return null;
    end if;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id)
    values(who,'crm.team.'||event,'team',who::text);
  return jsonb_build_object('actor',who,'ttl',ttl);
end $$;
revoke all on function public.team_mcp_access(text,jsonb) from public,anon,authenticated;
grant execute on function public.team_mcp_access(text,jsonb) to service_role;

-- Redact before searching, so excluded fields cannot be looked up through result counts.
create function rutherford_crm.team_label(value text) returns text
language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(
    regexp_replace(regexp_replace(coalesce(value,''),'[[:cntrl:]<>]',' ','g'),
       '\S+@\S+|https?://\S+|www\.\S+','…','gi'),
    '(\+?[0-9][ ().-]*){9,}','…','g')),180)
$$;
revoke all on function rutherford_crm.team_label(text) from public,anon,authenticated,service_role;

-- Each branch projects exactly the visible fields. No raw captions, contact coordinates,
-- notes, file URLs, invoice amounts, serial-number fields or admin snapshots leave SQL.
create function rutherford_crm.team_rows(b text, area text)
returns table (k text, heading text, subtitle text, detail text, stamp text, state text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if area in ('sales','orders') then
    return query
    with snap as (select * from rutherford_crm.snapshots s where s.company=b),
    orgs as (select o->>'id' as org_id,o->>'name' as name,o->>'country' as country
       from snap s cross join lateral jsonb_array_elements(s.orgs) o)
    select d->>'id',coalesce(nullif(o.name,''),'Affaire #'||(d->>'id')),
      concat_ws(' · ',nullif(o.country,''),'#'||(d->>'id')),
      case when area='orders' then coalesce(nullif(d->>'po',''),'Référence à compléter')
           else coalesce((jsonb_build_object('1','Prospection','2','Console Validation','4','Offre envoyée',
             '5','Négociation','6','Essai','13','Affaire confirmée','14','Accord client','15','Prospection',
             '16','Besoin défini','17','Présentation','18','Offre envoyée','19','Négociation','20','Attente du bon')->>(d->>'g')),'') end,
      case when area='orders' then d->>'w' else d->>'u' end,
      case d->>'s' when 'won' then 'Gagnée' when 'lost' then 'Perdue' else 'Ouverte' end
      from snap s cross join lateral jsonb_array_elements(s.deals) d left join orgs o on o.org_id=d->>'o'
      where d->>'b'=b and (area='sales' or d->>'s'='won');
  elsif area='contacts' then
    return query select c.person::text,c.data->>'name',c.data->>'orgName',
      concat_ws(' · ',nullif(c.data->>'job',''),nullif(c.data->>'country','')),'',
      case c.data->>'kind' when 'partner' then 'Partenaire' when 'client' then 'Client'
        when 'prospect' then 'Prospect' else 'À qualifier' end
      from rutherford_crm.contacts c where c.company=b;
  elsif area='technical' and b='R' then
    return query
    with latest as (
      select distinct on (v.pipedrive_deal_id) v.pipedrive_deal_id,v.company,v.country,v.machine,
        v.status::text as outcome,v.deleted_at,v.created_at
      from public.console_validations v where v.pipedrive_deal_id is not null
      order by v.pipedrive_deal_id,v.created_at desc,v.id desc
    )
    select a.key,a.company,a.machine,concat_ws(' · ',nullif(a.country,''),'#'||a.ref::text),
      coalesce(a.ticket,a.validated)::text,
      case when a.ticket is not null then 'Support' when a.eligibility='eligible' then 'Éligible'
        when a.eligibility='rejected' then 'Non éligible' else 'À vérifier' end
    from public.reseller_activity a
    where not a.excluded and (a.ticket is not null or (a.validated is not null and
      not exists(select from latest v where v.pipedrive_deal_id=a.ref)))
    union all
    select 'cv:'||v.pipedrive_deal_id::text,v.company,v.machine,
      concat_ws(' · ',nullif(v.country,''),'#'||v.pipedrive_deal_id::text), (v.created_at at time zone 'Europe/Paris')::date::text,
      case v.outcome when 'can_be_connected' then 'Éligible' when 'rejected' then 'Non éligible' else 'À vérifier' end
      from latest v where v.deleted_at is null and not exists(
        select from public.reseller_activity a where a.ref=v.pipedrive_deal_id and a.excluded);
  elsif area='marketing' then
    return query select m.id::text,m.content->>'title',
      case m.content->>'channel' when 'linkedin' then 'LinkedIn' when 'youtube' then 'YouTube'
        when 'tiktok' then 'TikTok' when 'x' then 'X' else initcap(m.content->>'channel') end,
      upper(m.content->>'language'),
      ((m.content->>'scheduledAt')::timestamptz at time zone 'Europe/Paris')::date::text,
      case m.status when 'draft' then 'Brouillon' when 'approved' then 'Validée' when 'scheduled' then 'Programmée'
        when 'published' then 'Publiée' when 'sending' then 'Envoi à vérifier' else 'Échec' end
      from rutherford_crm.marketing_posts m where m.company=b and m.status<>'cancelled';
  end if;
end $$;
revoke all on function rutherford_crm.team_rows(text,text) from public,anon,authenticated,service_role;

create function rutherford_crm.team_run(who uuid, sid uuid, cmd jsonb, via_mcp boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b text:=cmd->>'brand'; op text:=cmd->>'action'; area text:=cmd->>'module';
  rights jsonb; result jsonb; q text; start_at int; draft_id uuid;
  post_title text; post_text text;
  -- Match socialContent in lib/crm/marketing.ts, including JS trim and UTF-16 length.
  whitespace constant text:=U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF';
  astral constant text:=U&'[\+010000-\+10FFFF]';
  forbidden constant text:=U&'[\0001-\0008\000B\000C\000E-\001F\007F\202A-\202E\2066-\2069]';
begin
  rights:=rutherford_crm.team_rights(who,sid);
  if rights is null then return null; end if;
  if op='me' and not via_mcp then return rights; end if;
  if b is null or b not in ('R','V') or
    (via_mcp and rights->b->'chatgpt' is distinct from 'true'::jsonb) then return null; end if;
  if op='draft' then
    if not coalesce(rights->b->'permissions' ?& array['marketing','drafts'],false)
       or cmd - array['action','id','brand','title','text','channel','language'] <> '{}'::jsonb
       or exists(select from unnest(array['id','title','text','channel','language']) as expected(field)
                 where jsonb_typeof(cmd->field) is distinct from 'string')
       or (cmd->>'id') !~* '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
       or cmd->>'channel' not in ('linkedin','tiktok','instagram','facebook','youtube','x')
       or cmd->>'language' not in ('fr','en','es','de','it','pt','other')
       then return null; end if;
    post_title:=btrim(cmd->>'title',whitespace);
    post_text:=btrim(cmd->>'text',whitespace);
    if length(post_title) not between 1 and 100 or length(post_text) not between 1 and 5000
       or post_title ~ E'[\r\n]' or (post_title||post_text) collate "C" ~ forbidden
       or length(regexp_replace(post_title collate "C",astral,'xx','g'))>100
       or length(regexp_replace(post_text collate "C",astral,'xx','g'))>5000
       then return null; end if;
    draft_id:=(cmd->>'id')::uuid;
    insert into rutherford_crm.marketing_posts(id,company,content)
      values(draft_id,b,jsonb_build_object('title',post_title,'text',post_text,
        'channel',cmd->>'channel','language',cmd->>'language','scheduledAt',null,'mediaUrl','','track',false))
      on conflict do nothing;
    if not found then return '{"conflict":true}'::jsonb; end if;
    result:='{"ok":true}'::jsonb;
  elsif op='search' then
    if area is null or area not in ('sales','contacts','technical','orders','marketing')
       or not coalesce(rights->b->'permissions' ? area,false) then return null; end if;
    q:=lower(btrim(coalesce(cmd->>'query','')));
    start_at:=coalesce((cmd->>'offset')::int,0);
    if length(q)>80 or start_at<0 or start_at>100000 or start_at%20<>0 then return null; end if;
    with projected as materialized (
      select k,rutherford_crm.team_label(heading) as title,rutherford_crm.team_label(subtitle) as subtitle,
        rutherford_crm.team_label(detail) as detail,
        case when stamp ~ '^\d{4}-\d\d-\d\d$' then stamp else '' end as date,state
      from rutherford_crm.team_rows(b,area)
    ), matches as materialized (
      select * from projected where q='' or strpos(lower(concat_ws(' ',title,subtitle,detail,date,state)),q)>0
    ), page as (
      select * from matches order by date desc,title,k limit 20 offset start_at
    )
    select jsonb_build_object('total',(select count(*) from matches),
      'rows',coalesce(jsonb_agg(to_jsonb(p)-'k' order by p.date desc,p.title,p.k),'[]'::jsonb))
      into result from page p;
  else return null;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
    values(who,'crm.team.'||case when op='draft' then 'draft' when via_mcp then 'mcp' else 'web' end,
      'crm_team',who::text,jsonb_strip_nulls(jsonb_build_object('brand',b,'module',area,'mcp',via_mcp,'draft',draft_id)));
  return result;
end $$;
revoke all on function rutherford_crm.team_run(uuid,uuid,jsonb,boolean) from public,anon,authenticated,service_role;

create function public.team_crm_web(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if actor_id is null or session_id is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor_id::text,0));
  return rutherford_crm.team_run(actor_id,session_id,request,false);
end $$;

-- Authenticate and check again at the actual read/write boundary. No access to
-- privileged CRM RPCs, arbitrary table names, send, approve, or permission changes.
create function public.team_mcp_tool(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l rutherford_mcp.team_links%rowtype;
  who uuid:=(args->>'actor')::uuid;
  allowed jsonb;
begin
  if who is null or op is null or op not in ('my_access','search','draft') then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(who::text,0));
  select * into l from rutherford_mcp.team_links where id=(args->>'link')::uuid for update;
  if not found or l.revoked or l.expires_at<=now() or l.actor<>who
    or l.sid is distinct from (args->>'sid')::uuid
    or not exists(select from rutherford_mcp.team_credentials where link=l.id and digest=args->>'digest'
                    and kind='access' and not consumed and expires_at>now()) then return null; end if;
  allowed:=rutherford_mcp.team_scope(l.actor,l.sid);
  if allowed is null or l.revision is distinct from (allowed->>'revision')::int then return null; end if;
  if op='my_access' then
    insert into public.admin_audit_log(actor_id,action,target_type,target_id)
      values(who,'crm.team.mcp','crm_team',who::text);
    return allowed-'revision';
  end if;
  if args->'request'->>'action' is distinct from op then return null; end if;
  return rutherford_crm.team_run(who,l.sid,args->'request',true);
end $$;
revoke all on function public.team_crm_web(uuid,uuid,jsonb),public.team_mcp_tool(text,jsonb) from public,anon,authenticated;
grant execute on function public.team_crm_web(uuid,uuid,jsonb),public.team_mcp_tool(text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

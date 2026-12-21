-- Fictional accounts in the temporary PostgreSQL cluster only.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  tech uuid:=gen_random_uuid(); tech_sid uuid:=gen_random_uuid(); tech_factor uuid:=gen_random_uuid();
  marketer uuid:=gen_random_uuid(); marketing_sid uuid:=gen_random_uuid(); marketing_factor uuid:=gen_random_uuid();
  technical jsonb:='{"permissions":["technical"],"chatgpt":false}';
  marketing jsonb:='{"permissions":["marketing"],"chatgpt":false}';
  none jsonb:='{"permissions":[],"chatgpt":false}';
  read_r jsonb:='{"action":"ideas","brand":"R","revision":1,"filter":"all","offset":0}';
  read_v jsonb:=read_r||'{"brand":"V"}';
  preview jsonb:=jsonb_build_object('id',tech);
  owner_req jsonb:='{"revision":0}';
  r_idea jsonb:=jsonb_build_object('action','suggest','idea',gen_random_uuid(),'brand','R','revision',1,
    'title','  Proposition R  ','description','  Détail atelier  ');
  v_idea jsonb:=jsonb_build_object('action','suggest','idea',gen_random_uuid(),'brand','V','revision',1,
    'title','Proposition V','description','Démo VEORIA');
  reply jsonb:=jsonb_build_object('action','decide','idea',r_idea->'idea','brand','R','revision',0,
    'status','accepted','response','  Retenue pour un essai  ','version',1);
  ok jsonb:='{"ok":true}';
  conflict jsonb:='{"conflict":true}';
  page jsonb;
  invalid jsonb;
  db_role text;
begin
  assert not exists(select from rutherford_crm.access);
  assert (select relrowsecurity from pg_class where oid='rutherford_crm.ideas'::regclass);
  assert (select prosecdef and proconfig @> array['search_path=""']
    from pg_proc where oid='public.team_crm_ideas(uuid,uuid,jsonb)'::regprocedure);
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.team_crm_ideas(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert not has_table_privilege(db_role,'rutherford_crm.ideas','select,insert,update,delete');
  end loop;
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(tech,'jean.test@rutherford.fr',now()),(marketer,'marketing@veoria.fr',now());
  insert into public.profiles values(owner_id,'team',true),(tech,'team',false),(marketer,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(tech_factor,tech,'verified'),
    (marketing_factor,marketer,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),
    (tech_sid,tech,tech_factor,'aal2',null,null),(marketing_sid,marketer,marketing_factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');

  set local role service_role;
  assert public.team_crm_ideas(tech,tech_sid,read_r) is null;
  assert public.team_crm_ideas(tech,tech_sid,r_idea) is null;
  assert public.admin_crm_team(owner_id,owner_sid,jsonb_build_object('action','save','revision',0,
    'id',tech,'email','jean.test@rutherford.fr','R',technical,'V',none))=ok;
  assert public.admin_crm_team(owner_id,owner_sid,jsonb_build_object('action','save','revision',0,
    'id',marketer,'email','marketing@veoria.fr','R',marketing,'V',marketing))=ok;

  -- Proposals require a real grant, not any specific sales or campaign right.
  assert public.team_crm_ideas(tech,tech_sid,r_idea)=ok;
  assert public.team_crm_ideas(tech,tech_sid,r_idea)=ok;
  assert public.team_crm_ideas(tech,tech_sid,r_idea||'{"title":"Updated"}')=conflict;
  assert public.team_crm_ideas(marketer,marketing_sid,r_idea)=conflict;
  assert public.team_crm_ideas(marketer,marketing_sid,v_idea)=ok;
  assert public.team_crm_ideas(tech,tech_sid,v_idea) is null;
  assert public.team_crm_ideas(tech,tech_sid,read_v) is null;
  assert public.team_crm_ideas(owner_id,owner_sid,read_v||preview) is null;
  page:=public.team_crm_ideas(tech,tech_sid,read_r);
  assert page @> '{"brand":"R","revision":1,"total":1,"items":[{"version":1,"title":"Proposition R",
    "description":"Détail atelier","author":"Jean Test","mine":true,"status":"review","response":""}]}';
  assert page#>'{items,0,idea}'=r_idea->'idea';
  assert page::text !~ '@|VEORIA' and strpos(page::text,tech::text)=0;
  assert public.team_crm_ideas(owner_id,owner_sid,read_r||preview)=page;
  assert public.team_crm_ideas(marketer,marketing_sid,read_r)#>'{items,0,mine}'='false'::jsonb;
  assert public.team_crm_ideas(marketer,marketing_sid,read_r||'{"filter":"mine"}')->>'total'='0';
  assert public.team_crm_ideas(marketer,marketing_sid,read_v||'{"filter":"mine"}')->>'total'='1';

  -- Actor and session always come from the RPC context. Preview is read-only.
  assert public.team_crm_ideas(tech,marketing_sid,r_idea) is null;
  assert public.team_crm_ideas(owner_id,tech_sid,reply) is null;
  assert public.team_crm_ideas(marketer,marketing_sid,read_r||preview) is null;
  assert public.team_crm_ideas(owner_id,owner_sid,r_idea||preview) is null;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||preview) is null;
  assert public.team_crm_ideas(tech,tech_sid,reply) is null;
  assert public.team_crm_ideas(marketer,marketing_sid,reply||'{"revision":1}') is null;
  foreach invalid in array array[
    read_r||'{"brand":"A"}',read_r||'{"revision":0}',read_r||'{"filter":"private"}',read_r||'{"offset":2}',
    r_idea||preview,r_idea||jsonb_build_object('author',owner_id),r_idea||'{"status":"done"}',
    r_idea||'{"idea":"00000000-0000-0000-0000-000000000000"}',r_idea||jsonb_build_object('description',E'\t\n'),
    r_idea||'{"description":" "}',r_idea||'{"title":"ab"}',r_idea||jsonb_build_object('title',repeat('x',101)),
    r_idea||jsonb_build_object('description',repeat('x',1501))
  ] loop
    assert public.team_crm_ideas(tech,tech_sid,invalid) is null,invalid::text;
  end loop;

  -- Owner has both company scopes, but a decision still binds company, idea and version.
  assert public.team_crm_ideas(owner_id,owner_sid,read_r||owner_req)#>>'{items,0,title}'='Proposition R';
  page:=public.team_crm_ideas(owner_id,owner_sid,read_v||owner_req);
  assert page->>'total'='1' and page#>'{items,0,idea}'=v_idea->'idea';
  assert public.team_crm_ideas(owner_id,owner_sid,reply||'{"brand":"V"}')=conflict;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||'{"status":"declined","response":" "}') is null;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||'{"status":"deleted"}') is null;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||jsonb_build_object('response',repeat('x',1001))) is null;
  assert public.team_crm_ideas(owner_id,owner_sid,reply)=ok;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||'{"response":"Stale"}')=conflict;
  page:=public.team_crm_ideas(tech,tech_sid,read_r||'{"filter":"accepted"}');
  assert page @> '{"total":1,"items":[{"status":"accepted","version":2,"response":"Retenue pour un essai","mine":true}]}';
  assert public.team_crm_ideas(owner_id,owner_sid,read_r||preview||'{"filter":"mine"}')=page;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||jsonb_build_object(
    'brand','V','idea',v_idea->'idea','status','declined','response','Hors périmètre'))=ok;
  assert public.team_crm_ideas(marketer,marketing_sid,read_v||'{"filter":"declined"}')
    #>>'{items,0,response}'='Hors périmètre';
  assert public.team_crm_ideas(owner_id,owner_sid,r_idea||owner_req||jsonb_build_object(
    'idea',gen_random_uuid(),'title','Proposition interne'))=ok;
  assert public.team_crm_ideas(tech,tech_sid,read_r||'{"filter":"review"}')
    @> '{"total":1,"items":[{"mine":false,"author":"Administration"}]}';
  assert public.team_crm_ideas(owner_id,owner_sid,read_r||owner_req||'{"filter":"mine"}')
    @> '{"total":1,"items":[{"mine":true,"author":"Administration"}]}';
  assert public.team_crm_ideas(tech,tech_sid,read_r||'{"offset":20}') @> '{"total":2,"items":[]}';

  reset role;
  update auth.sessions set aal='aal1' where id in (tech_sid,owner_sid);
  assert public.team_crm_ideas(tech,tech_sid,read_r) is null;
  assert public.team_crm_ideas(owner_id,owner_sid,read_r||preview) is null;
  assert public.team_crm_ideas(owner_id,owner_sid,reply||'{"version":2}') is null;
  update auth.sessions set aal='aal2' where id in (tech_sid,owner_sid);
  assert public.admin_crm_team(owner_id,owner_sid,preview||'{"action":"revoke","revision":1}')=ok;
  assert public.team_crm_ideas(tech,tech_sid,read_r) is null;
  assert public.team_crm_ideas(tech,tech_sid,read_r||'{"revision":2}') is null;
  assert public.team_crm_ideas(tech,tech_sid,r_idea||'{"revision":2}') is null;
  assert public.team_crm_ideas(owner_id,owner_sid,read_r||preview||'{"revision":2}') is null;
  assert (select count(*)=3 from rutherford_crm.ideas);
  assert (select count(*)=2 from public.admin_audit_log where action='crm.team.decide' and actor_id=owner_id);
  assert exists(select from public.admin_audit_log where action='crm.team.preview' and actor_id=owner_id
    and target_id=tech::text and metadata->>'view'='ideas');
  assert not exists(select from public.admin_audit_log where metadata::text ~ 'Proposition|atelier|Retenue|@');
end $$;
rollback;

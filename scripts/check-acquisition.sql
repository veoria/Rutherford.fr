-- Socket-only test. All contacts, names, sessions and assignments are synthetic.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  peer uuid:=gen_random_uuid(); peer_sid uuid:=gen_random_uuid(); peer_factor uuid:=gen_random_uuid();
  full_access jsonb:='{"permissions":["sales","contacts"],"chatgpt":false}';
  sales jsonb:='{"permissions":["sales"],"chatgpt":false}';
  save jsonb:=jsonb_build_object('action','save','id',who,'email','first@veoria.fr','revision',0,'R',full_access,'V',sales);
  list_req jsonb:='{"action":"acquisition","brand":"R","revision":1,"offset":0}';
  admin_list jsonb:=list_req||'{"revision":0}';
  preview jsonb:=jsonb_build_object('id',who);
  ok jsonb:='{"ok":true}';
  empty_list jsonb:='{"brand":"R","revision":1,"items":[],"total":0}';
  conflict jsonb:='{"conflict":true}';
  draft jsonb:='{"action":"save","brand":"R","name":"Test","filters":{},"steps":[
     {"channel":"invite","delay":0,"body":"Bonjour {{prenom}}"},
     {"channel":"linkedin","delay":0,"body":"Merci"},
     {"channel":"call","delay":0,"body":"Appel"},
     {"channel":"email","delay":0,"subject":"Test","body":"Mail"}]}';
  cmd jsonb;
  status_cmd jsonb;
  a jsonb;
  response jsonb;
  invalid jsonb;
  db_role text;
  campaign_id uuid;
begin
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.team_crm_acquisition(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert not has_function_privilege(db_role,'rutherford_crm.acquisition_endpoint(jsonb,text)','execute');
    assert not has_function_privilege(db_role,'rutherford_crm.check_step_operators()','execute');
    assert not has_function_privilege(db_role,'rutherford_crm.admin_crm_campaigns(uuid,uuid,jsonb)','execute');
    assert has_function_privilege(db_role,'public.admin_crm_campaigns(uuid,uuid,jsonb)','execute')=(db_role='service_role');
  end loop;
  assert (select prosecdef and proconfig @> array['search_path=""']
    from pg_proc where oid='public.team_crm_acquisition(uuid,uuid,jsonb)'::regprocedure);
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(who,'first@veoria.fr',now()),(peer,'second@rutherford.fr',now());
  insert into public.profiles values(owner_id,'team',true),(who,'team',false),(peer,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(factor,who,'verified'),(peer_factor,peer,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),
    (sid,who,factor,'aal2',null,null),(peer_sid,peer,peer_factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.contacts(company,person,data)
  select b,p,jsonb_build_object('id',p,'name',n,'firstName',n,'kind','client','role','end',
    'eligible',subscribed,'email',mail,'marketing',case when subscribed then 'Abonné' else 'Désabonné' end,
    'linkedin','https://www.linkedin.com/in/test-'||p,'orgName','Atelier','phone','+33 1 23 45 67 89',
    'private','HIDDEN','country','France','labels','[]'::jsonb,'products','[]'::jsonb)
  from (values
    ('R',710,'Alex','alex@example.org',true),('R',711,'Duplicate','ALEX@example.org',true),
    ('R',712,'Unsubscribed','out@example.org',false),('V',710,'Only VEORIA','v@example.org',true)
  ) t(b,p,n,mail,subscribed);
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';

  draft:=jsonb_set(jsonb_set(jsonb_set(draft,'{steps,0,assignee}',to_jsonb(who)),
    '{steps,1,assignee}',to_jsonb(who)),'{steps,2,assignee}',to_jsonb(peer));
  set local role service_role;
  assert public.team_crm_acquisition(who,sid,list_req) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)=ok;
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('id',peer,'email','second@rutherford.fr'))=ok;
  foreach invalid in array array[
    draft||'{"brand":"V"}',draft #- '{steps,0,assignee}',jsonb_set(draft,'{steps,1,assignee}',to_jsonb(peer)),
    jsonb_set(draft,'{steps,2,assignee}',to_jsonb(owner_id)),jsonb_set(draft,'{steps,2,assignee}','null')
  ] loop
    begin
      perform public.admin_crm_campaigns(owner_id,owner_sid,invalid);
      assert false,'assignment should have been rejected';
    exception when check_violation then
      assert sqlerrm='Invalid campaign assignee';
    end;
  end loop;

  response:=public.admin_crm_campaigns(owner_id,owner_sid,draft);
  campaign_id:=(response#>>'{campaign,id}')::uuid;
  cmd:=jsonb_build_object('id',campaign_id,'revision',1,'brand','R','action','prepare');
  assert public.team_crm_acquisition(who,sid,list_req)=empty_list;
  reset role;
  update auth.mfa_factors set status='unverified' where id=peer_factor;
  begin
    perform public.admin_crm_campaigns(owner_id,owner_sid,cmd);
    assert false,'MFA removal should block draft';
  exception when check_violation then
    assert sqlerrm='Invalid campaign assignee';
  end;
  update auth.mfa_factors set status='verified' where id=peer_factor;
  set local role service_role;
  response:=public.admin_crm_campaigns(owner_id,owner_sid,cmd);
  assert response#>>'{campaign,state}'='active' and response->>'total'='1';
  response:=public.team_crm_acquisition(who,sid,list_req);
  assert response->>'total'='1' and response#>'{items,0}' @> '{
    "person":710,"version":2,"title":"Test","step":0,"length":4,"channel":"invite",
    "destination":"https://www.linkedin.com/in/test-710","name":"Alex","valid":true,
    "orgName":"Atelier","approved":"","subject":"","body":"Bonjour {{prenom}}",
    "vars":{"firstName":"Alex","country":"France","reseller":"","distributor":""}}';
  assert response::text !~ 'HIDDEN|@|[+]33|Only VEORIA|assignee|history|filter|Merci';
  assert public.team_crm_acquisition(owner_id,owner_sid,list_req||preview)=response;
  assert public.team_crm_acquisition(owner_id,owner_sid,admin_list)=empty_list||'{"revision":0}';
  assert public.team_crm_acquisition(peer,peer_sid,list_req)=empty_list;
  assert public.team_crm_acquisition(who,sid,list_req||'{"brand":"V"}')=empty_list||'{"brand":"V"}';
  assert public.team_crm_acquisition(who,sid,list_req||'{"offset":30}')=jsonb_set(response,'{items}','[]');

  status_cmd:=jsonb_build_object('action','acquisitionStatus','campaign',campaign_id,'version',2,
    'person',710,'brand','R','revision',1,'step',0,'state','done');
  foreach invalid in array array[
    admin_list,list_req||preview,list_req||'{"offset":-1}',list_req||'{"offset":1}',list_req-'offset',
    list_req||'{"brand":"A"}',list_req||'{"revision":2}',list_req||'{"revision":"1"}',
    status_cmd||preview,status_cmd||'{"text":"Unexpected"}',status_cmd||'{"state":"approve"}',
    status_cmd||'{"state":"skip"}',status_cmd||'{"person":"710"}',status_cmd||'{"step":8}',status_cmd-'version'
  ] loop
    assert public.team_crm_acquisition(who,sid,invalid) is null,invalid::text;
  end loop;
  assert public.team_crm_acquisition(owner_id,owner_sid,status_cmd||preview) is null;
  assert public.team_crm_acquisition(owner_id,owner_sid,status_cmd||'{"revision":0}')=conflict;
  assert public.team_crm_acquisition(who,peer_sid,status_cmd) is null;
  assert public.team_crm_acquisition(peer,peer_sid,status_cmd)=conflict;
  assert public.team_crm_acquisition(who,sid,status_cmd)=conflict;
  assert public.team_crm_acquisition(who,sid,status_cmd||'{"step":1}')=conflict;
  assert public.team_crm_acquisition(who,sid,status_cmd||'{"person":712}')=conflict;

  a:=status_cmd||'{"state":"approve","text":"Invitation","connected":false}';
  assert public.admin_crm_campaigns(who,sid,cmd||'{"action":"done","person":710,"revision":2}') is null;
  assert public.admin_crm_campaigns(owner_id,owner_sid,
    cmd||'{"action":"approve","person":710,"revision":2,"text":"Invitation","connected":false}')
    ->>'error'='conflict';
  assert public.team_crm_acquisition(who,sid,a||'{"text":"{{nom}}"}') is null;
  assert public.team_crm_acquisition(who,sid,a||jsonb_build_object('text',repeat('x',201)))=conflict;
  assert public.team_crm_acquisition(who,sid,a)=ok;
  assert public.team_crm_acquisition(who,sid,a)=conflict;
  assert public.team_crm_acquisition(who,sid,status_cmd)=conflict;
  status_cmd:=status_cmd||'{"version":3}';
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"done","person":710,"revision":3}')
    ->>'error'='conflict';
  assert public.team_crm_acquisition(who,sid,list_req)#>>'{items,0,approved}'='Invitation';
  reset role;
  update rutherford_crm.jobs set succeeded_at=now()-interval '76 minutes' where source='contacts';
  assert public.team_crm_acquisition(who,sid,status_cmd)=conflict;
  response:=public.team_crm_acquisition(who,sid,list_req);
  assert response#>'{items,0}' @> '{"valid":false,"approved":"","destination":"","subject":"","body":"","vars":{"firstName":""}}';
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  update rutherford_crm.contacts set data=data||'{"linkedin":"https://www.linkedin.com/in/other"}'
    where person=710 and company='R';
  assert public.team_crm_acquisition(who,sid,status_cmd)=conflict;
  assert public.team_crm_acquisition(who,sid,list_req)#>'{items,0,valid}'='false'::jsonb;
  update rutherford_crm.contacts set data=data||'{"linkedin":"https://www.linkedin.com/in/test-710","eligible":false}'
    where person=710 and company='R';
  assert public.team_crm_acquisition(who,sid,status_cmd)=conflict;
  update rutherford_crm.contacts set data=data||'{"eligible":true}' where person=710 and company='R';
  assert public.team_crm_acquisition(who,sid,status_cmd)=ok;
  status_cmd:=status_cmd||'{"version":4,"step":1}';
  a:=status_cmd||'{"state":"approve","text":"Merci","connected":false}';
  assert public.team_crm_acquisition(who,sid,a)=conflict;
  assert public.team_crm_acquisition(who,sid,a||'{"connected":true}')=ok;
  assert public.team_crm_acquisition(who,sid,status_cmd||'{"version":5}')=ok;
  assert public.team_crm_acquisition(who,sid,list_req)=empty_list;

  -- The next step is a different channel and belongs to a different person.
  response:=public.team_crm_acquisition(peer,peer_sid,list_req);
  assert response#>'{items,0}' @> '{"channel":"call","destination":"+33 1 23 45 67 89","step":2,"approved":""}';
  assert response::text !~ 'HIDDEN|@|linkedin|Merci';
  status_cmd:=status_cmd||'{"version":6,"step":2}';
  assert public.team_crm_acquisition(who,sid,status_cmd)=conflict;
  assert public.team_crm_acquisition(peer,peer_sid,status_cmd||'{"state":"later"}')=ok;
  assert public.team_crm_acquisition(peer,peer_sid,list_req)=empty_list;
  assert (select (due at time zone 'Europe/Paris')::date=(now() at time zone 'Europe/Paris')::date+1 and step=2
    from rutherford_crm.campaign_members where campaign=campaign_id);
  status_cmd:=status_cmd||'{"version":7}';
  assert public.team_crm_acquisition(peer,peer_sid,status_cmd)=conflict;
  update rutherford_crm.campaign_members set due=now() where campaign=campaign_id;
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"pause","revision":7}')#>>'{campaign,state}'='paused';
  assert public.team_crm_acquisition(peer,peer_sid,list_req)=empty_list;
  assert public.team_crm_acquisition(peer,peer_sid,status_cmd||'{"version":8}')=conflict;
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"resume","revision":8}')#>>'{campaign,state}'='active';
  update auth.sessions set aal='aal1' where id in (owner_sid,peer_sid);
  assert public.team_crm_acquisition(owner_id,owner_sid,list_req||preview) is null;
  assert public.team_crm_acquisition(peer,peer_sid,list_req) is null;
  update auth.sessions set aal='aal2' where id in (owner_sid,peer_sid);
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object(
    'id',peer,'revision',1,'email','second@rutherford.fr','R',sales))=ok;
  assert public.team_crm_acquisition(peer,peer_sid,list_req) is null;
  assert public.team_crm_acquisition(peer,peer_sid,list_req||'{"revision":2}')=empty_list||'{"revision":2}';
  assert public.team_crm_acquisition(peer,peer_sid,status_cmd||'{"version":9,"revision":2}') is null;

  -- Admin can skip a blocked step, but cannot take credit for the call.
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"done","person":710,"revision":9}')
    ->>'error'='conflict';
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"skip","person":710,"revision":9}')
    #>>'{campaign,revision}'='10';
  response:=public.team_crm_acquisition(owner_id,owner_sid,admin_list);
  assert response#>'{items,0}' @> '{"channel":"email","destination":"alex@example.org","step":3,"subject":"Test"}';
  assert response::text !~ 'HIDDEN|linkedin|Merci|[+]33';
  status_cmd:=status_cmd||'{"version":10,"step":3,"revision":0}';
  assert public.team_crm_acquisition(owner_id,owner_sid,status_cmd||'{"state":"replied"}')=ok;
  assert public.team_crm_acquisition(owner_id,owner_sid,admin_list)=empty_list||'{"revision":0}';
  assert (select status='replied' and step=3 from rutherford_crm.campaign_members where campaign=campaign_id);
  assert exists(select from public.admin_audit_log where action='crm.team.acquisitionStatus'
    and actor_id=who and metadata->>'state'='approve');
  assert not exists(select from public.admin_audit_log where metadata::text ~ 'HIDDEN|@|[+]33|Invitation|Merci');
end $$;
rollback;

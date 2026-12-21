-- Simulate the worker and Graph outcomes without any real mailbox or network.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); admin_sid uuid:=gen_random_uuid(); admin_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  cid uuid:=gen_random_uuid(); alt uuid:=gen_random_uuid(); account_id uuid:=gen_random_uuid();
  admin jsonb:=jsonb_build_object('actor',admin_id,'session',admin_sid,'brand','R');
  operator jsonb:=jsonb_build_object('actor',who,'session',sid,'brand','R');
  list_req jsonb:=operator||'{"action":"list"}';
  claim jsonb:='{"brand":"R","action":"claim"}';
  grant_req jsonb;
  ticket jsonb;
  start_req jsonb;
  end_req jsonb;
  managed jsonb:=jsonb_build_object('brand','R','campaigns',jsonb_build_array(cid));
  task jsonb:=jsonb_build_object('action','acquisitionStatus','campaign',cid,'person',11,'step',0,'brand','R',
    'version',2,'revision',1,'state','done');
  test_steps jsonb;
  token text:='v1.'||repeat('A',16)||'.'||repeat('B',22)||'.'||repeat('C',120);
  ok jsonb:='{"ok":true}';
  denied jsonb:='{"ok":false}';
  row_data jsonb;
  role_name text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(role_name,'public.crm_mail_automation(jsonb)','execute')=(role_name='service_role');
    assert has_function_privilege(role_name,'public.crm_automated_campaigns(jsonb)','execute')=(role_name='service_role');
    assert not has_function_privilege(role_name,'rutherford_crm.mail_batch(uuid,uuid)','execute');
    assert not has_function_privilege(role_name,'rutherford_crm.mail_operator(uuid,text,boolean)','execute');
    assert not has_table_privilege(role_name,'rutherford_crm.mail_approvals','select');
    assert not has_table_privilege(role_name,'rutherford_crm.mail_operators','insert');
    assert not has_table_privilege(role_name,'rutherford_crm.mail_sends','update');
  end loop;
  insert into auth.users(id,email,email_confirmed_at) values
    (admin_id,'owner@rutherford.fr',now()),(who,'agent@rutherford.fr',now());
  insert into public.profiles values(admin_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(admin_factor,admin_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(admin_sid,admin_id,admin_factor,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (admin_id,'owner@rutherford.fr','R'),(admin_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.team_permissions(actor,email,revision,rights_r,rights_v)
    values(who,'agent@rutherford.fr',1,'{"permissions":["sales","contacts"],"chatgpt":false}','{"permissions":["sales"],"chatgpt":false}');
  insert into rutherford_crm.mailboxes(actor,company,as_owner,email,account,ciphertext)
    values(who,'R',false,'agent@rutherford.fr',account_id,token),
      (admin_id,'R',true,'owner@rutherford.fr',gen_random_uuid(),token);
  insert into rutherford_crm.contacts(company,person,data)
    select b,p,jsonb_build_object('id',p,'name','Jane Doe','firstName','Jane','orgName','Atelier',
      'marketing','Abonné','eligible',true,'country','France','language','Français','job','Production',
      'email','contact-'||p||'@example.org','private','HIDDEN')
    from (values('R',11),('R',12),('V',11)) t(b,p);
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  test_steps:=jsonb_build_array(jsonb_build_object('channel','email','subject','Bonjour {{prenom}}','body','Le calage','assignee',who,'delay',0),
    jsonb_build_object('channel','email','subject','Votre avis','body','Un point ?','assignee',who,'delay',2));
  insert into rutherford_crm.campaigns(id,company,name,filters,steps,state)
    values(cid,'R','Test','{}',test_steps,'active'),(alt,'R','Owner','{}',test_steps #- '{0,assignee}' #- '{1,assignee}','active'),
      (gen_random_uuid(),'V','VEORIA','{}',test_steps #- '{0,assignee}' #- '{1,assignee}','active');
  insert into rutherford_crm.campaign_members(company,campaign,person,destination)
    select c.company,c.id,p.person,rutherford_crm.destination(p.data) from rutherford_crm.campaigns c
      join rutherford_crm.contacts p on p.company=c.company where c.id in (cid,alt);
  assert public.crm_mail_automation(list_req)='{"connected":false,"campaigns":[]}'::jsonb;
  insert into rutherford_crm.mail_operators values(who,'agent@rutherford.fr');
  assert public.crm_mail_automation(list_req)->>'connected'='false';
  update rutherford_crm.mailboxes set can_send=true;
  update auth.sessions set aal='aal1' where id=sid;
  assert public.crm_mail_automation(list_req) is null;
  update auth.sessions set aal='aal2' where id=sid;
  assert public.crm_mail_automation(list_req||'{"brand":"V"}') is null;
  assert public.crm_mail_automation(list_req||jsonb_build_object('id',admin_id)) is null;
  assert public.crm_mail_automation(claim) is null;
  update rutherford_crm.campaigns set steps=jsonb_set(test_steps,'{1,delay}','0') where id=cid;
  assert public.crm_mail_automation(list_req)->'campaigns'='[]'::jsonb;
  update rutherford_crm.campaigns set steps=test_steps #- '{1,assignee}' where id=cid;
  assert public.crm_mail_automation(list_req)->'campaigns'='[]'::jsonb;
  update rutherford_crm.campaigns set steps=jsonb_set(test_steps,'{1,channel}','"invite"') where id=cid;
  assert public.crm_mail_automation(list_req)->'campaigns'='[]'::jsonb;
  update rutherford_crm.campaigns set steps=test_steps where id=cid;
  update rutherford_crm.campaign_members set history='[{"action":"later"}]' where campaign=cid and person=11;
  assert public.crm_mail_automation(list_req)->'campaigns'='[]'::jsonb;
  update rutherford_crm.campaign_members set history='[]' where campaign=cid and person=11;

  assert public.crm_prospect_agents(admin||jsonb_build_object(
    'action','settings','campaign',cid,'version',1,'enabled',true))->>'enabled'='true';
  assert public.crm_mail_automation(list_req)->'campaigns'='[]'::jsonb;
  assert public.crm_prospect_agents(admin||jsonb_build_object(
    'action','settings','campaign',cid,'version',1,'enabled',false))->>'enabled'='false';
  set local role service_role;
  row_data:=public.crm_mail_automation(list_req);
  assert row_data->>'connected'='true' and jsonb_array_length(row_data->'campaigns')=1;
  row_data:=row_data#>'{campaigns,0}';
  assert row_data->>'campaign'=cid::text and row_data->>'enabled'='false'
    and row_data->>'warning'='false' and jsonb_array_length(row_data->'recipients')=2;
  assert row_data#>>'{recipients,0,vars,firstName}'='Jane';
  assert row_data::text !~ 'HIDDEN|assignee|token|actor';
  grant_req:=operator||jsonb_build_object('action','approve','campaign',cid,'version',1,'fingerprint',row_data->'fingerprint');
  assert public.crm_mail_automation(grant_req||admin)=denied;
  assert public.crm_mail_automation(grant_req||'{"version":2}')=denied;
  assert public.crm_mail_automation(grant_req||jsonb_build_object('fingerprint',repeat('0',64)))=denied;
  reset role;
  update rutherford_crm.contacts set data=data||'{"firstName":"John"}' where company='R' and person=11;
  assert public.crm_mail_automation(grant_req)=denied;
  update rutherford_crm.contacts set data=data||'{"firstName":"Jane"}' where company='R' and person=11;
  set local role service_role;
  assert public.crm_mail_automation(grant_req)=ok;
  assert public.crm_mail_automation(grant_req)=denied;
  assert public.crm_automated_campaigns(managed)=jsonb_build_array(cid);
  assert public.crm_automated_campaigns(managed||'{"brand":"V"}') is null;
  reset role;
  begin
    update rutherford_crm.campaign_members set status='replied' where campaign=cid and person=11;
    assert public.crm_automated_campaigns(managed)=jsonb_build_array(cid);
    update rutherford_crm.campaign_members set status='stopped' where campaign=cid and person=12;
    assert public.crm_automated_campaigns(managed)='[]'::jsonb;
    raise exception using errcode='Z1001';
  exception when sqlstate 'Z1001' then null;
  end;
  begin
    delete from rutherford_crm.mail_operators where actor=who;
    assert public.crm_automated_campaigns(managed)='[]'::jsonb;
    raise exception using errcode='Z1002';
  exception when sqlstate 'Z1002' then null;
  end;
  set local role service_role;
  begin
    perform public.team_crm_acquisition(who,sid,task);
    assert false,'manual completion during automation';
  exception when check_violation then
    assert sqlerrm='Campaign already managed by mail automation';
  end;
  assert public.crm_prospect_agents(admin||jsonb_build_object(
    'action','settings','campaign',cid,'version',2,'enabled',true)) is null;
  ticket:=public.crm_mail_automation(claim);
  assert ticket @> '{"recipient":"contact-11@example.org","subject":"Bonjour {{prenom}}","prior":[]}';
  assert ticket->>'user'=who::text and ticket->>'token'=token and ticket::text !~ 'HIDDEN|assignee';
  assert public.crm_mail_automation(claim) is null;
  start_req:=jsonb_build_object('brand','R','action','begin','lease',ticket->'lease','token',token);
  end_req:=jsonb_build_object('brand','R','action','finish','lease',ticket->'lease');
  assert public.crm_mail_automation(end_req||'{"result":"accepted"}')=denied;
  reset role;
  update rutherford_crm.contacts set data=data||'{"eligible":false}' where company='R' and person=12;
  assert public.crm_mail_automation(start_req)=denied;
  assert public.crm_mail_automation(list_req)#>'{campaigns,0,recipients}'='[]'::jsonb;
  assert public.crm_mail_automation(end_req||'{"result":"retry"}')=ok;
  update rutherford_crm.contacts set data=data||'{"eligible":true}' where company='R' and person=12;
  set local role service_role;
  assert public.crm_mail_automation(claim) is null;
  assert public.crm_mail_automation(grant_req||'{"version":2}')=ok;
  ticket:=public.crm_mail_automation(claim);
  start_req:=jsonb_set(start_req,'{lease}',ticket->'lease');
  end_req:=jsonb_set(end_req,'{lease}',ticket->'lease');
  assert public.crm_mail_automation(start_req)=ok;
  assert public.crm_mail_automation(start_req)=denied;
  assert public.crm_mail_automation(end_req||'{"result":"retry"}')=denied;
  assert public.crm_mail_automation(end_req||'{"result":"accepted"}')=ok;
  assert public.crm_mail_automation(end_req||'{"result":"accepted"}')=denied;
  reset role;
  assert (select step=1 and due>=now()+interval '48 hours' and history#>>'{0,action}'='done'
    from rutherford_crm.campaign_members where campaign=cid and person=11);
  assert (select count(*)=1 from rutherford_crm.confirmed_mail where campaign=cid and person=11);
  ticket:=public.crm_mail_automation(claim);
  assert ticket->>'recipient'='contact-12@example.org';
  start_req:=jsonb_set(start_req,'{lease}',ticket->'lease');
  end_req:=jsonb_set(end_req,'{lease}',ticket->'lease');
  assert public.crm_mail_automation(start_req)=ok;
  assert public.crm_mail_automation(end_req||'{"result":"unknown"}')=ok;
  assert public.crm_mail_automation(claim) is null;
  assert public.crm_mail_automation(list_req)#>'{campaigns,0}' @> '{"enabled":false,"warning":true,"incidentPerson":12}';
  grant_req:=grant_req||'{"action":"disable","version":4}';
  assert public.crm_mail_automation(grant_req)=denied;
  assert public.team_crm_acquisition(who,sid,task||'{"version":4,"person":12,"state":"stop"}')=ok;
  assert public.crm_mail_automation(grant_req||'{"version":5}')=ok;
  assert public.crm_automated_campaigns(managed)='[]'::jsonb;

  -- The owner's campaigns have no assignee. Re-check the approved
  -- snapshot and the sender's current consent at every state transition.
  list_req:=admin||'{"action":"list"}';
  row_data:=public.crm_mail_automation(list_req)#>'{campaigns,0}';
  assert row_data->>'campaign'=alt::text;
  grant_req:=admin||jsonb_build_object('action','approve','campaign',alt,'version',1,'fingerprint',row_data->'fingerprint');
  assert public.crm_mail_automation(grant_req)=ok;
  ticket:=public.crm_mail_automation(claim);
  assert ticket->>'user'=admin_id::text;
  start_req:=jsonb_set(start_req,'{lease}',ticket->'lease');
  update rutherford_crm.mailboxes set can_send=false where actor=admin_id;
  assert public.crm_mail_automation(start_req)=denied;
  update rutherford_crm.mailboxes set can_send=true where actor=admin_id;
  assert public.crm_mail_automation(start_req)=denied;
  assert public.crm_mail_automation(grant_req||'{"action":"disable","version":2}')=ok;
  assert public.crm_mail_automation(grant_req||'{"version":3}')=ok;
  update rutherford_crm.campaigns set state='paused' where id=alt;
  assert public.crm_mail_automation(claim) is null;
  update rutherford_crm.campaigns set state='active' where id=alt;
  assert public.crm_mail_automation(claim) is null;
  assert public.crm_mail_automation(grant_req||'{"action":"disable","version":4}')=ok;
  assert public.crm_mail_automation(grant_req||'{"version":5}')=ok;

  -- Simulate spending 29 of 30 slots, then accepting exactly one send.
  insert into rutherford_crm.mail_sends(campaign,person,step,account,utc_day)
    select gen_random_uuid(),i,0,b.account,(clock_timestamp() at time zone 'UTC')::date
      from rutherford_crm.mailboxes b cross join generate_series(1,29) i where b.actor=admin_id;
  ticket:=public.crm_mail_automation(claim);
  assert ticket->>'recipient'='contact-11@example.org';
  start_req:=jsonb_set(start_req,'{lease}',ticket->'lease');
  end_req:=jsonb_set(end_req,'{lease}',ticket->'lease');
  assert public.crm_mail_automation(start_req)=ok;
  assert public.crm_mail_automation(end_req||'{"result":"accepted"}')=ok;
  assert public.crm_mail_automation(claim) is null;
  update rutherford_crm.mail_sends set utc_day=utc_day-1 where account<>account_id;
  ticket:=public.crm_mail_automation(claim);
  assert ticket->>'recipient'='contact-12@example.org';
  start_req:=jsonb_set(start_req,'{lease}',ticket->'lease');
  end_req:=jsonb_set(end_req,'{lease}',ticket->'lease');
  assert public.crm_mail_automation(start_req)=ok;
  assert public.crm_mail_automation(end_req||'{"result":"accepted"}')=ok;
  assert public.crm_mail_automation(claim) is null;
  -- Time travel on synthetic data only. Production manual changes are
  -- guarded while an approval exists, including for the owner.
  alter table rutherford_crm.campaign_members disable trigger mail_guard;
  update rutherford_crm.campaign_members set due=now() where campaign=alt;
  alter table rutherford_crm.campaign_members enable trigger mail_guard;
  ticket:=public.crm_mail_automation(claim);
  assert ticket->>'recipient'='contact-11@example.org' and ticket->>'subject'='Votre avis'
    and ticket#>>'{prior,0,subject}'='Bonjour {{prenom}}' and ticket#>>'{prior,0,at}' is not null;
  end_req:=jsonb_set(end_req,'{lease}',ticket->'lease');
  assert public.crm_mail_automation(end_req||'{"result":"replied"}')=ok;
  assert (select status='replied' from rutherford_crm.campaign_members where campaign=alt and person=11);
  ticket:=public.crm_mail_automation(claim);
  assert ticket->>'recipient'='contact-12@example.org';
  start_req:=jsonb_set(start_req,'{lease}',ticket->'lease');
  assert public.crm_mail_automation(start_req)=ok;
  update rutherford_crm.mail_approvals set attempted_at=now()-interval '6 minutes' where campaign=alt;
  assert public.crm_mail_automation(claim) is null;
  assert public.crm_mail_automation(list_req)#>'{campaigns,0}' @> '{"warning":true,"incidentPerson":12}';
  assert public.crm_mail_automation(grant_req||'{"action":"disable","version":9}')=denied;
  assert not exists(select from public.admin_audit_log where metadata::text ~ 'HIDDEN|@|[+]33|Bonjour');
  raise notice 'Mail automation · consent, company, permissions, exclusion, preflight, incidents, quota and reply OK';
end $$;
rollback;

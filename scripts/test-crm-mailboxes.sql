-- Only synthetic identities, mail envelopes and contacts in a socket-only cluster.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  graph_id uuid:=gen_random_uuid();
  db_role text;
  access_grant jsonb:='{"permissions":["sales","contacts"],"chatgpt":false}';
  none jsonb:='{"permissions":["sales"],"chatgpt":false}';
  save jsonb:=jsonb_build_object('action','save','id',who,'email','member@veoria.fr','revision',0,
    'R',access_grant,'V',none);
  token text:='v1.'||repeat('A',16)||'.'||repeat('B',22)||'.'||repeat('C',120);
  connect_req jsonb:=jsonb_build_object('action','connect','brand','R','email','MEMBER@veoria.fr',
    'account',graph_id,'token',token);
  owner_req jsonb:=connect_req||jsonb_build_object('email','owner@rutherford.fr','account',gen_random_uuid());
  check_req jsonb:='{"action":"status","brand":"R"}';
  disconnected jsonb:='{"email":"member@veoria.fr","connected":false,"checkedAt":null,"needsReconnect":false}';
  collect jsonb:='{"action":"collect"}';
  reply jsonb;
  finish jsonb;
  batch jsonb;
  cmd jsonb;
  response jsonb;
  draft jsonb:='{"action":"save","brand":"R","name":"Mail","filters":{},"steps":[
     {"channel":"email","delay":0,"subject":"Bonjour {{prenom}}","body":"Privé"},
     {"channel":"call","delay":1,"body":"Appel"}]}';
  campaign_id uuid;
  other_id uuid;
  owner_campaign uuid;
  initial_consent timestamptz;
begin
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.team_crm_mailbox(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert has_function_privilege(db_role,'public.crm_mail_sync(jsonb)','execute')=(db_role='service_role');
    assert not has_function_privilege(db_role,'rutherford_crm.mail_authorized(uuid,text,text,boolean)','execute');
    assert not has_function_privilege(db_role,'rutherford_crm.mail_work(uuid,text,boolean,timestamptz)','execute');
    assert not has_table_privilege(db_role,'rutherford_crm.mailboxes','select,update,insert,delete');
    assert not has_table_privilege(db_role,'rutherford_crm.confirmed_mail','select');
  end loop;
  assert (select relrowsecurity from pg_class where oid='rutherford_crm.mailboxes'::regclass);
  assert (select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc
    where oid in ('public.team_crm_mailbox(uuid,uuid,jsonb)'::regprocedure,'public.crm_mail_sync(jsonb)'::regprocedure));
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(who,'member@veoria.fr',now());
  insert into public.profiles values(owner_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.contacts(company,person,data)
  select b,710,jsonb_build_object('id',710,'name','Alex','firstName','Alex','kind','prospect','role','end',
    'eligible',true,'email','alex@example.org','marketing','Abonné','orgName','Atelier',
    'phone','+33 1 23 45 67 89','private','HIDDEN','country','France','labels','[]'::jsonb,'products','[]'::jsonb)
  from (values ('R'),('V')) t(b);
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';

  set local role service_role;
  assert public.team_crm_mailbox(who,sid,connect_req) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)='{"ok":true}'::jsonb;
  assert public.team_crm_mailbox(who,sid,check_req)=disconnected;
  assert public.team_crm_mailbox(who,owner_sid,connect_req) is null;
  assert public.team_crm_mailbox(owner_id,owner_sid,check_req||jsonb_build_object('id',who)) is null;
  assert public.team_crm_mailbox(who,sid,connect_req||'{"brand":"V"}') is null;
  assert public.team_crm_mailbox(who,sid,(connect_req-'token')||'{"brand":"V"}')=
    disconnected||'{"connected":true,"profileOnly":true}';
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  assert public.team_crm_mailbox(who,sid,'{"brand":"V","action":"disconnect"}')=disconnected||'{"profileOnly":true}';
  assert public.team_crm_mailbox(who,sid,connect_req-'token') is null;
  assert public.team_crm_mailbox(who,sid,owner_req) is null;
  assert public.team_crm_mailbox(who,sid,connect_req||'{"token":"plaintext"}') is null;
  assert public.team_crm_mailbox(who,sid,connect_req-'account') is null;
  reset role;
  update auth.sessions set aal='aal1' where id=sid;
  assert public.team_crm_mailbox(who,sid,connect_req) is null;
  update auth.sessions set aal='aal2' where id=sid;
  set local role service_role;
  assert public.team_crm_mailbox(who,sid,connect_req)=disconnected||'{"connected":true}';
  assert public.team_crm_mailbox(owner_id,owner_sid,owner_req||jsonb_build_object('account',graph_id)) is null;
  assert public.team_crm_mailbox(owner_id,owner_sid,owner_req)->>'connected'='true';
  assert public.team_crm_mailbox(who,sid,connect_req||jsonb_build_object('account',gen_random_uuid())) is null;
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  assert public.crm_mail_sync(collect||'{"brand":"R"}') is null;

  -- Confirm a delegated e-mail in Ma journée. The scheduled call is pending.
  response:=public.admin_crm_campaigns(owner_id,owner_sid,jsonb_set(draft,'{steps,0,assignee}',to_jsonb(who)));
  campaign_id:=(response#>>'{campaign,id}')::uuid;
  cmd:=jsonb_build_object('id',campaign_id,'revision',1,'brand','R','action','prepare');
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd)->>'total'='1';
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  assert public.team_crm_acquisition(who,sid,jsonb_build_object('action','acquisitionStatus','campaign',campaign_id,
    'version',2,'person',710,'brand','R','revision',1,'step',0,'state','done'))='{"ok":true}'::jsonb;
  assert public.crm_mail_sync(collect)='[]'::jsonb,'Allow at least two minutes after confirmation';
  reset role;
  update rutherford_crm.campaign_members set history=jsonb_set(history,'{0,at}',to_jsonb(now()-interval '10 minutes'))
    where campaign=campaign_id;
  assert public.crm_mail_sync(collect)='[]'::jsonb,'Do not inspect steps confirmed before consent';
  initial_consent:=now()-interval '1 day';
  update rutherford_crm.mailboxes set consented_at=initial_consent;
  update rutherford_crm.jobs set succeeded_at=now()-interval '76 minutes' where source='contacts';
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  update auth.mfa_factors set status='unverified' where id=factor;
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  update auth.mfa_factors set status='verified' where id=factor;
  update auth.users set email='new@veoria.fr' where id=who;
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  update auth.users set email='member@veoria.fr' where id=who;

  -- Same mailbox and address on a second company: avoid matching a reply
  -- to the wrong CRM identity or leaking the foreign membership.
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('V',access_grant,'revision',1))='{"ok":true}'::jsonb;
  assert public.team_crm_mailbox(who,sid,connect_req||'{"brand":"V"}')->>'connected'='true';
  insert into rutherford_crm.campaigns(company,name,filters,steps,state)
    select 'V','Other','{}',steps,'active' from rutherford_crm.campaigns where id=campaign_id returning id into other_id;
  insert into rutherford_crm.campaign_members(company,campaign,person,destination,step,history)
    select 'V',other_id,person,destination,step,history from rutherford_crm.campaign_members where campaign=campaign_id;
  update rutherford_crm.mailboxes set consented_at=initial_consent where company='V';
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  update rutherford_crm.campaign_members set history='[{"action":"skip","step":0}]' where campaign=other_id;

  set local role service_role;
  batch:=public.crm_mail_sync(collect);
  assert jsonb_array_length(batch)=1 and batch#>>'{0,user}'=who::text and batch#>>'{0,brand}'='R';
  assert batch#>>'{0,token}'=token and batch#>>'{0,account}'=graph_id::text;
  assert (batch#>>'{0,consentedAt}')::timestamptz=date_trunc('milliseconds',initial_consent);
  assert jsonb_array_length(batch#>'{0,items}')=1 and batch#>'{0,items,0}' @> '{
    "person":710,"step":0,"recipient":"alex@example.org","subject":"Bonjour {{prenom}}",
    "vars":{"firstName":"Alex","name":"Alex","country":"France","orgName":"Atelier","reseller":"","distributor":""}}';
  assert batch::text !~ 'HIDDEN|Privé|[+]33|Appel';
  assert public.crm_mail_sync(collect)='[]'::jsonb,'A lease blocks overlapping workers';
  reply:=jsonb_build_object('campaign',campaign_id,'person',710,'step',0);
  finish:=jsonb_build_object('action','finish','user',who,'brand','R','lease',batch#>>'{0,lease}',
    'result','ok','replies',jsonb_build_array(reply));
  assert public.crm_mail_sync(finish||'{"brand":"V"}') is null;
  assert public.crm_mail_sync(finish||jsonb_build_object('user',owner_id)) is null;
  assert public.crm_mail_sync(finish||jsonb_build_object('replies',jsonb_build_array(
    reply||jsonb_build_object('campaign',other_id)))) is null;
  assert public.crm_mail_sync(finish||'{"token":"plain"}') is null;
  assert public.crm_mail_sync(finish||'{"result":"retry","replies":[]}'||jsonb_build_object('token',token||'D'))
    ='{"stopped":0}'::jsonb;
  batch:=public.crm_mail_sync(collect);
  assert batch#>>'{0,token}'=token||'D';
  assert public.crm_mail_sync(finish) is null,'Stale lease cannot overwrite a refreshed credential';
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}');
  assert public.crm_mail_sync(finish||'{"result":"reconnect","replies":[]}')='{"stopped":0}'::jsonb;
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  assert public.team_crm_mailbox(who,sid,check_req)=disconnected||'{"needsReconnect":true}';
  assert public.team_crm_mailbox(who,sid,connect_req)=disconnected||'{"connected":true}';
  reset role;
  assert (select consented_at=initial_consent from rutherford_crm.mailboxes where actor=who and company='R');

  -- A destination change between read and commit must not touch the sequence.
  batch:=public.crm_mail_sync(collect);
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}');
  update rutherford_crm.contacts set data=data||'{"email":"replacement@example.org"}' where company='R';
  assert public.crm_mail_sync(finish)='{"stopped":0}'::jsonb;
  assert public.crm_mail_sync(collect)='[]'::jsonb;
  update rutherford_crm.contacts set data=data||'{"email":"alex@example.org"}' where company='R';
  batch:=public.crm_mail_sync(collect);
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}');
  -- Grant withdrawn during a run, then restored. An outstanding lease or
  -- token must not restore access, including for the same Graph account.
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object(
    'R',none,'V',access_grant,'revision',2))='{"ok":true}'::jsonb;
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object(
    'V',access_grant,'revision',3))='{"ok":true}'::jsonb;
  assert public.crm_mail_sync(finish) is null;
  assert public.team_crm_mailbox(who,sid,check_req)=disconnected;
  assert public.team_crm_mailbox(who,sid,check_req||'{"brand":"V"}')->>'connected'='true';
  assert public.team_crm_mailbox(who,sid,connect_req)->>'connected'='true';
  update rutherford_crm.mailboxes set consented_at=initial_consent where actor=who and company='R';
  batch:=public.crm_mail_sync(collect);
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}');
  assert public.team_crm_mailbox(who,sid,check_req||'{"action":"disconnect"}')=disconnected;
  assert public.crm_mail_sync(finish) is null;
  assert public.team_crm_mailbox(who,sid,connect_req)->>'connected'='true';
  assert public.crm_mail_sync(collect)='[]'::jsonb,'New consent does not inherit old work after disconnect';
  update rutherford_crm.mailboxes set consented_at=initial_consent where actor=who and company='R';

  -- Paused campaign remains paused. Only that recipient is marked replied.
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"pause","revision":3}')
    #>>'{campaign,state}'='paused';
  batch:=public.crm_mail_sync(collect);
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}');
  assert public.crm_mail_sync(finish)='{"stopped":1}'::jsonb;
  assert public.crm_mail_sync(finish) is null;
  assert (select state='paused' and revision=5 from rutherford_crm.campaigns where id=campaign_id);
  assert (select status='replied' and approved is null and history->-1->>'source'='microsoft365'
    from rutherford_crm.campaign_members where campaign=campaign_id);
  assert (select status='pending' from rutherford_crm.campaign_members where campaign=other_id);
  assert public.team_crm_mailbox(who,sid,check_req)->>'checkedAt' is not null;
  assert public.crm_mail_sync(collect)='[]'::jsonb;

  -- Owner records from the original campaign editor have no actor field.
  response:=public.admin_crm_campaigns(owner_id,owner_sid,draft);
  owner_campaign:=(response#>>'{campaign,id}')::uuid;
  cmd:=jsonb_build_object('id',owner_campaign,'revision',1,'brand','R','action','prepare');
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd)->>'total'='1';
  assert public.admin_crm_campaigns(owner_id,owner_sid,cmd||'{"action":"done","person":710,"revision":2}')
    #>>'{rows,0,status}'='pending';
  update rutherford_crm.campaign_members set history=jsonb_set(history,'{0,at}',to_jsonb(now()-interval '3 minutes'))
    where campaign=owner_campaign;
  batch:=public.crm_mail_sync(collect);
  assert jsonb_array_length(batch)=1 and batch#>>'{0,user}'=owner_id::text;
  finish:=finish||jsonb_build_object('user',owner_id,'lease',batch#>>'{0,lease}',
    'replies',jsonb_build_array(reply||jsonb_build_object('campaign',owner_campaign)));
  update rutherford_crm.mailboxes set attempted_at=now()-interval '6 minutes' where actor=owner_id;
  assert public.crm_mail_sync(finish) is null;
  batch:=public.crm_mail_sync(collect);
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}');
  assert public.crm_mail_sync(finish)='{"stopped":1}'::jsonb;
  assert not exists(select from public.admin_audit_log where action like 'crm.mailbox.%'
    and metadata::text ~ 'alex@example.org|v1\.|HIDDEN|Privé');
  assert public.crm_mail_sync(collect)='[]'::jsonb;

  -- The cap is per run, not a permanent cutoff. A late reply on a later
  -- page must be detected even when the first 20 contacts never respond.
  insert into rutherford_crm.contacts(company,person,data)
    select 'R',i,data||jsonb_build_object('id',i,'email','test'||i||'@example.org')
    from rutherford_crm.contacts cross join generate_series(801,821) i where company='R' and person=710;
  insert into rutherford_crm.campaign_members(company,campaign,person,destination,step,history)
    select 'R',owner_campaign,person,rutherford_crm.destination(data),1,
      jsonb_build_array(jsonb_build_object('action','done','step',0,'at',now()-interval '10 minutes'))
    from rutherford_crm.contacts where company='R' and person between 801 and 821;
  batch:=public.crm_mail_sync(collect);
  assert jsonb_array_length(batch#>'{0,items}')=20;
  assert batch#>>'{0,items,19,person}'='820';
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}','replies','[]'::jsonb);
  assert public.crm_mail_sync(finish)='{"stopped":0}'::jsonb;
  batch:=public.crm_mail_sync(collect);
  assert batch#>>'{0,items,0,person}'='821';
  finish:=finish||jsonb_build_object('lease',batch#>>'{0,lease}',
    'replies',jsonb_build_array(jsonb_build_object('campaign',owner_campaign,'person',821,'step',0)));
  assert public.crm_mail_sync(finish)='{"stopped":1}'::jsonb;
  assert (select count(*)=20 from rutherford_crm.campaign_members
    where campaign=owner_campaign and status='pending');
  raise notice 'Microsoft 365 mailbox authorization, isolation, credential rotation and scoped replies passed';
end $$;
rollback;

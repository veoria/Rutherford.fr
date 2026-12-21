-- Synthetic delegated permissions. No identity or credential from production.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); admin_sid uuid:=gen_random_uuid(); admin_mfa uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  login text:='pilot@rutherford.fr';
  token text:='v1.'||repeat('A',16)||'.'||repeat('B',22)||'.'||repeat('C',120);
  status_req jsonb:='{"brand":"R","action":"status","sendStatus":true}';
  link jsonb:=jsonb_build_object('brand','R','action','connect','email',login,'account',gen_random_uuid(),'token',token);
  admin_link jsonb:=link||jsonb_build_object('email','owner@rutherford.fr','account',gen_random_uuid(),'token',token||'Z');
  consent jsonb:='{"sendStatus":true,"canSend":true}';
  result jsonb;
  db_role text;
begin
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert not has_function_privilege(db_role,'rutherford_crm.crm_mail_sync(jsonb)','execute');
    assert not has_function_privilege(db_role,'rutherford_crm.clear_send_consent()','execute');
    assert not has_function_privilege(db_role,'rutherford_crm.clear_operator_consent()','execute');
    assert has_function_privilege(db_role,'public.team_crm_mailbox(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert has_function_privilege(db_role,'public.crm_mail_sync(jsonb)','execute')=(db_role='service_role');
  end loop;
  insert into auth.users(id,email,email_confirmed_at) values
    (admin_id,'owner@rutherford.fr',now()),(who,login,now());
  insert into public.profiles values(admin_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(admin_mfa,admin_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(admin_sid,admin_id,admin_mfa,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (admin_id,'owner@rutherford.fr','R'),(admin_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.team_permissions(actor,email,revision,rights_r,rights_v) values
    (who,login,1,'{"permissions":["sales","contacts"],"chatgpt":false}','{"permissions":["sales","contacts"],"chatgpt":false}');
  set local role service_role;
  assert public.team_crm_mailbox(admin_id,admin_sid,status_req) @> '{"sendEligible":true,"canSend":false}';
  assert public.team_crm_mailbox(admin_id,sid,admin_link||consent) is null;
  assert public.team_crm_mailbox(admin_id,admin_sid,admin_link||consent||'{"brand":"V"}') is null;
  assert public.team_crm_mailbox(admin_id,admin_sid,admin_link||consent) @> '{"canSend":true,"connected":true}';
  assert public.team_crm_mailbox(who,sid,status_req) @> '{"sendEligible":false,"canSend":false}';
  assert public.team_crm_mailbox(who,sid,link||consent) is null;
  assert public.team_crm_mailbox(who,sid,link) @> '{"connected":true}';
  reset role;
  insert into rutherford_crm.mail_operators(actor,email) values(who,login);
  set local role service_role;
  assert public.team_crm_mailbox(who,sid,status_req) @> '{"sendEligible":true,"canSend":false,"connected":true}';
  assert public.team_crm_mailbox(who,sid,link||'{"canSend":true}') is null;
  assert public.team_crm_mailbox(who,sid,link||'{"sendStatus":true,"canSend":"true"}') is null;
  assert public.team_crm_mailbox(who,sid,status_req||consent) is null;
  assert public.team_crm_mailbox(who,sid,link||consent||jsonb_build_object('account',admin_link->>'account')) is null;
  assert public.team_crm_mailbox(who,sid,link||consent||'{"email":"owner@rutherford.fr"}') is null;
  assert public.team_crm_mailbox(who,sid,link||consent) @> '{"canSend":true,"sendEligible":true}';
  assert public.team_crm_mailbox(who,sid,link||'{"sendStatus":true}') @> '{"canSend":false,"connected":true}';
  assert public.team_crm_mailbox(who,sid,link||consent) @> '{"canSend":true}';
  reset role;
  delete from rutherford_crm.mail_operators where actor=who;
  assert (select not can_send and ciphertext is null from rutherford_crm.mailboxes where actor=who);
  insert into rutherford_crm.mail_operators(actor,email) values(who,login);
  set local role service_role;
  assert public.team_crm_mailbox(who,sid,status_req) @> '{"canSend":false,"connected":false,"needsReconnect":true}';
  assert public.team_crm_mailbox(who,sid,link||consent) @> '{"canSend":true}';
  reset role;
  update rutherford_crm.team_permissions set rights_r='{"permissions":["sales"],"chatgpt":false}',revision=2 where actor=who;
  set local role service_role;
  assert public.team_crm_mailbox(who,sid,status_req) @> '{"profileOnly":true,"sendEligible":false,"canSend":false}';
  assert public.team_crm_mailbox(who,sid,(link-'token')||consent) is null;
  assert public.team_crm_mailbox(who,sid,link||consent) is null;
  assert public.team_crm_mailbox(who,sid,link-'token') @> '{"profileOnly":true,"connected":true}';
  assert public.team_crm_mailbox(admin_id,admin_sid,status_req) @> '{"canSend":true}';
  reset role;

  -- The reply worker must get the right decryption binding, including after
  -- a deployment that disables sending. A revoked grant clears the flag.
  update rutherford_crm.mailboxes set consented_at=now()-interval '1 day' where actor=admin_id;
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  insert into rutherford_crm.contacts(company,person,data) values('R',710,
    '{"id":710,"name":"Alex","kind":"prospect","role":"end","eligible":true,
      "email":"alex@example.org","marketing":"Abonné","orgName":"Atelier"}');
  insert into rutherford_crm.campaigns(company,name,filters,steps,state)
    values('R','Consent test','{}','[{"channel":"email","subject":"Hello"},{"channel":"call"}]','active');
  insert into rutherford_crm.campaign_members(company,campaign,person,destination,step,history)
    select c.company,c.id,p.person,rutherford_crm.destination(p.data),1,jsonb_build_array(
      jsonb_build_object('action','done','step',0,'at',now()-interval '10 minutes'))
    from rutherford_crm.campaigns c join rutherford_crm.contacts p on p.company=c.company and p.person=710;
  set local role service_role;
  result:=public.crm_mail_sync('{"action":"collect"}');
  assert jsonb_array_length(result)=1 and result#>>'{0,user}'=admin_id::text and result#>'{0,canSend}'='true';
  assert public.crm_mail_sync(jsonb_build_object('action','finish','user',admin_id,'brand','R','lease',
    result#>>'{0,lease}','result','reconnect','replies','[]'::jsonb)) @> '{"stopped":0}';
  assert public.team_crm_mailbox(admin_id,admin_sid,status_req) @> '{"canSend":false,"needsReconnect":true}';
  reset role;
  assert (select not can_send and ciphertext is null from rutherford_crm.mailboxes where actor=admin_id);
  assert not exists(select from public.admin_audit_log where metadata::text like '%'||token||'%');
end $$;
rollback;

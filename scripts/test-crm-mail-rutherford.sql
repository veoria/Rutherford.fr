-- Socket-only regression. Two companies share an administrator and a
-- contact. Only Rutherford is allowed to use the Microsoft 365 connection.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  graph_id uuid:=gen_random_uuid();
  lease_id uuid:=gen_random_uuid();
  db_role text;
  profile_req jsonb:=jsonb_build_object('action','connect','brand','R','email','sales@rutherford.fr',
    'account',gen_random_uuid());
  token text:='v1.'||repeat('A',16)||'.'||repeat('B',22)||'.'||repeat('C',120);
  owner_req jsonb:=jsonb_build_object('action','connect','brand','R','email','owner@rutherford.fr',
    'account',graph_id,'token',token);
  result jsonb;
  snapshot jsonb;
  foreign_id uuid;
begin
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert not has_function_privilege(db_role,'rutherford_crm.team_crm_mailbox(uuid,uuid,jsonb)','execute');
  end loop;
  assert (select convalidated from pg_constraint where conrelid='rutherford_crm.mailboxes'::regclass
    and conname='microsoft_rutherford_only');
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(who,'sales@rutherford.fr',now());
  insert into public.profiles values(owner_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.team_permissions(actor,email,revision,rights_r,rights_v) values
    (who,'sales@rutherford.fr',1,'{"permissions":["sales"],"chatgpt":false}','{"permissions":["sales"],"chatgpt":false}');
  set local role service_role;
  assert public.team_crm_mailbox(who,sid,profile_req||'{"brand":"V"}') is null;
  assert public.team_crm_mailbox(who,sid,profile_req||jsonb_build_object('token',token)) is null;
  assert public.team_crm_mailbox(who,sid,profile_req) @> '{"connected":true,"profileOnly":true}';
  assert public.team_crm_mailbox(who,sid,'{"brand":"V","action":"status"}') is null;
  assert public.team_crm_mailbox(who,sid,'{"brand":"R","action":"disconnect"}')
    @> '{"connected":false,"profileOnly":true}';
  assert public.team_crm_mailbox(owner_id,owner_sid,owner_req||'{"brand":"V"}') is null;
  assert public.team_crm_mailbox(owner_id,owner_sid,owner_req)->>'connected'='true';
  reset role;
  assert not rutherford_crm.mail_authorized(owner_id,'V','owner@rutherford.fr',true);
  assert not rutherford_crm.mail_authorized(owner_id,null,'owner@rutherford.fr',true);
  begin
    insert into rutherford_crm.mailboxes(actor,company,as_owner,email,account,ciphertext)
      values(owner_id,'V',true,'owner@rutherford.fr',graph_id,token);
    assert false,'Microsoft persistence must reject the wrong company';
  exception when check_violation then
    assert sqlerrm like '%microsoft_rutherford_only%';
  end;

  -- Simulate a pre-migration connection in this isolated transaction.
  alter table rutherford_crm.mailboxes drop constraint microsoft_rutherford_only;
  insert into rutherford_crm.mailboxes(actor,company,as_owner,email,account,ciphertext)
    values(owner_id,'V',true,'owner@rutherford.fr',graph_id,token||'V');
  update rutherford_crm.mailboxes set consented_at=now()-interval '1 day';
  alter table rutherford_crm.mailboxes add constraint microsoft_rutherford_only check (company='R') not valid;

  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  insert into rutherford_crm.contacts(company,person,data)
  select b,710,'{"id":710,"name":"Alex","kind":"prospect","role":"end","eligible":true,
    "email":"alex@example.org","marketing":"Abonné","orgName":"Atelier"}'::jsonb
  from (values ('R'),('V')) t(b);
  insert into rutherford_crm.campaigns(company,name,filters,steps,state)
  select company,'Test '||company,'{}','[{"channel":"email","subject":"Hello"},{"channel":"call"}]','active'
    from rutherford_crm.contacts where person=710;
  insert into rutherford_crm.campaign_members(company,campaign,person,destination,step,history)
    select c.company,c.id,p.person,rutherford_crm.destination(p.data),1,jsonb_build_array(
      jsonb_build_object('action','done','step',0,'at',now()-interval '10 minutes'))
    from rutherford_crm.campaigns c join rutherford_crm.contacts p on p.company=c.company and p.person=710;
  select id into foreign_id from rutherford_crm.campaigns where company='V';
  select to_jsonb(m) into snapshot from rutherford_crm.mailboxes m where m.company='V';
  set local role service_role;
  assert public.team_crm_mailbox(owner_id,owner_sid,'{"brand":"V","action":"status"}') is null;
  assert public.team_crm_mailbox(owner_id,owner_sid,'{"brand":"V","action":"disconnect"}') is null;
  result:=public.crm_mail_sync('{"action":"collect"}');
  assert jsonb_array_length(result)=1 and result#>>'{0,brand}'='R' and result#>>'{0,token}'=token;
  assert jsonb_array_length(result#>'{0,items}')=1 and result#>>'{0,items,0,campaign}'<>foreign_id::text;
  reset role;
  assert (select to_jsonb(m)=snapshot from rutherford_crm.mailboxes m where m.company='V');
  assert not exists(select from rutherford_crm.confirmed_mail where company='V');

  -- A lease handed out before migration must not authorize a final write.
  alter table rutherford_crm.mailboxes drop constraint microsoft_rutherford_only;
  update rutherford_crm.mailboxes set lease=lease_id,attempted_at=now() where company='V';
  alter table rutherford_crm.mailboxes add constraint microsoft_rutherford_only check (company='R') not valid;
  assert public.crm_mail_sync(jsonb_build_object('action','finish','brand','V','user',owner_id,
    'lease',lease_id,'result','reconnect','replies','[]'::jsonb)) is null;
  assert (select lease=lease_id and ciphertext=token||'V' from rutherford_crm.mailboxes where company='V');
  assert (select status='pending' from rutherford_crm.campaign_members where campaign=foreign_id);
  raise notice 'Microsoft 365 restricted to Rutherford, including profile-only and legacy links';
end $$;
rollback;

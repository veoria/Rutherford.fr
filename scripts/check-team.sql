-- Run before the other synthetic CRM grants. All rows are rolled back.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  employee uuid:=gen_random_uuid(); employee_sid uuid:=gen_random_uuid(); employee_factor uuid:=gen_random_uuid();
  outside_id uuid:=gen_random_uuid(); pending uuid:=gen_random_uuid(); other_admin uuid:=gen_random_uuid();
  primary_email text:='owner@rutherford.fr'; work_email text:='team@veoria.fr';
  expected jsonb:='{"ok":true}'; conflict jsonb:='{"conflict":true}';
  list jsonb:='{"action":"list"}';
  none jsonb:='{"permissions":[],"chatgpt":false}';
  rights_r jsonb:='{"permissions":["sales","technical","orders"],"chatgpt":true}';
  rights_v jsonb:='{"permissions":["marketing","drafts"],"chatgpt":false}';
  save jsonb:=jsonb_build_object('action','save','id',employee,'email',work_email,'R',rights_r,'V',rights_v,'revision',0);
  ref jsonb:=jsonb_build_object('id',employee,'revision',1);
  payload jsonb;
  invalid jsonb;
  current_link uuid;
  older_link uuid;
  admin_link uuid;
  who text;
  tab text;
begin
  assert not exists(select from rutherford_crm.access);
  assert not exists(select from rutherford_crm.team_permissions);
  foreach tab in array array['rutherford_crm.team_permissions','rutherford_mcp.team_links'] loop
    assert (select relrowsecurity from pg_class where oid=tab::regclass);
    assert not exists(select from pg_policy where polrelid=tab::regclass);
    foreach who in array array['anon','authenticated','service_role'] loop
      assert not has_table_privilege(who,tab,'select,insert,update,delete,truncate,references,trigger');
      assert not has_any_column_privilege(who,tab,'select,insert,update,references');
    end loop;
  end loop;
  foreach who in array array['anon','authenticated','service_role'] loop
    assert not has_table_privilege(who,'rutherford_crm.team_directory','select');
    assert not has_function_privilege(who,'rutherford_crm.team_rights(uuid,uuid)','execute');
    assert not has_function_privilege(who,'rutherford_crm.valid_team_grant(jsonb,text)','execute');
    assert has_function_privilege(who,'public.admin_crm_team(uuid,uuid,jsonb)','execute')=(who='service_role');
  end loop;
  assert (select prosecdef and proconfig @> array['search_path=""']
    from pg_proc where oid='public.admin_crm_team(uuid,uuid,jsonb)'::regprocedure);
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,primary_email,now()),(employee,upper(work_email),now()),(outside_id,'outside@example.org',now()),
    (pending,'invitation@studiodelaroche.fr',null),(other_admin,'platform@rutherford.fr',now());
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null);
  insert into public.profiles values(owner_id,'team',true),(employee,'team',false),(outside_id,'team',false),
    (pending,'team',false),(other_admin,'team',true);

  assert public.admin_crm_team(owner_id,owner_sid,list) is null;
  insert into rutherford_crm.access(actor,email,company) values(owner_id,primary_email,'R');
  assert public.admin_crm_team(owner_id,owner_sid,list) is null;
  insert into rutherford_crm.access(actor,email,company) values(owner_id,primary_email,'V');
  assert public.admin_crm_team(owner_id,gen_random_uuid(),save) is null;
  update auth.sessions set aal='aal1' where id=owner_sid;
  assert public.admin_crm_team(owner_id,owner_sid,save) is null;
  update auth.sessions set aal='aal2' where id=owner_sid;
  assert rutherford_crm.team_rights(owner_id,owner_sid)->>'revision'='0';
  assert not (rutherford_crm.team_rights(owner_id,owner_sid)->'R'->'permissions' ? 'drafts');
  assert not (rutherford_crm.team_rights(owner_id,owner_sid)->'V'->'permissions' ? 'technical');

  set local role service_role;
  payload:=public.admin_crm_team(owner_id,owner_sid,list);
  assert payload->'admin'->>'email'=primary_email;
  assert jsonb_array_length(payload->'members')=2;
  assert payload->'members' @> jsonb_build_array(jsonb_build_object(
    'id',employee,'email',work_email,'confirmed',true,'mfa',false,'eligible',true,
    'revision',0,'connections',0,'R',none,'V',none));
  assert payload->'members' @> jsonb_build_array(jsonb_build_object('id',pending,'confirmed',false,'eligible',false));
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('id',owner_id,'email',primary_email))=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('id',other_admin,'email','platform@rutherford.fr'))=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('id',outside_id,'email','outside@example.org'))=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('id',pending,'email','invitation@studiodelaroche.fr'))=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save||'{"email":"changed@veoria.fr"}')=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save||'{"role":"admin"}')=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('V',rights_r))=conflict;
  assert public.admin_crm_team(owner_id,owner_sid,save-'R')=conflict;
  foreach invalid in array array[
    'null'::jsonb,'{}','[]','{"permissions":[],"chatgpt":true}',
    '{"permissions":["drafts"],"chatgpt":true}','{"permissions":["admin"],"chatgpt":false}',
    '{"permissions":["sales","sales"],"chatgpt":false}','{"permissions":[null],"chatgpt":false}',
    '{"permissions":["contacts"],"chatgpt":"true"}','{"permissions":["marketing"],"chatgpt":true,"publish":true}'
  ] loop
    assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('R',invalid))=conflict;
  end loop;
  -- Configuring an internal employee before MFA setup confers no live access.
  assert public.admin_crm_team(owner_id,owner_sid,save)=expected;
  assert public.admin_crm_team(owner_id,owner_sid,save)=conflict;
  reset role;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  insert into auth.mfa_factors values(employee_factor,employee,'verified');
  insert into auth.sessions values(employee_sid,employee,employee_factor,'aal1',null,null);
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  update auth.sessions set aal='aal2' where id=employee_sid;
  assert rutherford_crm.team_rights(employee,employee_sid)=jsonb_build_object('revision',1,'R',rights_r,'V',rights_v);
  assert rutherford_mcp.team_scope(employee,employee_sid)
    =jsonb_build_object('revision',1,'companies',jsonb_build_object('R',rights_r->'permissions'));
  assert public.admin_crm_team(employee,employee_sid,list) is null;
  assert public.admin_crm_team(employee,employee_sid,save||'{"revision":1}') is null;
  assert public.admin_crm_scope(employee,employee_sid)=array[]::text[];
  assert not rutherford_mcp.live(employee,employee_sid);
  assert rutherford_mcp.live(owner_id,owner_sid);
  assert (select count(*)=2 and bool_and(actor=owner_id) from rutherford_crm.access);
  assert (select not is_admin from public.profiles where id=employee);
  update auth.sessions set oauth_client_id=gen_random_uuid() where id=employee_sid;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  update auth.sessions set oauth_client_id=null,not_after=now() where id=employee_sid;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  update auth.sessions set not_after=null where id=employee_sid;
  update auth.mfa_factors set status='unverified' where id=employee_factor;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  update auth.mfa_factors set status='verified' where id=employee_factor;
  update auth.users set banned_until=now()+interval '1 hour' where id=employee;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  update auth.users set banned_until=null where id=employee;
  insert into rutherford_crm.access(actor,email,company) values(other_admin,'platform@rutherford.fr','R');
  assert public.admin_crm_team(owner_id,owner_sid,list) is null;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  delete from rutherford_crm.access where actor=other_admin;

  -- Credential rotation and grants on one account cannot affect the owner.
  insert into rutherford_mcp.links(actor,sid) values(owner_id,owner_sid) returning id into admin_link;
  insert into rutherford_mcp.team_links(actor,sid,revision) values(employee,employee_sid,1) returning id into current_link;
  insert into rutherford_mcp.team_links(actor,sid,revision) values(employee,employee_sid,0) returning id into older_link;
  insert into rutherford_mcp.team_credentials(digest,link,kind,expires_at) values
    (repeat('1',64),current_link,'refresh',now()+interval '1 hour'),
    (repeat('2',64),older_link,'refresh',now()+interval '1 hour');
  payload:=public.admin_crm_team(owner_id,owner_sid,list);
  assert payload->'members' @> jsonb_build_array(jsonb_build_object('id',employee,'mfa',true,'connections',1));
  assert public.admin_crm_team(owner_id,owner_sid,ref||'{"action":"disconnect"}')=expected;
  assert (select bool_and(revoked) from rutherford_mcp.team_links where actor=employee);
  assert public.team_mcp_access('refresh',jsonb_build_object('digest',repeat('1',64))) is null;
  assert rutherford_crm.team_rights(employee,employee_sid)=jsonb_build_object('revision',2,'R',rights_r,'V',rights_v);
  insert into rutherford_mcp.team_links(actor,sid,revision) values(employee,employee_sid,2);
  assert public.admin_crm_team(owner_id,owner_sid,save||jsonb_build_object('revision',2,'R',none))=expected;
  assert (select bool_and(revoked) from rutherford_mcp.team_links where actor=employee);
  assert rutherford_mcp.team_scope(employee,employee_sid) is null;
  assert rutherford_crm.team_rights(employee,employee_sid)=jsonb_build_object('revision',3,'R',none,'V',rights_v);
  update auth.users set email='renamed@veoria.fr' where id=employee;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save||'{"revision":3,"email":"renamed@veoria.fr"}')=conflict;
  update public.profiles set account_type='client' where id=employee;
  update auth.users set email='outside@example.org' where id=employee;
  payload:=public.admin_crm_team(owner_id,owner_sid,list);
  assert payload->'members' @> jsonb_build_array(jsonb_build_object('id',employee,'email',work_email,'eligible',false));
  assert payload::text not like '%outside@example.org%';
  assert public.admin_crm_team(owner_id,owner_sid,ref||'{"action":"revoke","revision":3}')=expected;
  update auth.users set email=work_email where id=employee;
  update public.profiles set account_type='team' where id=employee;
  assert rutherford_crm.team_rights(employee,employee_sid) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)=conflict;
  assert (select not revoked from rutherford_mcp.links where id=admin_link);
  payload:=public.admin_crm_team(owner_id,owner_sid,list);
  assert payload->'members' @> jsonb_build_array(jsonb_build_object(
    'id',employee,'revision',4,'connections',0,'R',none,'V',none));
  assert payload->'events' @> jsonb_build_array(jsonb_build_object(
    'action','crm.team.revoke','email',primary_email,'subject',work_email));
  assert (select count(*)=2 from public.admin_audit_log where action='crm.team.save');
  assert (payload->'events')::text not like '%'||employee_sid::text||'%';
  assert payload::text not like '%'||repeat('1',64)||'%';
end $$;
rollback;

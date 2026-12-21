-- Synthetic identities and records on the disposable local cluster only.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  employee uuid:=gen_random_uuid(); staff_sid uuid:=gen_random_uuid(); staff_factor uuid:=gen_random_uuid();
  other_id uuid:=gen_random_uuid(); other_sid uuid:=gen_random_uuid(); other_factor uuid:=gen_random_uuid();
  work_email text:='preview-member@veoria.fr';
  rights_r jsonb:='{"permissions":["sales","contacts","technical"],"chatgpt":false}';
  rights_v jsonb:='{"permissions":["marketing","drafts"],"chatgpt":true}';
  save jsonb:=jsonb_build_object('action','save','id',employee,'email',work_email,'revision',0,
    'R',rights_r,'V',rights_v);
  me jsonb:=jsonb_build_object('action','me','id',employee,'revision',1);
  page jsonb:=me||'{"action":"workspace","brand":"R","module":"sales","offset":0}';
  cmd jsonb;
  result jsonb;
  db_role text;
begin
  assert not exists(select from rutherford_crm.access);
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.admin_crm_preview(uuid,uuid,jsonb)','execute')=(db_role='service_role');
  end loop;
  assert (select prosecdef and proconfig @> array['search_path=""']
    from pg_proc where oid='public.admin_crm_preview(uuid,uuid,jsonb)'::regprocedure);
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(employee,upper(work_email),now()),(other_id,'other@veoria.fr',now());
  insert into public.profiles values(owner_id,'team',true),(employee,'team',false),(other_id,'team',true);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(other_factor,other_id,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),
    (other_sid,other_id,other_factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values
    ('R',now(),'[{"id":42,"o":10,"b":"R","g":5,"s":"open","v":524987,"a":"2026-03-19","u":"2026-03-21",
      "po":"HIDDEN","t":"HIDDEN","notes":99}]','[{"id":10,"name":"Imprimerie Delta","country":"France"}]'),
    ('V',now(),'[{"id":43,"o":10,"b":"V","g":15,"s":"won","po":"HIDDEN"}]',
      '[{"id":10,"name":"HIDDEN","country":"Italy"}]');
  insert into rutherford_crm.marketing_posts(id,company,content) values
    (gen_random_uuid(),'V','{"title":"Test","text":"HIDDEN","channel":"instagram","language":"fr",
      "scheduledAt":null,"mediaUrl":"","track":false}');
  assert public.admin_crm_preview(owner_id,owner_sid,me) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)='{"ok":true}'::jsonb;
  assert public.admin_crm_preview(owner_id,owner_sid,me) is null;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  insert into auth.mfa_factors values(staff_factor,employee,'verified');

  -- The member need not be signed in. Preview must not create that session.
  set local role service_role;
  result:=public.admin_crm_preview(owner_id,owner_sid,me);
  assert result=jsonb_build_object('email',work_email,'revision',1,'R',rights_r,'V',rights_v);
  result:=public.admin_crm_preview(owner_id,owner_sid,page);
  assert result='{"brand":"R","module":"sales","revision":1,"total":1,
    "rows":[{"id":42,"o":10,"name":"Imprimerie Delta","country":"France",
      "g":5,"s":"open","a":"2026-03-19","u":"2026-03-21"}]}'::jsonb;
  assert public.admin_crm_preview(owner_id,owner_sid,page||'{"offset":500}')=
    '{"brand":"R","module":"sales","revision":1,"total":1,"rows":[]}'::jsonb;
  assert public.admin_crm_preview(owner_id,owner_sid,page||'{"brand":"V","module":"marketing"}')=
    '{"brand":"V","module":"marketing","revision":1,"total":1,
      "rows":[{"title":"Test","channel":"instagram","language":"fr","date":"","status":"draft"}]}'::jsonb;
  assert public.admin_crm_preview(null,null,me) is null;
  assert public.admin_crm_preview(owner_id,other_sid,me) is null;
  assert public.admin_crm_preview(other_id,other_sid,page) is null;
  assert public.admin_crm_preview(owner_id,owner_sid,me||jsonb_build_object('id',owner_id)) is null;
  assert public.admin_crm_preview(owner_id,owner_sid,me||jsonb_build_object('id',other_id)) is null;
  foreach cmd in array array[
    null::jsonb,'null','[]','{}',me-'action',me-'revision',me-'id',
    me||'{"id":"malformed"}',me||'{"email":"other@veoria.fr"}',me||'{"revision":"1"}',
    me||'{"revision":-1}',me||'{"revision":0}',me||'{"revision":2}',me||'{"brand":"R"}',
    me||'{"action":"issue"}',me||'{"action":"disconnect"}',me||'{"action":"revoke"}',save,
    me||'{"action":"draft","brand":"V","title":"No","text":"No","channel":"linkedin","language":"fr"}',
    page-'brand',page-'module',page-'offset',page-'id',page-'revision',
    page||'{"brand":"V"}',page||'{"module":"marketing"}',page||'{"module":"orders"}',
    page||'{"brand":"V","module":"technical"}',page||'{"brand":"V","module":"drafts"}',
    page||'{"brand":"A"}',page||'{"offset":100500}',page||'{"offset":"0"}',page||'{"offset":1}',
    page||'{"action":"search"}',page||'{"fields":["t","v"]}',page||jsonb_build_object('session_id',owner_sid)
  ] loop
    assert public.admin_crm_preview(owner_id,owner_sid,cmd) is null, cmd::text;
  end loop;
  reset role;
  assert not exists(select from auth.sessions where user_id=employee);
  assert not exists(select from rutherford_mcp.team_links);
  assert not exists(select from rutherford_mcp.team_credentials);
  assert (select count(*)=1 from rutherford_crm.marketing_posts);
  assert (select count(*)=4 and bool_and(actor_id=owner_id and target_id=employee::text
    and target_type='crm_team' and actor_email is null
    and metadata-array['view','brand','module','offset','revision']='{}'::jsonb
    and metadata::text !~* 'HIDDEN|@|Imprimerie|524987')
    from public.admin_audit_log where action='crm.team.preview');
  assert not exists(select from public.admin_audit_log where actor_id=employee);

  -- When a real employee session exists, both views use exactly the same projection.
  insert into auth.sessions values(staff_sid,employee,staff_factor,'aal2',null,null);
  assert public.admin_crm_preview(employee,staff_sid,me) is null;
  assert public.admin_crm_preview(employee,staff_sid,page||jsonb_build_object('id',other_id)) is null;
  assert result=public.team_crm_workspace(employee,staff_sid,page-'id');
  assert public.team_crm_workspace(employee,staff_sid,page) is null;
  update auth.sessions set aal='aal1' where id=owner_sid;
  assert public.admin_crm_preview(owner_id,owner_sid,me) is null;
  update auth.sessions set aal='aal2',oauth_client_id=gen_random_uuid() where id=owner_sid;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  update auth.sessions set oauth_client_id=null,not_after=now() where id=owner_sid;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  update auth.sessions set not_after=null where id=owner_sid;
  update public.profiles set is_admin=false where id=owner_id;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  update public.profiles set is_admin=true where id=owner_id;
  insert into rutherford_crm.access(actor,email,company) values(other_id,'other@veoria.fr','R');
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  delete from rutherford_crm.access where actor=other_id;
  delete from rutherford_crm.access where company='V';
  assert public.admin_crm_preview(owner_id,owner_sid,me) is null;
  insert into rutherford_crm.access(actor,email,company) values(owner_id,'owner@rutherford.fr','V');
  update auth.mfa_factors set status='unverified' where id=staff_factor;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  update auth.mfa_factors set status='verified' where id=staff_factor;
  update auth.users set email='renamed@veoria.fr' where id=employee;
  assert public.admin_crm_preview(owner_id,owner_sid,me) is null;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  update auth.users set email=work_email,banned_until=now()+interval '1 hour' where id=employee;
  assert public.admin_crm_preview(owner_id,owner_sid,page) is null;
  update auth.users set banned_until=null where id=employee;
  assert public.admin_crm_team(owner_id,owner_sid,save||'{"revision":1}')='{"ok":true}'::jsonb;
  assert public.admin_crm_preview(owner_id,owner_sid,me) is null;
  assert public.admin_crm_preview(owner_id,owner_sid,page||'{"offset":500}') is null;
  assert public.admin_crm_preview(owner_id,owner_sid,page||'{"revision":2}')=result||'{"revision":2}';
  assert public.admin_crm_team(owner_id,owner_sid,me||'{"action":"revoke","revision":2}')='{"ok":true}'::jsonb;
  assert public.admin_crm_preview(owner_id,owner_sid,page||'{"revision":3}') is null;
  assert public.admin_crm_preview(owner_id,owner_sid,me||'{"revision":3}') is null;
end $$;
rollback;

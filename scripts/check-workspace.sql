-- Disposable socket-only fixtures. Distinct scopes on the same actor and
-- deliberately conflicting records test projection before the API boundary.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  save jsonb:=jsonb_build_object('action','save','id',who,'email','member@veoria.fr','revision',0,
    'R','{"permissions":["sales","contacts","orders","technical","marketing"],"chatgpt":false}'::jsonb,
    'V','{"permissions":["orders"],"chatgpt":true}'::jsonb);
  base jsonb:='{"brand":"R","action":"workspace","revision":1,"offset":0}';
  cmd jsonb;
  result jsonb;
  area text;
  db_role text;
  content jsonb:='{"title":"Test","text":"HIDDEN caption","channel":"instagram","language":"fr",
    "scheduledAt":"2026-03-30T23:00:00Z","mediaUrl":"https://hidden.invalid/video.mp4","track":false}';
begin
  assert not exists(select from rutherford_crm.access);
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.team_crm_workspace(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert not has_function_privilege(db_role,'rutherford_crm.workspace_page(text,text,integer)','execute');
  end loop;
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(who,'member@veoria.fr',now());
  insert into public.profiles values(owner_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');

  insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values
    ('R',now(),'[
      {"id":35,"o":10,"b":"R","g":5,"s":"open","v":524987,"a":"2026-01-03","u":"2026-03-21","po":"HIDDEN","t":"HIDDEN"},
      {"id":36,"o":10,"b":"R","g":13,"s":"won","v":524987,"a":"2025-03-01","u":"2026-03-18","w":"2026-03-17","po":"PO-35-A","t":"Spain - HIDDEN","titleCountry":"Espagne"},
      {"id":37,"o":10,"b":"V","g":15,"s":"won","po":"FOREIGN"},
      {"id":38,"o":null,"b":"R","g":2,"s":"lost","t":"Italy - HIDDEN","titleCountry":"Italie"}
    ]','[{"id":10,"name":"Imprimerie Delta","country":"France","email":"HIDDEN@example.org"}]'),
    ('V',now(),'[{"id":43,"o":10,"b":"V","g":15,"s":"won","w":"2026-03-05","po":"VEORIA_ONLY"}]',
      '[{"id":10,"name":"VEORIA_ONLY","country":"Italy"}]');
  insert into rutherford_crm.contacts(company,person,data) values
    ('R',11,'{"id":11,"name":"Sam HIDDEN@example.org","phone":"1234567890","job":"Pressier +33 6 12 34 56 78",
      "country":"France","orgId":10,"orgName":"Delta https://files.invalid/HIDDEN","email":"HIDDEN@example.org",
      "linkedin":"HIDDEN","kind":"client","eligible":false}'),
    ('V',11,'{"id":11,"name":"VEORIA_ONLY","orgName":"VEORIA_ONLY","kind":"partner","eligible":false}'),
    ('U',12,'{"id":12,"name":"HIDDEN unassigned","kind":"unknown","eligible":false}');
  insert into rutherford_crm.contacts(company,person,data)
    select 'R',i,jsonb_build_object('id',i,'name','Batch '||i,'kind','prospect','eligible',false)
      from generate_series(100,599) i;
  insert into public.reseller_activity(key,gid,ref,company,country,machine,snapshot,validated,excluded,press) values
    ('cv:90','90',90,'Imprimerie Delta','FR','Earlier','2026-01-19','2026-01-10',false,
       '{"model":"Komori 40","units":6,"format":"B1","serial":"HIDDEN"}'),
    ('cv:91','91',91,'HIDDEN obsolete','FR','Deleted','2026-01-19','2026-01-11',false,null),
    ('cv:92','92',92,'HIDDEN excluded','FR','Excluded','2026-01-19','2026-01-12',true,null),
    ('cv:93','93',93,'Imprimerie Delta','FR','Legacy','2026-01-19','2026-01-13',false,
       '{"model":"Legacy","units":16,"format":"B0","serial":"HIDDEN serial"}'),
    ('cv:94','94',94,'Different company','FR','New CV','2026-01-19','2026-01-14',false,
       '{"model":"New CV","units":4,"format":"B1"}'),
    ('cv:95','95',95,'Atelier Lille','FR','Earlier','2026-01-19','2026-01-15',false,
       '{"model":"Different model","units":4,"format":"B1"}'),
    ('cv:96','96',96,'Atelier Lille','FR','Legacy','2026-01-19','2026-01-16',false,
       '{"model":"Legacy","units":17,"format":"HIDDEN"}'),
    ('cv:97','97',97,'Atelier Lille','FR','Legacy','2026-01-19','2026-01-17',false,
       '{"model":"Legacy","units":8,"configuration":"conflict","format":"B2"}');
  insert into public.reseller_activity(key,gid,company,country,machine,snapshot,ticket,domain)
    values('ticket:15','15','Atelier Bordeaux','FR','Support 5','2026-01-19','2026-01-08','HIDDEN');
  insert into public.console_validations(id,pipedrive_deal_id,company,country,machine,status,created_at,deleted_at) values
    (gen_random_uuid(),90,'Imprimerie Delta','FR','Komori 40','can_be_connected','2026-02-02T23:15:00Z',null),
    (gen_random_uuid(),91,'HIDDEN older CV','FR','Old','submitted','2026-02-01T10:00:00Z',null),
    (gen_random_uuid(),91,'HIDDEN deleted CV','FR','New','submitted','2026-02-03T10:00:00Z',now()),
    (gen_random_uuid(),92,'HIDDEN excluded','FR','Excluded','submitted','2026-02-05T10:00:00Z',null),
    (gen_random_uuid(),94,'Atelier Lille','FR','New CV','rejected','2026-02-07T10:00:00Z',null),
    (gen_random_uuid(),95,'Atelier Lille','FR','Latest','submitted','2026-02-08T10:00:00Z',null);
  insert into rutherford_crm.marketing_posts(id,company,content,status) values
    (gen_random_uuid(),'R',content,'scheduled'),
    (gen_random_uuid(),'R',content||'{"title":"HIDDEN archived"}','cancelled'),
    (gen_random_uuid(),'V',content||'{"title":"VEORIA_ONLY"}','draft');

  set local role service_role;
  cmd:=base||'{"module":"sales"}';
  assert public.team_crm_workspace(who,sid,cmd) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)='{"ok":true}'::jsonb;
  assert public.team_crm_workspace(who,owner_sid,cmd) is null;
  assert public.team_crm_workspace(null,null,cmd) is null;
  assert public.team_crm_workspace(who,sid,cmd-'offset') is null;
  assert public.team_crm_workspace(who,sid,cmd-'revision') is null;
  assert public.team_crm_workspace(who,sid,cmd||'{"revision":0}') is null;
  assert public.team_crm_workspace(who,sid,cmd||'{"offset":100500}') is null;
  assert public.team_crm_workspace(who,sid,cmd||'{"offset":20}') is null;
  assert public.team_crm_workspace(who,sid,cmd||'{"brand":"A"}') is null;
  assert public.team_crm_workspace(who,sid,cmd||'{"module":"drafts"}') is null;
  assert public.team_crm_workspace(who,sid,cmd||'{"include":"amount"}') is null;
  assert public.team_crm_web(who,sid,cmd) is null;
  assert public.team_mcp_tool('workspace',jsonb_build_object('actor',who,'request',cmd)) is null;
  foreach area in array array['sales','orders','contacts','technical','marketing'] loop
    cmd:=base||jsonb_build_object('module',area);
    result:=public.team_crm_workspace(who,sid,cmd);
    assert result->>'total'=(case area when 'sales' then '3' when 'contacts' then '501'
      when 'technical' then '7' else '1' end), area;
    assert result @> (cmd-array['action','offset']), area;
    assert result::text !~* 'HIDDEN|VEORIA_ONLY|FOREIGN|524987|1234567890|files\.invalid|example\.org|12 34 56 78', area;
    if area<>'orders' then
      assert public.team_crm_workspace(who,sid,cmd||'{"brand":"V"}') is null, area;
    end if;
    if area='sales' then
      assert result->'rows'->0='{"id":35,"o":10,"name":"Imprimerie Delta","country":"France",
        "g":5,"s":"open","a":"2026-01-03","u":"2026-03-21"}'::jsonb;
      assert result->'rows'->2 @> '{"id":38,"o":null,"name":"","s":"lost","a":"","country":"Italie","orgCountry":""}';
      assert result::text not like '%PO-35-A%';
    elsif area='orders' then
      assert result->'rows'->0='{"id":36,"o":10,"name":"Imprimerie Delta","country":"Espagne","orgCountry":"France",
        "po":"PO-35-A","w":"2026-03-17"}'::jsonb;
      assert public.team_crm_workspace(who,sid,cmd||'{"brand":"V"}')->'rows'=
        '[{"id":43,"o":10,"name":"VEORIA_ONLY","country":"Italy","po":"VEORIA_ONLY","w":"2026-03-05"}]'::jsonb;
    elsif area='contacts' then
      assert jsonb_array_length(result->'rows')=500;
      assert result->'rows'->0 @> '{"orgId":10,"kind":"client","country":"France"}';
      assert result->'rows'->499->>'name'='Batch 598';
      result:=public.team_crm_workspace(who,sid,cmd||'{"offset":500}');
      assert result->'rows'='[{"name":"Batch 599","orgId":null,"orgName":"","country":"","job":"","kind":"prospect"}]'::jsonb;
      assert public.team_crm_workspace(who,sid,cmd||'{"offset":1000}')->'rows'='[]'::jsonb;
    elsif area='technical' then
      assert result->'rows' @> '[
        {"machine":"Komori 40","date":"2026-02-03","state":"Éligible","ref":"90","units":6,"format":"B1"},
        {"machine":"New CV","state":"Non éligible","units":null,"format":null},
        {"state":"Support","ref":"","units":null,"format":null},
        {"machine":"Legacy","ref":"93","units":16,"format":"B0"},
        {"machine":"Latest","ref":"95","units":null,"format":null},
        {"ref":"96","units":null,"format":null},
        {"ref":"97","units":null,"format":"B2"}]';
    else
      assert result->'rows'='[{"title":"Test","date":"2026-03-31","status":"scheduled",
        "channel":"instagram","language":"fr"}]'::jsonb;
    end if;
  end loop;
  assert public.admin_crm_team(owner_id,owner_sid,save||'{"revision":1}')='{"ok":true}'::jsonb;
  assert public.team_crm_workspace(who,sid,base||'{"module":"contacts","offset":500}') is null;
  assert public.admin_crm_team(owner_id,owner_sid,
    jsonb_build_object('action','revoke','id',who,'revision',2))='{"ok":true}'::jsonb;
  assert public.team_crm_workspace(who,sid,base||'{"module":"contacts","offset":500,"revision":3}') is null;
  reset role;
  assert (select count(*)=8 from public.admin_audit_log where actor_id=who and action='crm.team.web');
  assert not exists(select from public.admin_audit_log where actor_id=who and metadata::text ilike '%hidden%');
  assert (select count(distinct actor)=1 from rutherford_crm.access);
end $$;
rollback;

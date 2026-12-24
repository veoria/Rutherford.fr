-- Synthetic, socket-only test. Exercise the service RPC on actual projections.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  employee text:='fixture@veoria.fr';
  grant_r jsonb:='{"permissions":["sales","contacts","orders","technical","marketing"],"chatgpt":false}';
  grant_v jsonb:='{"permissions":["marketing","drafts"],"chatgpt":false}';
  save jsonb:=jsonb_build_object('action','save','id',who,'email',employee,'revision',0,'R',grant_r,'V',grant_v);
  search_r jsonb:='{"action":"search","brand":"R"}';
  search_v jsonb:='{"action":"search","brand":"V"}';
  draft_id uuid:=gen_random_uuid();
  draft jsonb:=jsonb_build_object('id',draft_id,'brand','V','action','draft','channel','linkedin',
    'title','Atelier VEORIA','text','PRIVATE draft caption','language','fr');
  result jsonb;
  cmd jsonb;
  area text;
  db_role text;
  media jsonb:='{"title":"Titre","text":"PRIVATE caption","channel":"instagram","language":"en",
    "scheduledAt":"2026-03-30T23:00:00Z","mediaUrl":"https://private.invalid/video.mp4","track":false}';
begin
  assert not exists(select from rutherford_crm.access);
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.team_crm_web(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert not has_function_privilege(db_role,'rutherford_crm.team_rows(text,text)','execute');
    assert not has_function_privilege(db_role,'rutherford_crm.team_run(uuid,uuid,jsonb,boolean)','execute');
  end loop;
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(who,employee,now());
  insert into public.profiles values(owner_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');

  -- A shared organisation and a shared person have different data by company.
  insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values
    ('R',now(),'[
      {"id":35,"o":10,"b":"R","g":5,"s":"open","v":524987,"u":"2026-03-21","po":"PRIVATE-OPEN","t":"PRIVATE notes"},
      {"id":36,"o":10,"b":"R","g":13,"s":"won","v":524987,"u":"2026-03-18","w":"2026-03-17","po":"PO-35-A","t":"Spain - PRIVATE","titleCountry":"Espagne"},
      {"id":37,"o":10,"b":"V","g":15,"s":"won","po":"FOREIGN"}
    ]','[{"id":10,"name":"Imprimerie Delta","country":"France","email":"PRIVATE@example.org"}]'),
    ('V',now(),'[{"id":43,"o":10,"b":"V","g":15,"s":"won","u":"2026-03-05","po":"VEORIA_ONLY"}]',
      '[{"id":10,"name":"VEORIA_ONLY","country":"Italy"}]');
  insert into rutherford_crm.contacts(company,person,data) values
    ('R',11,'{"id":11,"name":"Sam PRIVATE@example.org","phone":"1234567890","job":"Pressier +33 6 12 34 56 78",
      "country":"France","orgName":"Delta https://files.invalid/PRIVATE","email":"PRIVATE@example.org",
      "linkedin":"PRIVATE","kind":"client","eligible":false}'),
    ('V',11,'{"id":11,"name":"VEORIA_ONLY","orgName":"VEORIA_ONLY","kind":"partner","eligible":false}'),
    ('U',12,'{"id":12,"name":"PRIVATE unassigned","kind":"unknown","eligible":false}');
  insert into rutherford_crm.contacts(company,person,data)
    select 'R',i,jsonb_build_object('id',i,'name','Batch '||i,'kind','prospect','eligible',false)
      from generate_series(100,120) i;
  insert into public.reseller_activity(key,gid,ref,company,country,machine,snapshot,validated,excluded,press) values
    ('cv:90','90',90,'PRIVATE obsolete','FR','Earlier','2026-01-19','2026-01-10',false,null),
    ('cv:91','91',91,'PRIVATE obsolete','FR','Deleted','2026-01-19','2026-01-11',false,null),
    ('cv:92','92',92,'PRIVATE excluded','FR','Excluded','2026-01-19','2026-01-12',true,null),
    ('cv:93','93',93,'Imprimerie Delta','FR','Legacy','2026-01-19','2026-01-13',false,
      '{"model":"Legacy","serial":"PRIVATE serial"}');
  insert into public.reseller_activity(key,gid,company,country,machine,snapshot,ticket,domain)
    values('ticket:15','15','Atelier Bordeaux','FR','Support 5','2026-01-19','2026-01-08','PRIVATE');
  insert into public.console_validations(id,pipedrive_deal_id,company,country,machine,status,created_at,deleted_at) values
    (gen_random_uuid(),90,'Imprimerie Delta','FR','Komori 40','can_be_connected','2026-02-02T23:15:00Z',null),
    (gen_random_uuid(),91,'PRIVATE older CV','FR','Old','submitted','2026-02-01T10:00:00Z',null),
    (gen_random_uuid(),91,'PRIVATE deleted CV','FR','New','submitted','2026-02-03T10:00:00Z',now()),
    (gen_random_uuid(),92,'PRIVATE excluded','FR','Excluded','submitted','2026-02-05T10:00:00Z',null),
    (gen_random_uuid(),94,'Atelier Lille','FR','New CV','rejected','2026-02-07T10:00:00Z',null);
  insert into rutherford_crm.marketing_posts(id,company,content,status) values
    (gen_random_uuid(),'R',media||'{"title":"Quadrichromie"}','scheduled'),
    (gen_random_uuid(),'R',media||'{"title":"PRIVATE archived"}','cancelled'),
    (gen_random_uuid(),'V',media||'{"title":"VEORIA_ONLY"}','draft');

  set local role service_role;
  assert public.team_crm_web(who,sid,'{"action":"me"}') is null;
  assert public.team_crm_web(who,sid,draft) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)='{"ok":true}'::jsonb;
  assert public.team_crm_web(who,sid,'{"action":"me"}')=jsonb_build_object('revision',1,'R',grant_r,'V',grant_v);
  assert public.team_crm_web(who,owner_sid,'{"action":"me"}') is null;
  assert public.team_crm_web(who,sid,'{"action":"search","brand":"A","module":"sales"}') is null;
  assert public.team_crm_web(who,sid,'{"action":"search","brand":"R","module":"admin"}') is null;
  foreach area in array array['sales','orders','contacts','technical','marketing'] loop
    cmd:=search_r||jsonb_build_object('module',area);
    result:=public.team_crm_web(who,sid,cmd);
    assert result->>'total'=(case area when 'sales' then '2' when 'contacts' then '22'
      when 'technical' then '4' else '1' end), area;
    assert result::text !~* 'PRIVATE|VEORIA_ONLY|FOREIGN|524987|1234567890|files\.invalid|example\.org|12 34 56 78', area;
    assert not exists(select from jsonb_array_elements(result->'rows') p
      where p-array['title','subtitle','detail','date','state']<>'{}'::jsonb), area;
    assert public.team_crm_web(who,sid,cmd||'{"query":"PRIVATE"}')='{"total":0,"rows":[]}'::jsonb, area;
    assert public.team_crm_web(who,sid,cmd||'{"query":"VEORIA_ONLY"}')->>'total'='0', area;
    if area<>'marketing' then
      assert public.team_crm_web(who,sid,search_v||jsonb_build_object('module',area)) is null, area;
    end if;
    if area in ('sales','orders') then
      assert public.team_crm_web(who,sid,cmd||'{"query":"Espagne"}')->'rows' @> '[{"subtitle":"Espagne · #36"}]';
    end if;
    if area='sales' then
      assert result->'rows'->0 @> '{"title":"Imprimerie Delta","detail":"Négociation","state":"Ouverte","date":"2026-03-21"}';
      assert public.team_crm_web(who,sid,cmd||'{"query":"PO-35-A"}')->>'total'='0';
      assert public.team_crm_web(who,sid,cmd||'{"query":"  dELtA  "}')->>'total'='2';
    elsif area='orders' then
      assert result->'rows'->0 @> '{"detail":"PO-35-A","date":"2026-03-17","state":"Gagnée"}';
    elsif area='contacts' then
      assert jsonb_array_length(result->'rows')=20;
      assert public.team_crm_web(who,sid,cmd||'{"offset":10}') is null;
      assert public.team_crm_web(who,sid,cmd||'{"query":"%"}')->>'total'='0';
      assert public.team_crm_web(who,sid,cmd||'{"query":"12 34 56 78"}')->>'total'='0';
      assert public.team_crm_web(who,sid,cmd||'{"query":"Sam"}')->>'total'='1';
      result:=public.team_crm_web(who,sid,cmd||'{"offset":20}');
      assert jsonb_array_length(result->'rows')=2;
      assert result::text !~* 'PRIVATE|example\.org|12 34 56 78|files\.invalid';
    elsif area='technical' then
      assert result->'rows' @> '[{"subtitle":"Komori 40","date":"2026-02-03","state":"Éligible"},
        {"subtitle":"New CV","state":"Non éligible"},{"state":"Support"},{"subtitle":"Legacy"}]';
      assert public.team_crm_web(who,sid,cmd||'{"query":"#91"}')->>'total'='0';
    else
      assert result->'rows'->0 @> '{"title":"Quadrichromie","date":"2026-03-31","state":"Programmée"}';
      assert public.team_crm_web(who,sid,search_v||'{"module":"marketing"}')->'rows'->0->>'title'='VEORIA_ONLY';
    end if;
  end loop;

  -- Sole permission to append a draft. No update, scheduling or publication.
  assert public.team_crm_web(who,sid,draft||'{"brand":"R"}') is null;
  assert public.team_crm_web(who,sid,draft||'{"action":"schedule"}') is null;
  assert public.team_crm_web(who,sid,draft||'{"status":"published"}') is null;
  assert public.team_crm_web(who,sid,draft||'{"mediaUrl":"https://dummy.invalid"}') is null;
  assert public.team_crm_web(who,sid,draft||'{"action":"approve"}') is null;
  foreach area in array array['id','title','text','channel','language'] loop
    assert public.team_crm_web(who,sid,draft-area) is null, area;
    assert public.team_crm_web(who,sid,draft||jsonb_build_object(area,null)) is null, area;
    assert public.team_crm_web(who,sid,draft||jsonb_build_object(area,42)) is null, area;
  end loop;
  foreach cmd in array array[
    '{"id":"00000000-0000-0000-0000-000000000000"}'::jsonb,'{"channel":"email"}','{"language":"xx"}',
    '{"title":"\u2000\u00A0"}','{"text":" \t\n"}','{"title":"Two\nlines"}','{"text":"A\u000BB"}',
    '{"title":"A\u202EB"}','{"text":"A\u2066B"}','{"text":["content"]}',
    jsonb_build_object('title',repeat('a',101)),jsonb_build_object('text',repeat('b',5001)),
    jsonb_build_object('title',repeat('a',99)||'🌍'),jsonb_build_object('text',repeat('b',4999)||'🌍')
  ] loop
    assert public.team_crm_web(who,sid,draft||cmd) is null, left(cmd::text,40);
  end loop;
  assert public.team_crm_web(who,sid,draft||
    '{"title":"\u2000Atelier VEORIA \t","text":"\nPRIVATE draft\ncaption 🌍\u00A0"}')='{"ok":true}'::jsonb;
  assert public.team_crm_web(who,sid,draft||jsonb_build_object(
    'title',repeat('é',98)||'🌍','text',repeat('a',4998)||'🌍'))='{"conflict":true}'::jsonb;
  assert public.team_crm_web(who,sid,draft||'{"title":"Replacement"}')='{"conflict":true}'::jsonb;
  assert public.team_crm_web(who,sid,search_v||'{"module":"marketing","query":"atelier"}')->>'total'='1';
  assert public.team_crm_web(who,sid,search_v||'{"module":"marketing","query":"PRIVATE"}')->>'total'='0';
  assert public.admin_crm_marketing(who,sid,'{"brand":"V","action":"list"}') is null;
  assert public.admin_crm_team(owner_id,owner_sid,
    jsonb_build_object('action','revoke','id',who,'revision',1))='{"ok":true}'::jsonb;
  assert public.team_crm_web(who,sid,search_r||'{"module":"contacts"}') is null;
  assert public.team_crm_web(who,sid,draft||jsonb_build_object('id',gen_random_uuid())) is null;
  reset role;
  assert (select company='V' and status='draft' and approved_at is null and provider_id is null and
    content @> '{"title":"Atelier VEORIA","text":"PRIVATE draft\ncaption 🌍","track":false,"mediaUrl":"","scheduledAt":null}'
    from rutherford_crm.marketing_posts where id=draft_id);
  assert (select count(*)=1 from public.admin_audit_log where actor_id=who and action='crm.team.draft');
  assert not exists(select from public.admin_audit_log where actor_id=who and metadata::text ilike '%private%');
end $$;
rollback;

-- Socket-only fixtures, isolated from the other CRM tests.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); owner_sid uuid:=gen_random_uuid(); owner_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  peer uuid:=gen_random_uuid(); peer_sid uuid:=gen_random_uuid(); peer_factor uuid:=gen_random_uuid();
  sales jsonb:='{"permissions":["sales"],"chatgpt":false}';
  extended jsonb:='{"permissions":["sales","technical","orders"],"chatgpt":false}';
  save jsonb:=jsonb_build_object('action','save','id',who,'email','first@veoria.fr','revision',0,'R',sales,
    'V','{"permissions":["marketing"],"chatgpt":true}'::jsonb);
  overview jsonb:='{"brand":"R","action":"overview","revision":1}';
  daily jsonb:='{"brand":"R","action":"day","revision":1}';
  task jsonb:='{"brand":"R","action":"dayStatus","revision":1,"deal":101,"agent":"sales","state":"done"}';
  preview jsonb:=jsonb_build_object('id',who);
  ok jsonb:='{"ok":true}';
  expect_r jsonb:='{"brand":"R","revision":1,"asOf":"2026-03-19T23:00:00.000Z",
    "closed":[{"id":102,"w":"2026-03-10","l":""},{"id":103,"w":"","l":"2026-03-12"}],
    "shared":[],"orgCounts":null}';
  response jsonb;
  invalid jsonb;
  db_role text;
  source jsonb;
begin
  assert not exists(select from rutherford_crm.access);
  foreach db_role in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(db_role,'public.team_crm_dashboard(uuid,uuid,jsonb)','execute')=(db_role='service_role');
    assert not has_table_privilege(db_role,'rutherford_crm.day_actions','select,insert,update,delete');
  end loop;
  assert (select prosecdef and proconfig @> array['search_path=""']
    from pg_proc where oid='public.team_crm_dashboard(uuid,uuid,jsonb)'::regprocedure);
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'owner@rutherford.fr',now()),(who,'first@veoria.fr',now()),(peer,'second@rutherford.fr',now());
  insert into public.profiles values(owner_id,'team',true),(who,'team',false),(peer,'team',false);
  insert into auth.mfa_factors values(owner_factor,owner_id,'verified'),(factor,who,'verified'),(peer_factor,peer,'verified');
  insert into auth.sessions values(owner_sid,owner_id,owner_factor,'aal2',null,null),
    (sid,who,factor,'aal2',null,null),(peer_sid,peer,peer_factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (owner_id,'owner@rutherford.fr','R'),(owner_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values
    ('R','2026-03-20T00:00:00+01:00','[
      {"id":101,"b":"R","s":"open","o":71,"g":5,"a":"2026-02-01","u":"2026-03-15","v":524987,"po":"HIDDEN",
       "due":"2026-03-18","todo":1,"t":"HIDDEN title","notes":"HIDDEN"},
      {"id":102,"b":"R","s":"won","o":71,"g":13,"a":"2026-02-02","u":"2026-03-15","w":"2026-03-10","l":"HIDDEN"},
      {"id":103,"b":"R","s":"lost","o":72,"g":4,"w":"HIDDEN","l":"2026-03-12"},
      {"id":104,"b":"V","s":"won","o":85,"g":18,"w":"HIDDEN"},
      {"id":105,"b":"R","s":"open","o":null,"g":4,"a":"2026-02-03","u":"2026-03-15"},
      {"id":106,"b":"R","s":"open","o":72,"g":4,"a":"2026-02-03","u":"2026-03-15"},
      {"id":107,"b":"R","s":"open","o":72,"g":4,"a":"2026-02-03","u":"2026-03-15"}
    ]','[{"id":71,"name":"Atelier HIDDEN@example.org"},{"id":72,"name":"Autre"}]'),
    ('V','2026-03-18T18:00:00Z','[
      {"id":101,"b":"V","s":"open","o":71,"g":15,"a":"2026-01-03","u":"2026-03-05"},
      {"id":202,"b":"V","s":"won","o":85,"g":18,"a":"2026-01-05","u":"2026-03-10","w":"2026-03-09"},
      {"id":203,"b":"V","s":"lost","o":86,"g":16,"l":"2026-03-06"},
      {"id":204,"b":"R","s":"open","o":72,"g":5}
    ]','[{"id":71,"name":"Other business"},{"id":85,"name":"Other site"},{"id":86,"name":"Second site"}]');
  insert into rutherford_crm.deal_networks(company,deal,revision,editor)
    values('R',101,1,owner_id),('V',101,1,owner_id);
  insert into rutherford_crm.deal_parties values
    ('R',101,'end','org',71),('R',101,'end','person',778899),('V',101,'direct','org',71);
  insert into rutherford_crm.org_channels values('R',71,'{"role":"distributor","distributor":"HIDDEN channel"}');
  insert into public.reseller_activity(key,gid,ref,company,country,machine,snapshot,validated,excluded,eligibility)
    select 'cv:'||n,n::text,n,'HIDDEN','FR','HIDDEN','2026-03-13','2026-01-03',n=106,'rejected'
      from unnest(array[101,102,105,106]) n;
  insert into public.console_validations(id,pipedrive_deal_id,status,created_at,deleted_at) values
    (gen_random_uuid(),101,'can_be_connected','2026-03-10T23:30:00Z',null),
    (gen_random_uuid(),105,'can_be_connected','2026-02-08T10:00:00Z',null),
    (gen_random_uuid(),105,'submitted','2026-02-09T10:00:00Z',now()),
    (gen_random_uuid(),106,'can_be_connected','2026-02-13T10:00:00Z',null),
    (gen_random_uuid(),107,'submitted','2026-02-12T10:00:00Z',null);
  insert into rutherford_crm.day_actions values('R',101,'sales',owner_id,'done',current_date,'admin-only');
  select jsonb_agg(to_jsonb(s) order by company) into source from rutherford_crm.snapshots s;
  set local role service_role;
  assert public.team_crm_dashboard(who,sid,daily) is null;
  assert public.admin_crm_team(owner_id,owner_sid,save)=ok;
  assert public.admin_crm_team(owner_id,owner_sid,
    save||jsonb_build_object('id',peer,'email','second@rutherford.fr','R',extended,'V',sales))=ok;

  -- Both sales grants are required even to learn overlap counts.
  assert public.team_crm_dashboard(who,sid,overview)=expect_r;
  assert public.team_crm_dashboard(owner_id,owner_sid,overview||preview)=expect_r;
  assert public.team_crm_dashboard(peer,peer_sid,overview)=
    expect_r||'{"orgCounts":{"R":2,"V":3},"shared":[71]}';
  assert public.team_crm_dashboard(peer,peer_sid,overview||'{"brand":"V"}')=
    '{"brand":"V","revision":1,"asOf":"2026-03-18T18:00:00.000Z","shared":[71],"orgCounts":{"R":2,"V":3},
      "closed":[{"id":202,"w":"2026-03-09","l":""},{"id":203,"w":"","l":"2026-03-06"}]}'::jsonb;
  response:=public.team_crm_dashboard(who,sid,daily);
  assert response @> '{"brand":"R","revision":1,"asOf":"2026-03-19T23:00:00.000Z","actions":{}}';
  assert jsonb_array_length(response->'deals')=5 and response->'actions'='{}'::jsonb;
  assert response->'deals'->0='{"id":101,"b":"R","s":"open","g":5,"o":71,"a":"2026-02-01","u":"2026-03-15",
    "w":"","orgName":"Atelier …","todo":1,"due":"2026-03-18","po":"","val":"","elig":"",
    "roles":["end"],"partnerHint":"partner"}'::jsonb;
  assert response::text !~* 'HIDDEN|Other business|524987|778899|example.org|@|technical|notes';
  assert not exists(select from jsonb_array_elements(response->'deals') d
    where d->>'val'<>'' or d->>'elig'<>'' or d->>'po'<>'' or d->>'b'<>'R');
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview)=response;
  response:=public.team_crm_dashboard(peer,peer_sid,daily);
  assert response::text !~* 'HIDDEN|Other business|524987|778899|example.org|@|technical|notes';
  assert response->'deals' @> '[
      {"id":101,"val":"2026-03-11","elig":"eligible","po":"yes"},
      {"id":102,"val":"2026-01-03","elig":"rejected","w":"2026-03-10"},
      {"id":105,"val":"","elig":""},{"id":106,"val":"","elig":""},
      {"id":107,"val":"2026-02-12","elig":"review"}
    ]';
  response:=public.team_crm_dashboard(peer,peer_sid,daily||'{"brand":"V"}');
  assert jsonb_array_length(response->'deals')=2;
  assert response->'deals'->0 @> '{"id":101,"orgName":"Other business","val":"","elig":"","po":"",
    "roles":["direct"],"partnerHint":""}';
  assert public.team_crm_dashboard(null,null,daily) is null;
  assert public.team_crm_dashboard(who,peer_sid,daily) is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,task) is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,task||preview) is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview||'{"brand":"V"}') is null;
  assert public.team_crm_dashboard(peer,peer_sid,daily||preview) is null;
  foreach invalid in array array[
    null::jsonb,'{}','[]',overview-'revision',overview||'{"brand":"A"}',overview||'{"revision":"1"}',
    overview||'{"id":null}',overview||'{"id":"invalid"}',overview||'{"revision":2}',
    overview||'{"brand":"V"}',daily||'{"brand":"V"}',task||'{"brand":"V"}',
    daily||'{"action":"admin"}',daily||'{"agent":"sales"}',daily||'{"revision":0}',
    task-'agent',task-'deal',task||'{"agent":"campaigns"}',task||'{"state":"publish"}',
    task||'{"deal":103}',task||'{"deal":104}',task||'{"deal":202}',task||'{"deal":"101"}',
    task||'{"deal":-100}',task||'{"deal":9007199254740992}',task||'{"memo":"HIDDEN"}',
    task||'{"revision":2}',task||preview
  ] loop
    assert public.team_crm_dashboard(who,sid,invalid) is null, invalid::text;
  end loop;

  -- The member owns the status, even for an ID shared across brands.
  assert public.team_crm_dashboard(who,sid,task)=ok;
  assert public.team_crm_dashboard(who,sid,task||'{"deal":102,"agent":"network","state":"later"}')=ok;
  assert public.team_crm_dashboard(who,sid,daily)->'actions'='{"sales:101":"done","network:102":"later"}'::jsonb;
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview)->'actions'=
    '{"sales:101":"done","network:102":"later"}'::jsonb;
  assert public.team_crm_dashboard(peer,peer_sid,daily)->'actions'='{}'::jsonb;
  assert public.team_crm_dashboard(peer,peer_sid,task||'{"brand":"V"}')=ok;
  assert public.team_crm_dashboard(peer,peer_sid,daily)->'actions'='{}'::jsonb;
  assert public.team_crm_dashboard(peer,peer_sid,daily||'{"brand":"V"}')->'actions'='{"sales:101":"done"}'::jsonb;
  reset role;
  assert (select source_version='team/2026-03-15/open/5' from rutherford_crm.day_actions
    where actor=who and company='R' and deal=101 and agent='sales');
  assert (select source_version='admin-only' from rutherford_crm.day_actions where actor=owner_id);
  assert (select count(*)=3 from public.admin_audit_log where action='crm.team.preview'
    and actor_id=owner_id and target_id=who::text);
  assert (select count(*)=3 from public.admin_audit_log where action='crm.team.dayStatus'
    and actor_id in (who,peer) and target_id=actor_id::text);
  assert not exists(select from public.admin_audit_log where metadata::text ~* 'HIDDEN|@|524987|778899');
  assert (select jsonb_agg(to_jsonb(s) order by company)=source from rutherford_crm.snapshots s);
  assert not exists(select from rutherford_crm.day_runs);
  update rutherford_crm.day_actions set changed=changed-1 where actor=who;
  assert public.team_crm_dashboard(who,sid,daily)->'actions'='{"sales:101":"done"}'::jsonb;
  update rutherford_crm.snapshots set deals=jsonb_set(deals,'{0,g}','6') where company='R';
  assert public.team_crm_dashboard(who,sid,daily)->'actions'='{}'::jsonb;
  assert public.team_crm_dashboard(who,sid,task||'{"state":"later"}')=ok;
  assert public.team_crm_dashboard(who,sid,daily)->'actions'='{"sales:101":"later"}'::jsonb;
  assert public.team_crm_dashboard(who,sid,task||'{"state":"reopen"}')=ok;
  assert public.team_crm_dashboard(who,sid,daily)->'actions'='{}'::jsonb;
  update auth.sessions set aal='aal1' where id in (owner_sid,sid);
  assert public.team_crm_dashboard(who,sid,task) is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview) is null;
  update auth.sessions set aal='aal2' where id in (owner_sid,sid);
  update auth.users set email='new@veoria.fr' where id=who;
  assert public.team_crm_dashboard(who,sid,task) is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview) is null;
  update auth.users set email='first@veoria.fr' where id=who;
  assert public.admin_crm_team(owner_id,owner_sid,save||'{"revision":1}')=ok;
  assert public.team_crm_dashboard(who,sid,task) is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview) is null;
  assert public.admin_crm_team(owner_id,owner_sid,preview||'{"action":"revoke","revision":2}')=ok;
  assert public.team_crm_dashboard(who,sid,task||'{"revision":3}') is null;
  assert public.team_crm_dashboard(owner_id,owner_sid,daily||preview||'{"revision":3}') is null;
end $$;
rollback;

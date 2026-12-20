-- Synthetic fixture only, inside the isolated CRM test cluster.
begin;
do $$
declare
  actor uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  rpc text:='public.admin_crm_reviews(uuid,uuid,jsonb)';
  tab text; who text; res jsonb; before_edit jsonb; bad jsonb;
  get_r jsonb:='{"brand":"R","action":"get","deal":51}';
  list_r jsonb:='{"brand":"R","action":"list"}';
  approve jsonb:='{"brand":"R","action":"decide","deal":51,"version":1,"revision":0,"status":"approved",
    "parties":[{"entity":"org","id":81,"role":"end"}],"labels":[{"name":"Fixture Dealer","role":"reseller"}]}';
  external_edit jsonb:='{"brand":"R","action":"save","deal":51,"revision":2,
    "parties":[{"entity":"org","id":81,"role":"direct"}]}';
begin
  foreach tab in array array['rutherford_crm.circuit_reviews','rutherford_crm.circuit_years'] loop
    assert (select relrowsecurity from pg_class where oid=tab::regclass);
    foreach who in array array['anon','authenticated','service_role'] loop
      assert not has_table_privilege(who,tab,'select,insert,update,delete');
      assert not has_function_privilege(who,'rutherford_crm.reopen_circuit_review()','execute');
    end loop;
  end loop;
  assert not has_function_privilege('anon',rpc,'execute');
  assert not has_function_privilege('authenticated',rpc,'execute');
  assert has_function_privilege('service_role',rpc,'execute');
  insert into auth.users(id,email,email_confirmed_at) values(actor,'review-test@rutherford.fr',now());
  insert into auth.mfa_factors values(factor,actor,'verified');
  insert into auth.sessions values(sid,actor,factor,'aal2',null,null);
  insert into public.profiles values(actor,'team',true);
  insert into rutherford_crm.access(actor,email,company) values(actor,'review-test@rutherford.fr','V');
  insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values
    ('R',now(),'[{"b":"R","id":51},{"b":"R","id":52},{"b":"V","id":53}]','[{"id":81,"name":"Fixture Press"}]'),
    ('V',now(),'[{"b":"V","id":53}]','[{"id":82,"name":"Fixture Private"}]')
    on conflict(company) do update set deals=excluded.deals,orgs=excluded.orgs,as_of=excluded.as_of;
  insert into rutherford_crm.circuit_reviews(company,deal,proposal) values
    ('R',51,'{"candidate":"Fixture"}'),('R',53,'{"candidate":"Private"}'),('R',54,'{"deleted":true}');
  insert into rutherford_crm.circuit_years(company,year,stats) values
    ('R',2025,'{"year":2025}'),('R',2026,'{"year":2026}');

  assert public.admin_crm_reviews(actor,sid,list_r) is null;
  insert into rutherford_crm.access(actor,email,company) values(actor,'review-test@rutherford.fr','R');
  assert public.admin_crm_reviews(actor,sid,list_r || '{"brand":"V"}') is null;
  assert public.admin_crm_reviews(actor,gen_random_uuid(),get_r) is null;
  update auth.sessions set aal='aal1' where id=sid;
  assert public.admin_crm_reviews(actor,sid,approve) is null;
  update auth.sessions set aal='aal2' where id=sid;
  assert public.admin_crm_reviews(actor,sid,get_r || '{"deal":53}') is null;
  assert public.admin_crm_reviews(actor,sid,get_r || '{"deal":54}') is null;
  assert public.admin_crm_reviews(actor,sid,get_r || '{"deal":52}')='{"item":null}'::jsonb;
  assert public.admin_crm_reviews(actor,sid,approve || '{"deal":52}')->>'error'='conflict';
  res:=public.admin_crm_reviews(actor,sid,list_r);
  assert jsonb_array_length(res->'items')=1 and res#>>'{items,0,status}'='pending';
  assert res->'years'='[{"year":2026},{"year":2025}]'::jsonb;
  assert res#>'{items,0,parties}' is null;
  before_edit:=public.admin_crm_reviews(actor,sid,get_r);
  assert before_edit @> '{"version":1,"revision":0,"deal":51,"parties":[],"labels":[]}';

  for bad in select value from jsonb_array_elements('[
    {"status":"other"}, {"version":null}, {"labels":null}, {"parties":[],"labels":[]},
    {"labels":[{"role":"end","name":"   "}]},
    {"labels":[{"role":"end","name":"test@example.org"}]},
    {"labels":[{"role":"end","name":"Example","entity":"person"}]},
    {"labels":[{"role":"end","name":"Company"},{"role":"end","name":"company"}]},
    {"parties":[{"entity":"org","role":"end","id":82}]},
    {"parties":[{"entity":"org","role":"end","id":81},{"entity":"org","role":"end","id":81}]}
  ]') loop
    assert public.admin_crm_reviews(actor,sid,approve || bad)->>'error'='invalid';
  end loop;
  assert public.admin_crm_reviews(actor,sid,approve || jsonb_build_object('labels',
    (select jsonb_agg(jsonb_build_object('role','end','name','Fixture '||i)) from generate_series(1,30) i)
  ))->>'error'='invalid';
  for bad in select value from jsonb_array_elements('[
    {"parties":[{"role":"direct","entity":"org","id":81}]},
    {"labels":[{"role":"direct","name":"Fixture Press"}]},
    {"labels":[{"role":"direct","name":"Other"},{"role":"distributor","name":"Vendor"}]},
    {"labels":[{"role":"direct","name":"Other"},{"role":"end","name":"other"}]},
    {"labels":[],"parties":[{"role":"end","entity":"org","id":81},{"role":"direct","entity":"org","id":81}]}
  ]') loop
    assert public.admin_crm_reviews(actor,sid,approve || bad)->>'error'='incompatible';
  end loop;
  assert public.admin_crm_reviews(actor,sid,get_r)=before_edit;
  assert not exists(select from rutherford_crm.deal_networks where company='R' and deal=51);
  assert not exists(select from public.admin_audit_log where actor_id=actor and action='crm.reviews.decide');

  res:=public.admin_crm_reviews(actor,sid,approve);
  assert res @> '{"version":2,"revision":1,"status":"approved","parties":[{"role":"end","name":"Fixture Press"}]}';
  assert res->'labels'=approve->'labels';
  assert public.admin_crm_reviews(actor,sid,get_r)=res;
  assert not exists(select from rutherford_crm.deal_partners('R') where deal=51);
  assert public.admin_crm_reviews(actor,sid,approve || '{"revision":1}')->>'error'='conflict';
  assert public.admin_crm_reviews(actor,sid,approve || '{"version":2}')->>'error'='conflict';
  assert public.admin_crm_reviews(actor,sid,get_r)=res;
  res:=public.admin_crm_reviews(actor,sid,approve || '{"version":2,"revision":1,"parties":[],
    "labels":[{"name":"Outside","role":"direct"}]}');
  assert res @> '{"version":3,"revision":2,"status":"approved","parties":[],"labels":[{"name":"Outside"}]}';
  assert not exists(select from rutherford_crm.deal_parties where deal=51 and company='R');
  assert public.admin_crm_parties(actor,sid,external_edit)->>'revision'='3';
  res:=public.admin_crm_reviews(actor,sid,get_r);
  assert res @> '{"version":4,"revision":3,"status":"pending","labels":[{"name":"Outside"}]}';
  assert public.admin_crm_reviews(actor,sid,approve || '{"version":3,"revision":2}')->>'error'='conflict';
  res:=public.admin_crm_reviews(actor,sid,approve || '{"version":4,"revision":3,"status":"dismissed"}');
  assert res @> '{"version":5,"revision":3,"status":"dismissed","parties":[{"role":"direct"}],"labels":[{"name":"Outside"}]}';
  res:=public.admin_crm_reviews(actor,sid,approve || '{"version":5,"revision":3,"status":"pending"}');
  assert res @> '{"version":6,"revision":3,"status":"pending","parties":[{"role":"direct"}],"labels":[{"name":"Outside"}]}';
  res:=public.admin_crm_reviews(actor,sid,approve || '{"version":6,"revision":3,"parties":[],
    "labels":[{"name":"Corrected","role":"end"}]}');
  assert res @> '{"version":7,"revision":4,"status":"approved","labels":[{"name":"Corrected"}]}';
  assert jsonb_array_length(res->'labels')=1;
  assert not exists(select from rutherford_crm.contact_assignments('R') where deal_id=51);
  assert (select count(*)=5 from public.admin_audit_log where actor_id=actor and action='crm.reviews.decide');
  assert not exists(select from public.admin_audit_log where actor_id=actor and metadata::text like '%Corrected%');

  -- The list is a single JSON value, independent of the PostgREST row limit.
  update rutherford_crm.snapshots set deals=deals || (
    select jsonb_agg(jsonb_build_object('id',i,'b','R')) from generate_series(20001,21010) i
  ) where company='R';
  insert into rutherford_crm.circuit_reviews(company,deal,proposal)
    select 'R',i,jsonb_build_object('evidence',repeat('a',700)) from generate_series(20001,21010) i;
  res:=public.admin_crm_reviews(actor,sid,list_r);
  assert jsonb_array_length(res->'items')=1011 and octet_length(res::text)>700000;
  assert res#>>'{items,0,deal}'='21010' and res#>>'{items,1010,deal}'='51';
  raise notice 'Synthetic review list: % items / % bytes', jsonb_array_length(res->'items'),octet_length(res::text);
end $$;
rollback;

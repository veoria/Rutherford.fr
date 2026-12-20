-- Run in the disposable test cluster, before the directory fixtures are loaded.
begin;
do $$
declare
  tab regclass := 'rutherford_crm.contact_org_exclusions'::regclass;
  fn regprocedure := 'rutherford_crm.exclude_contact_org()'::regprocedure;
  who text;
  original jsonb := '{
    "id":81,"orgId":72,"orgName":"Example Workshop","name":"…","firstName":"…",
    "email":"fixture@example.org","phone":"test","marketing":"Rebond",
    "eligible":false,"reason":"Statut Pipedrive · Rebond","linked":true,"country":"France",
    "role":"end","kind":"client","labels":["Customer"],"products":["Demo"],
    "endCustomer":"Example Workshop","distributor":"Demo","distributorOffice":"Demo France",
    "reseller":"Test","channelNote":"Ancien circuit"
  }';
  other jsonb := original || '{"id":82,"email":"other@example.org"}';
  incoming jsonb;
  detached jsonb;
  payload jsonb;
  ticket uuid;
begin
  assert not exists (select from rutherford_crm.contacts);
  assert (select relrowsecurity from pg_class where oid=tab);
  assert not exists (select from pg_policy where polrelid=tab);
  assert (select not prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid=fn);
  foreach who in array array['anon','authenticated','service_role'] loop
    assert not has_table_privilege(who,tab,'select,insert,update,delete,truncate,references,trigger');
    assert not has_any_column_privilege(who,tab,'select,insert,update,references');
    assert not has_function_privilege(who,fn,'execute');
  end loop;

  insert into rutherford_crm.contacts values ('R',81,original);
  insert into rutherford_crm.contact_org_exclusions values ('R',81,72);
  update rutherford_crm.contacts set data=data where company='R' and person=81;
  select data into strict detached from rutherford_crm.contacts where company='R' and person=81;
  assert detached @> '{
    "id":81,"orgId":null,"orgName":"","name":"Contact #81","firstName":"",
    "email":"fixture@example.org","phone":"test","marketing":"Rebond",
    "eligible":false,"reason":"Statut Pipedrive · Rebond","linked":false,"country":"Non renseigné",
    "role":"review","kind":"unknown","labels":[],"products":[],
    "endCustomer":"","distributor":"","distributorOffice":"","reseller":""
  }'::jsonb;
  assert detached->>'channelNote' like '%Organisation à vérifier%';
  assert not exists (select from rutherford_crm.candidates('R','{"orgId":72}'));
  assert not exists (select from rutherford_crm.candidates('R','{"audience":1}'));
  assert (select count(*)=1 from rutherford_crm.candidates('R','{"role":"review"}') where pid=81 and not usable);

  -- Insert and upsert paths both go through the ordinary service RPCs.
  incoming := original || '{"name":"Ada Example","firstName":"Ada","email":"new@example.org",
                             "marketing":"Abonné","eligible":true,"reason":""}';
  payload := jsonb_build_array(jsonb_build_object('brand','R','data',incoming),
                              jsonb_build_object('brand','V','data',original),
                              jsonb_build_object('brand','R','data',other));
  set local role service_role;
  ticket := (public.crm_sync_claim('contacts')->>'ticket')::uuid;
  assert ticket is not null and public.crm_contacts_batch(ticket,0,3,payload);
  reset role;
  assert (select count(*)=3 from rutherford_crm.contacts);
  assert (select data=original from rutherford_crm.contacts where company='V' and person=81);
  assert (select data=other from rutherford_crm.contacts where company='R' and person=82);
  select data into strict detached from rutherford_crm.contacts where company='R' and person=81;
  assert detached @> '{"name":"Ada Example","firstName":"Ada","email":"new@example.org",
                       "marketing":"Abonné","eligible":false,"orgId":null,"linked":false,"role":"review"}'::jsonb;
  assert detached->>'reason'='Organisation à vérifier';
  assert not exists (select from rutherford_crm.candidates('R','{"audience":1}'));

  -- If the source corrects the employer, accept it without changing the rule.
  update rutherford_crm.jobs set started_at=now()-interval '5 minutes' where source='contacts';
  ticket := (public.crm_sync_claim('contacts')->>'ticket')::uuid;
  incoming := incoming || '{"orgId":73,"orgName":"Correct Workshop","endCustomer":"Correct Workshop"}';
  assert public.crm_contacts_finish(ticket,jsonb_set(payload,'{0,data}',incoming));
  assert (select data=incoming from rutherford_crm.contacts where company='R' and person=81);

  -- A later reappearance of the disputed pair stays isolated, even on a fresh insert.
  delete from rutherford_crm.contacts where company='R' and person=81;
  insert into rutherford_crm.contacts values ('R',81,(original-'reason') || '{"name":"   "}');
  assert (select data->>'name'='Contact #81' and data->>'orgId' is null and data->>'reason' like '%Rebond%'
          from rutherford_crm.contacts where company='R' and person=81);

  -- Revocation is reversible at the next successful refresh.
  delete from rutherford_crm.contact_org_exclusions where company='R' and person=81 and org_id=72;
  update rutherford_crm.jobs set started_at=now()-interval '5 minutes' where source='contacts';
  ticket := (public.crm_sync_claim('contacts')->>'ticket')::uuid;
  assert public.crm_contacts_finish(ticket,jsonb_set(payload,'{0,data}',original));
  assert (select data=original from rutherford_crm.contacts where company='R' and person=81);
end $$;
rollback;

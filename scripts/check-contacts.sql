do $$
declare
  a uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  uid uuid; result jsonb; sample jsonb;
begin
  assert not has_table_privilege('authenticated','rutherford_crm.contacts','select');
  assert not has_table_privilege('service_role','rutherford_crm.contacts','select');
  assert not has_function_privilege('authenticated','public.admin_crm_contacts(uuid,uuid,jsonb)','execute');
  assert not has_function_privilege('anon','public.crm_contacts_finish(uuid,jsonb)','execute');
  assert has_function_privilege('service_role','public.admin_crm_contacts(uuid,uuid,jsonb)','execute');
  uid:=(public.crm_sync_claim('contacts')->>'ticket')::uuid;
  assert uid is not null;
  assert public.crm_sync_claim('contacts') is null;
  sample:='[
    {"brand":"R","data":{"id":1,"name":"Éric","orgId":3,"role":"end","reseller":"Dealer A","distributor":"X-Rite","eligible":true,"email":"a@example.org","kind":"client","labels":["Customer"],"products":["Rutherford"],"marketing":"Abonné","country":"France","language":"Français","linked":true}},
    {"brand":"V","data":{"id":1,"name":"Éric","orgId":3,"role":"review","distributor":"Private B","eligible":true,"email":"a@example.org","kind":"prospect","labels":["Customer"],"products":["VEORIA"],"marketing":"Abonné","country":"France","language":"Français","linked":true}},
    {"brand":"R","data":{"id":2,"name":"Emma","orgId":3,"eligible":true,"email":"A@example.org","kind":"prospect","labels":["Prospect"],"products":[],"marketing":"Abonné","country":"France","language":"Français","linked":true}},
    {"brand":"V","data":{"id":3,"name":"Jane","eligible":false,"email":"b@example.org","kind":"unknown","labels":[],"products":[],"marketing":"Désabonné","country":"France","language":"Français","linked":false}},
    {"brand":"U","data":{"id":4,"name":"Alex","eligible":false,"email":"c@example.org","kind":"unknown","labels":[],"products":[],"marketing":"Abonné","country":"France","language":"Français","linked":false}}
  ]'::jsonb;
  assert not public.crm_contacts_finish(gen_random_uuid(),sample);
  assert public.crm_contacts_finish(uid,sample || '[
    {"brand":"R","data":{"id":3,"entity":"organization","role":"end","reseller":"Dealer A","distributor":"X-Rite"}},
    {"brand":"R","data":{"id":9,"entity":"organization","role":"reseller","reseller":"Dealer A","email":"unused@example.org"}},
    {"brand":"V","data":{"id":3,"entity":"organization","role":"review","distributor":"Private B"}}
  ]'::jsonb);
  assert not has_table_privilege('authenticated','rutherford_crm.org_channels','select');
  assert not has_table_privilege('service_role','rutherford_crm.org_channels','select');
  assert (select count(*)=3 from rutherford_crm.org_channels);
  assert not public.crm_contacts_finish(uid,sample);
  insert into auth.users(id,email,email_confirmed_at) values(a,'test@rutherford.fr',now());
  insert into auth.mfa_factors values(f,a,'verified');
  insert into auth.sessions values(sid,a,f,'aal2',null,null);
  insert into public.profiles values(a,'team',true);
  assert public.admin_crm_contacts(a,sid,'{"brand":"R"}') is null;
  insert into rutherford_crm.access(actor,email,company) values(a,'test@rutherford.fr','R');
  assert public.admin_crm_contacts(a,sid,'{"brand":"A"}') is null;
  assert public.admin_crm_contacts(a,sid,'{"brand":"U"}') is null;
  assert public.admin_crm_contacts(a,sid,'{"brand":"V"}') is null;
  result:=public.admin_crm_contacts(a,sid,'{"brand":"R","orgId":3}');
  assert result->>'total'='2' and result->>'audience'='1' and result->>'prospects'='1' and result->>'unassigned'='0';
  assert result::text not like '%VEORIA%' and result::text not like '%Jane%' and result::text not like '%Private B%';
  assert result#>>'{channels,0,distributor}'='X-Rite' and jsonb_array_length(result->'channels')=1;
  result:=public.admin_crm_contacts(a,sid,'{"brand":"R","orgId":"9"}');
  assert result->>'total'='0' and result#>>'{channels,0,reseller}'='Dealer A' and result::text not like '%unused@example%';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"R","role":"end","distributor":"X-Rite","reseller":"Dealer A","audience":"1"}');
  assert result->>'total'='1' and result#>>'{rows,0,role}'='end' and result#>>'{facets,reseller,0}'='Dealer A';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"R","role":"end","distributor":"Private B"}');
  assert result->>'total'='0';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"R","q":"eric","product":"Rutherford","country":"France","label":"Customer","marketing":"Abonné","language":"Français"}');
  assert result->>'total'='1';
  insert into rutherford_crm.access(actor,email,company) values(a,'test@rutherford.fr','V');
  result:=public.admin_crm_contacts(a,sid,'{"brand":"A","role":"review","distributor":"Private B"}');
  assert result->>'total'='1' and result#>>'{rows,0,role}'='review';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"A","role":"end","distributor":"Private B"}');
  assert result->>'total'='0';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"A"}');
  assert result->>'total'='4' and result->>'audience'='1' and result->>'unassigned'='1';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"A","assignment":"unassigned"}');
  assert result->>'total'='1' and result->>'audience'='0';
  result:=public.admin_crm_contacts(a,sid,'{"brand":"A","audience":1}');
  assert result->>'total'='1' and jsonb_array_length(result#>'{rows,0,brands}')=2 and jsonb_array_length(result#>'{rows,0,products}')=2;
  result:=public.admin_crm_contacts(a,sid,'{"brand":"V","kind":"prospect","page":2}');
  assert result->>'total'='1' and jsonb_array_length(result->'rows')=0;
  update rutherford_crm.jobs set succeeded_at=now()-interval '2 hours', started_at=now()-interval '2 hours' where source='contacts';
  assert public.admin_crm_contacts(a,sid,'{"brand":"A","audience":1}')->>'total'='0';
  uid:=(public.crm_sync_claim('contacts')->>'ticket')::uuid;
  begin
    perform public.crm_contacts_finish(uid,jsonb_build_array(sample->0));
    assert false;
  exception when raise_exception then null;end;
  assert (select count(*)=5 from rutherford_crm.contacts);
  assert not has_function_privilege('authenticated','public.crm_contacts_batch(uuid,integer,integer,jsonb)','execute');
  assert not has_table_privilege('service_role','rutherford_crm.contact_batches','select');
  select jsonb_agg(jsonb_set(sample->0,'{data,id}',to_jsonb(x))) into sample from generate_series(1,300)x;
  assert public.crm_contacts_batch(uid,0,301,sample);
  assert (select count(*)=5 from rutherford_crm.contacts);
  assert (select count(*)=1 from rutherford_crm.contact_batches);
  assert not public.crm_contacts_batch(gen_random_uuid(),1,301,jsonb_build_array(sample->0));
  assert not public.crm_contacts_batch(uid,0,0,null);
  assert (select count(*)=0 from rutherford_crm.contact_batches);
  update rutherford_crm.jobs set started_at=now()-interval '4 minutes' where source='contacts';
  uid:=(public.crm_sync_claim('contacts')->>'ticket')::uuid;
  assert public.crm_contacts_batch(uid,0,301,sample);
  assert public.crm_contacts_batch(uid,1,301,jsonb_build_array(jsonb_set(sample->0,'{data,id}','301')));
  assert (select count(*)=301 from rutherford_crm.contacts);
  assert (select count(*)=0 from rutherford_crm.contact_batches);
  assert (select count(*)=301 from rutherford_crm.contacts where company='R');
  -- Refresh a changed person, reassign another and retain all other keys.
  update rutherford_crm.jobs set started_at=now()-interval '4 minutes' where source='contacts';
  uid:=(public.crm_sync_claim('contacts')->>'ticket')::uuid;
  sample:=jsonb_set(jsonb_set(sample,'{0,data,name}','"Nouveau"'),'{1,brand}','"V"');
  assert public.crm_contacts_batch(uid,0,300,sample);
  assert (select data->>'name'='Nouveau' from rutherford_crm.contacts where person=1);
  assert (select company='V' from rutherford_crm.contacts where person=2);
  assert (select count(*)=300 from rutherford_crm.contacts);
  assert not exists(select from rutherford_crm.contacts where person=301);
  assert position('delete from rutherford_crm.contacts;' in lower(pg_get_functiondef('public.crm_contacts_finish(uuid,jsonb)'::regprocedure)))=0;
  delete from auth.sessions;
  assert public.admin_crm_contacts(a,sid,'{"brand":"A"}') is null;
end $$;

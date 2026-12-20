-- Synthetic fixtures in the isolated CRM test cluster.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  rpc text:='public.admin_crm_order_notes(uuid,uuid)';
  tbl text:='rutherford_crm.order_notes';
  who text; result jsonb; original jsonb; ids record;
begin
  assert (select relrowsecurity from pg_class where oid=tbl::regclass);
  foreach who in array array['anon','authenticated','service_role'] loop
    assert not has_table_privilege(who,tbl,'select,insert,update,delete');
  end loop;
  assert not has_function_privilege('anon',rpc,'execute');
  assert not has_function_privilege('authenticated',rpc,'execute');
  assert has_function_privilege('service_role',rpc,'execute');

  insert into auth.users(id,email,email_confirmed_at) values(admin_id,'order-test@rutherford.fr',now());
  insert into auth.mfa_factors values(factor,admin_id,'verified');
  insert into auth.sessions values(sid,admin_id,factor,'aal2',null,null);
  insert into public.profiles values(admin_id,'team',true);
  insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values
    ('R',now(),'[{"id":11,"b":"R","s":"open","po":"TEST"},{"id":12,"b":"R","s":"won"},{"id":13,"b":"R","s":"open"}]','[]'),
    ('V',now(),'[{"id":21,"b":"V","s":"open","po":"TEST"}]','[]')
    on conflict(company) do update set deals=excluded.deals;
  select jsonb_agg(to_jsonb(s) order by company) into original from rutherford_crm.snapshots s;

  insert into rutherford_crm.order_notes(company,po,invoice,issuer,invoiced_on,included,replaced,note,checked_on)
  values
    ('R','TEST','I1','Fixture','2025-01-02','{11,12}','{13}','Fixture R','2025-01-03'),
    ('V','TEST','I1','Fixture','2025-01-02','{21}','{}','Fixture V','2025-01-03'),
    ('R','TEST','I2','Fixture','2025-01-02','{21}','{}','Wrong company','2025-01-03'),
    ('V','TEST','I3','Fixture','2025-01-02','{77}','{13}','Missing','2025-01-03');

  assert public.admin_crm_order_notes(admin_id,sid)='[]'::jsonb;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'order-test@rutherford.fr','R');
  assert public.admin_crm_order_notes(admin_id,gen_random_uuid())='[]'::jsonb;
  assert public.admin_crm_order_notes(gen_random_uuid(),sid)='[]'::jsonb;
  result:=public.admin_crm_order_notes(admin_id,sid);
  assert result='[{"company":"R","po":"TEST","invoice":"I1","issuer":"Fixture","invoiced_on":"2025-01-02",
    "included":[11,12],"replaced":[13],"note":"Fixture R","checked_on":"2025-01-03"}]'::jsonb;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'order-test@rutherford.fr','V');
  result:=public.admin_crm_order_notes(admin_id,sid);
  assert jsonb_array_length(result)=2 and result#>>'{1,note}'='Fixture V';
  assert (select jsonb_agg(to_jsonb(s) order by company)=original from rutherford_crm.snapshots s);

  -- The replaced ID alone can keep the invoice visible. A stale PO cannot.
  update rutherford_crm.snapshots set deals='[{"id":13,"b":"R"}]' where company='R';
  assert jsonb_array_length(public.admin_crm_order_notes(admin_id,sid))=2;
  update rutherford_crm.snapshots set deals='[{"id":88,"b":"R","po":"TEST"}]' where company='R';
  result:=public.admin_crm_order_notes(admin_id,sid);
  assert jsonb_array_length(result)=1 and result#>>'{0,company}'='V';
  delete from rutherford_crm.access where actor=admin_id and company='V';
  assert public.admin_crm_order_notes(admin_id,sid)='[]'::jsonb;

  for ids in select * from (values
    ('{}','{}'), ('{0}','{}'), ('{11,NULL}','{}'), ('{11}','{-1}'), ('{11}','{NULL}'), ('{11,12}','{12,13}')
  ) as invalid(billed,superseded) loop
    begin
      update rutherford_crm.order_notes set included=ids.billed::bigint[],replaced=ids.superseded::bigint[]
       where company='R' and invoice='I1';
      assert false,'Expected invalid invoice IDs to be rejected';
    exception when check_violation then null;
    end;
  end loop;
end $$;
rollback;

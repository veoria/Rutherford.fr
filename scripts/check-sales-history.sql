-- Synthetic, socket-only test cluster. Run before check-crm.sql seeds its grants.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  factor uuid := gen_random_uuid();
  sid uuid := gen_random_uuid();
  address text := a::text || '@rutherford.fr';
  other_address text := other_id::text || '@veoria.fr';
  rpc text := 'public.admin_crm_sales(uuid,uuid)';
  tab text := 'rutherford_crm.sales_history';
  who text;
  sample jsonb := '{"years":[{"year":2001,"ht":321,"units":null}],"source":"fixture"}';
begin
  assert not exists (select from rutherford_crm.access);
  assert (select relrowsecurity from pg_class where oid = tab::regclass);
  assert not exists (select from pg_policy where polrelid = tab::regclass);
  assert (select prosecdef and proconfig @> array['search_path=""']
          from pg_proc where oid = rpc::regprocedure);
  foreach who in array array['anon','authenticated','service_role'] loop
    assert not has_schema_privilege(who,'rutherford_crm','usage');
    assert not has_table_privilege(who,tab,'select,insert,update,delete,truncate,references,trigger');
    assert not has_any_column_privilege(who,tab,'select,insert,update,references');
    assert has_function_privilege(who,rpc,'execute') = (who = 'service_role');
  end loop;
  begin
    insert into rutherford_crm.sales_history values ('V',sample);
    raise exception 'Unexpected scope accepted';
  exception when check_violation then null;
  end;
  insert into auth.users(id,email,email_confirmed_at)
    values (a,address,now()),(other_id,other_address,now());
  insert into auth.mfa_factors values (factor,a,'verified');
  insert into auth.sessions values (sid,a,factor,'aal2',null,null);
  insert into public.profiles values (a,'team',true);
  insert into rutherford_crm.sales_history values ('R',sample);
  assert public.admin_crm_sales(a,sid) is null;
  insert into rutherford_crm.access(actor,email,company) values (a,address,'R');
  assert public.admin_crm_sales(a,sid) is null;
  insert into rutherford_crm.access(actor,email,company) values (a,address,'V');
  assert public.admin_crm_sales(null,sid) is null;
  assert public.admin_crm_sales(a,null) is null;
  assert public.admin_crm_sales(other_id,sid) is null;
  assert public.admin_crm_sales(a,gen_random_uuid()) is null;
  update auth.sessions set aal='aal1' where id=sid;
  assert public.admin_crm_sales(a,sid) is null;
  update auth.sessions set aal='aal2',not_after=now() where id=sid;
  assert public.admin_crm_sales(a,sid) is null;
  update auth.sessions set not_after=null,oauth_client_id=gen_random_uuid() where id=sid;
  assert public.admin_crm_sales(a,sid) is null;
  update auth.sessions set oauth_client_id=null where id=sid;
  update auth.mfa_factors set status='unverified' where id=factor;
  assert public.admin_crm_sales(a,sid) is null;
  update auth.mfa_factors set status='verified' where id=factor;
  update public.profiles set is_admin=false where id=a;
  assert public.admin_crm_sales(a,sid) is null;
  update public.profiles set is_admin=true where id=a;
  update auth.users set email=other_address where id=a;
  assert public.admin_crm_sales(a,sid) is null;
  update auth.users set email=address,email_confirmed_at=null where id=a;
  assert public.admin_crm_sales(a,sid) is null;
  update auth.users set email_confirmed_at=now() where id=a;
  insert into rutherford_crm.access(actor,email,company) values (other_id,other_address,'V');
  assert public.admin_crm_sales(a,sid) is null;
  delete from rutherford_crm.access where actor=other_id;
  assert not exists (select from public.admin_audit_log where actor_id=a and action='crm.sales.read');

  set local role service_role;
  assert public.admin_crm_sales(a,sid) = sample;
  reset role;
  assert (select count(*)=1 from public.admin_audit_log
          where actor_id=a and action='crm.sales.read' and metadata is null and actor_email is null);
  assert (select report=sample from rutherford_crm.sales_history where company='R');
  delete from rutherford_crm.access where actor=a and company='R';
  assert public.admin_crm_sales(a,sid) is null;
  assert (select count(*)=1 from public.admin_audit_log where actor_id=a and action='crm.sales.read');
end $$;
rollback;

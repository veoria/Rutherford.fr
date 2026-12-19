do $$
declare
  a uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  uid uuid; claim jsonb; updates jsonb; cat jsonb;
  dt timestamptz:=now()-interval '2 hours';
begin
  assert not has_function_privilege('authenticated','public.crm_sync_claim(text)','execute');
  assert not has_function_privilege('anon','public.crm_sync_finish(text,uuid,jsonb)','execute');
  assert not has_function_privilege('authenticated','public.admin_crm_catalogs(uuid,uuid)','execute');
  assert not has_table_privilege('service_role','rutherford_crm.catalogs','select');
  assert has_function_privilege('service_role','public.crm_sync_claim(text)','execute');
  assert public.crm_sync_claim('unknown') is null;
  update rutherford_crm.snapshots set as_of=dt;
  claim:=public.crm_sync_claim('pipedrive');
  assert claim#>>'{parts,0,count}'='1' and claim#>>'{parts,1,company}'='V';
  assert not (claim#>'{parts,0}' ? 'deals');
  uid:=(claim->>'ticket')::uuid;
  assert public.crm_sync_claim('pipedrive') is null;
  select jsonb_agg(jsonb_build_object('company',s.company,'previous',dt,'deals',s.deals,'orgs',s.orgs) order by s.company)
    into updates from rutherford_crm.snapshots s;
  assert not public.crm_sync_finish('pipedrive',gen_random_uuid(),updates);
  begin
    perform public.crm_sync_finish('pipedrive',uid,jsonb_set(updates,'{1,deals}','[]'::jsonb));
    assert false;
  exception when raise_exception then null; end;
  assert (select as_of=dt from rutherford_crm.snapshots where company='R');
  begin
    perform public.crm_sync_finish('pipedrive',uid,jsonb_set(updates,'{1,previous}',to_jsonb(now())));
    assert false;
  exception when raise_exception then null; end;
  assert public.crm_sync_finish('pipedrive',uid,updates);
  assert not public.crm_sync_finish('pipedrive',uid,updates);
  assert (select min(as_of)=now() from rutherford_crm.snapshots);
  assert (select count(*)=1 from public.admin_audit_log where action='crm.auto_sync' and actor_id is null);
  update rutherford_crm.jobs set started_at=dt where source='pipedrive';
  uid:=(public.crm_sync_claim('pipedrive')->>'ticket')::uuid;
  assert not public.crm_sync_finish('pipedrive',uid,null);
  assert (select failed_at is not null and lease is null from rutherford_crm.jobs where source='pipedrive');
  uid:=(public.crm_sync_claim('products_R')->>'ticket')::uuid;
  cat:='{"company":"R","provider_id":33,"products":[{"id":10,"label":"Demo"}]}';
  begin
    perform public.crm_sync_finish('products_R',uid,cat);
    assert false;
  exception when check_violation then null; end;
  assert (select count(*)=0 from rutherford_crm.catalogs);
  cat:=jsonb_set(cat,'{products,0,invoiced}','true'::jsonb);
  assert public.crm_sync_finish('products_R',uid,cat);
  uid:=(public.crm_sync_claim('products_V')->>'ticket')::uuid;
  begin
    perform public.crm_sync_finish('products_V',uid,cat);
    assert false;
  exception when raise_exception then null; end;
  insert into auth.users(id,email,email_confirmed_at) values(a,'test@rutherford.fr',now());
  insert into auth.mfa_factors values(f,a,'verified');
  insert into auth.sessions values(sid,a,f,'aal2',null,null);
  insert into public.profiles values(a,'team',true);
  insert into rutherford_crm.access(actor,email,company) values(a,'test@rutherford.fr','V');
  assert public.admin_crm_catalogs(a,sid)='[]'::jsonb;
  insert into rutherford_crm.access(actor,email,company) values(a,'test@rutherford.fr','R');
  assert public.admin_crm_catalogs(a,sid)#>>'{0,products,0,label}'='Demo';
  delete from auth.sessions;
  assert public.admin_crm_catalogs(a,sid)='[]'::jsonb;
end $$;

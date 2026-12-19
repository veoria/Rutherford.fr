-- Synthetic contacts only. Leave the other test fixtures untouched.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  rpc text:='public.admin_crm_campaigns(uuid,uuid,jsonb)';
  tbl text; who text;
  audience jsonb:='{"brand":"R","action":"preview","filters":{"role":"end","reseller":"Test Dealer 79"}}';
  draft jsonb:=audience || '{"action":"save","name":"Test sequence","steps":[
    {"channel":"email","delay":0,"subject":"Test","body":"Bonjour {{prenom}}"},
    {"channel":"linkedin","delay":0,"subject":"","body":"Bonjour {{prenom}}"}
  ]}'::jsonb;
  result jsonb; cmd jsonb; active_cmd jsonb;
begin
  foreach tbl in array array['rutherford_crm.campaigns','rutherford_crm.campaign_members'] loop
    assert (select relrowsecurity from pg_class where oid=tbl::regclass);
    foreach who in array array['anon','authenticated','service_role'] loop
      assert not has_table_privilege(who,tbl,'select,insert,update,delete');
    end loop;
  end loop;
  assert not has_function_privilege('anon',rpc,'execute');
  assert not has_function_privilege('authenticated',rpc,'execute');
  assert has_function_privilege('service_role',rpc,'execute');
  insert into auth.users(id,email,email_confirmed_at) values(admin_id,'campaign-test@rutherford.fr',now());
  insert into auth.mfa_factors values(factor,admin_id,'verified');
  insert into auth.sessions values(sid,admin_id,factor,'aal2',null,null);
  insert into public.profiles values(admin_id,'team',true);
  assert public.admin_crm_campaigns(admin_id,sid,draft) is null;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'campaign-test@rutherford.fr','R');
  assert public.admin_crm_campaigns(admin_id,gen_random_uuid(),draft) is null;
  assert public.admin_crm_campaigns(admin_id,sid,draft || '{"brand":"V"}') is null;

  insert into rutherford_crm.contacts(company,person,data)
  select b,p,jsonb_build_object('id',p,'name',n,'firstName',n,'kind','client','role','end',
    'reseller','Test Dealer 79','eligible',ok,'email',mail,'marketing',case when ok then 'Abonné' else 'Désabonné' end,
    'linkedin','https://www.linkedin.com/in/test-'||p,'orgName','Test Press','labels','[]'::jsonb,'products','[]'::jsonb)
  from (values
    ('R',710,'Alex','alex@example.org',true),('R',711,'Duplicate','ALEX@example.org',true),
    ('R',712,'Unsubscribed','out@example.org',false),('R',713,'Chris','chris@example.org',true),
    ('V',710,'Only VEORIA','v@example.org',true),('U',715,'Unassigned','u@example.org',false)
  ) t(b,p,n,mail,ok);
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  result:=public.admin_crm_campaigns(admin_id,sid,audience);
  assert result->>'eligible'='2' and jsonb_array_length(result->'rows')=2;
  assert result->'rows' @> '[{"id":713}]' and result::text not like '%Only VEORIA%';
  assert not exists(select from jsonb_array_elements(result->'rows') e where e->>'id' in ('712','715'));

  result:=public.admin_crm_campaigns(admin_id,sid,draft);
  assert result#>>'{campaign,state}'='draft';
  cmd:=jsonb_build_object('brand','R','id',result#>'{campaign,id}','revision',result#>'{campaign,revision}');
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'campaign-test@rutherford.fr','V');
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"get","brand":"V"}');
  assert result is null or result ? 'error';
  assert not (public.admin_crm_campaigns(admin_id,sid,'{"brand":"V","action":"list"}')->'items'
    @> jsonb_build_array(jsonb_build_object('id',cmd->'id')));
  update rutherford_crm.jobs set succeeded_at=now()-interval '76 minutes' where source='contacts';
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"prepare"}') ? 'error';
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"prepare"}');
  assert result#>>'{campaign,state}'='active' and result->>'total'='2';
  assert result->'rows' @> '[{"person":713,"step":0}]';
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"pause"}') ? 'error';
  active_cmd:=cmd || jsonb_build_object('revision',result#>'{campaign,revision}');
  result:=public.admin_crm_campaigns(admin_id,sid,active_cmd || '{"action":"pause"}');
  assert result#>>'{campaign,state}'='paused';
  cmd:=cmd || jsonb_build_object('revision',result#>'{campaign,revision}');
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"done","person":713}') ? 'error';
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"resume"}');
  assert result#>>'{campaign,state}'='active';
  cmd:=cmd || jsonb_build_object('revision',result#>'{campaign,revision}','person',713);
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"done"}');
  assert result->'rows' @> '[{"person":713,"step":1}]';
  cmd:=cmd || jsonb_build_object('revision',result#>'{campaign,revision}');
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"done"}') ? 'error';
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"approve","text":"Hello","connected":false}') ? 'error';
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"approve","text":"{{prenom}}","connected":true}') ? 'error';
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"approve","text":"Hello","connected":true}');
  assert result->'rows' @> '[{"person":713,"step":1,"approved":"Hello"}]';
  cmd:=cmd || jsonb_build_object('revision',result#>'{campaign,revision}');
  update rutherford_crm.contacts set data=data||'{"eligible":false,"marketing":"Désabonné"}'::jsonb where company='R' and person=713;
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"done"}') ? 'error';
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"get"}');
  assert result->'rows' @> '[{"person":713,"valid":false,"approved":null}]';
  result:=public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"replied"}');
  assert not result ? 'error';
  cmd:=cmd || jsonb_build_object('revision',result#>'{campaign,revision}');
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"done"}') ? 'error';
  assert public.admin_crm_campaigns(admin_id,sid,cmd || '{"action":"skip"}') ? 'error';
  result:=public.admin_crm_campaigns(admin_id,sid,(cmd-'person') || '{"action":"archive"}');
  assert result#>>'{campaign,state}'='archived';
end $$;
rollback;

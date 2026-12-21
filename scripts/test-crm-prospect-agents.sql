-- Only fictitious records in an ephemeral database. No outbound traffic.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); admin_sid uuid:=gen_random_uuid(); admin_factor uuid:=gen_random_uuid();
  who uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid();
  rc uuid:=gen_random_uuid(); vc uuid:=gen_random_uuid();
  admin jsonb:=jsonb_build_object('actor',admin_id,'session',admin_sid);
  member jsonb:=jsonb_build_object('actor',who,'session',sid);
  conf jsonb:=admin||jsonb_build_object('action','settings','campaign',rc,'version',1,'brand','R');
  conf_v jsonb:=conf||jsonb_build_object('brand','V','campaign',vc);
  take jsonb:='{"action":"collect","brand":"R","limit":8}';
  params jsonb:=jsonb_build_object('campaign',rc,'version',1,'person',11,'step',0);
  get_draft jsonb:=member||jsonb_build_object('action','suggestions','brand','R','revision',1,'items',jsonb_build_array(params));
  proposed jsonb:='{"body":"Bonjour {{prenom}}, un échange sur la couleur ?","advice":"Vérifie le profil."}';
  finish_req jsonb;
  x jsonb;
  role_name text;
  n integer;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    assert has_function_privilege(role_name,'public.crm_prospect_agents(jsonb)','execute')=(role_name='service_role');
    assert not has_function_privilege(role_name,'rutherford_crm.prospect_targets(text,uuid[])','execute');
    assert not has_table_privilege(role_name,'rutherford_crm.prospect_drafts','select');
    assert not has_table_privilege(role_name,'rutherford_crm.prospect_settings','insert');
  end loop;
  insert into auth.users(id,email,email_confirmed_at) values
    (admin_id,'owner@rutherford.fr',now()),(who,'agent@veoria.fr',now());
  insert into public.profiles values(admin_id,'team',true),(who,'team',false);
  insert into auth.mfa_factors values(admin_factor,admin_id,'verified'),(factor,who,'verified');
  insert into auth.sessions values(admin_sid,admin_id,admin_factor,'aal2',null,null),(sid,who,factor,'aal2',null,null);
  insert into rutherford_crm.access(actor,email,company) values
    (admin_id,'owner@rutherford.fr','R'),(admin_id,'owner@rutherford.fr','V');
  insert into rutherford_crm.team_permissions(actor,email,revision,rights_r,rights_v)
    values(who,'agent@veoria.fr',1,'{"permissions":["sales","contacts"],"chatgpt":false}','{"permissions":["sales"],"chatgpt":false}');
  insert into rutherford_crm.contacts(company,person,data)
    select b,11,jsonb_build_object('id',11,'name','Jane Doe','firstName','Jane','orgName','SecretCo',
      'marketing','Abonné','eligible',true,'country','France','language','Français','job','Production',
      'email','hidden@example.org','linkedin','https://www.linkedin.com/in/example','private','HIDDEN')
    from (values('R'),('V')) t(b);
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  insert into rutherford_crm.campaigns(id,company,name,filters,steps,state)
    values(rc,'R','Test','{}',jsonb_build_array(jsonb_build_object('channel','invite','body','Bonjour {{prenom}}','assignee',who)),'active'),
      (vc,'V','Test','{}','[{"channel":"email","body":"Bonjour {{prenom}}"}]','active');
  insert into rutherford_crm.campaign_members(company,campaign,person,destination)
    select c.company,c.id,p.person,rutherford_crm.destination(p.data)
    from rutherford_crm.campaigns c join rutherford_crm.contacts p on p.company=c.company where c.id in (rc,vc);

  set local role service_role;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  assert public.crm_prospect_agents(take||'{"limit":9}') is null;
  assert public.crm_prospect_agents(conf)='{"enabled":false,"ready":0}'::jsonb;
  assert public.crm_prospect_agents(conf||member||'{"enabled":true}') is null;
  assert public.crm_prospect_agents(conf||'{"version":2}') is null;
  assert public.crm_prospect_agents(conf||'{"brand":"V"}') is null;
  assert public.crm_prospect_agents(conf||'{"enabled":true}')='{"enabled":true,"ready":0}'::jsonb;
  assert public.crm_prospect_agents(take||'{"brand":"V"}')='[]'::jsonb;
  reset role;
  update rutherford_crm.jobs set succeeded_at=now()-interval '76 minutes' where source='contacts';
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  update rutherford_crm.campaign_members set approved='Test' where campaign=rc;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  update rutherford_crm.campaign_members set approved=null where campaign=rc;
  update auth.mfa_factors set status='unverified' where id=factor;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  update auth.mfa_factors set status='verified' where id=factor;
  x:=public.crm_prospect_agents(take);
  assert jsonb_array_length(x)=1 and (x->0)-'lease'=
    '{"channel":"invite","body":"Bonjour {{prenom}}","step":0,"language":"fr","country":"France","job":"Production"}'::jsonb;
  assert x::text !~ 'Jane|SecretCo|HIDDEN|@';
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  finish_req:=jsonb_build_object('action','finish','brand','R','lease',x#>'{0,lease}','result',proposed);
  assert public.crm_prospect_agents(finish_req||'{"brand":"V"}')='{"ok":false}'::jsonb;
  update rutherford_crm.contacts set data=data||'{"eligible":false}' where company='R' and person=11;
  assert public.crm_prospect_agents(finish_req)='{"ok":false}'::jsonb;
  update rutherford_crm.contacts set data=data||'{"eligible":true}' where company='R' and person=11;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  update rutherford_crm.prospect_drafts set attempted_at=now()-interval '11 minutes' where campaign=rc;
  finish_req:=jsonb_set(finish_req,'{lease}',public.crm_prospect_agents(take)#>'{0,lease}');
  assert public.crm_prospect_agents(jsonb_set(finish_req,'{result,body}','"Extra {{organisation}}"'))='{"ok":false}'::jsonb;
  update rutherford_crm.prospect_drafts set attempted_at=now()-interval '11 minutes' where campaign=rc;
  finish_req:=jsonb_set(finish_req,'{lease}',public.crm_prospect_agents(take)#>'{0,lease}');
  set local role service_role;
  assert public.crm_prospect_agents(finish_req)='{"ok":true}'::jsonb;
  assert public.crm_prospect_agents(finish_req)='{"ok":false}'::jsonb;
  assert public.crm_prospect_agents(conf)='{"enabled":true,"ready":1}'::jsonb;
  assert public.crm_prospect_agents(get_draft)=jsonb_build_array(params||proposed);
  assert public.crm_prospect_agents(get_draft||admin||'{"revision":0}')='[]'::jsonb;
  assert public.crm_prospect_agents(get_draft||'{"brand":"V"}') is null;
  assert public.crm_prospect_agents(get_draft||'{"revision":0}') is null;
  assert public.crm_prospect_agents(get_draft||jsonb_build_object('id',who)) is null;
  assert public.crm_prospect_agents(jsonb_set(get_draft,'{items,0,version}','2'))='[]'::jsonb;
  reset role;
  update rutherford_crm.campaigns set state='paused' where id=rc;
  assert public.crm_prospect_agents(get_draft)='[]'::jsonb;
  update rutherford_crm.campaigns set state='active' where id=rc;
  update rutherford_crm.contacts set data=data||'{"email":"other@example.org"}' where company='R' and person=11;
  assert public.crm_prospect_agents(get_draft)='[]'::jsonb;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  assert public.crm_prospect_agents(conf||'{"enabled":false}')='{"enabled":false,"ready":0}'::jsonb;
  assert not exists(select from rutherford_crm.prospect_drafts where campaign=rc);

  -- Same contact id, different company. Neither budget nor drafts are shared.
  assert public.crm_prospect_agents(conf_v||'{"enabled":true}')='{"enabled":true,"ready":0}'::jsonb;
  take:=take||'{"brand":"V"}';
  for n in 1..3 loop
    x:=public.crm_prospect_agents(take);
    assert jsonb_array_length(x)=1;
    update rutherford_crm.prospect_drafts set attempted_at=now()-interval '11 minutes' where campaign=vc;
    assert public.crm_prospect_agents(finish_req||jsonb_build_object('brand','V','lease',x#>'{0,lease}'))='{"ok":false}'::jsonb;
  end loop;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  update rutherford_crm.prospect_usage set attempts=29 where company='V';
  update rutherford_crm.contacts set data=data||'{"country":"Türkiye"}' where company='V' and person=11;
  x:=public.crm_prospect_agents(take);
  assert jsonb_array_length(x)=1;
  assert public.crm_prospect_agents(finish_req||jsonb_build_object('brand','V','lease',x#>'{0,lease}'))='{"ok":true}'::jsonb;
  assert public.crm_prospect_agents(jsonb_set(get_draft||admin||'{"revision":0,"brand":"V"}','{items,0,campaign}',to_jsonb(vc)))
    =jsonb_build_array(params||proposed||jsonb_build_object('campaign',vc));
  update rutherford_crm.campaigns set steps='[{"channel":"email","body":"New"}]' where id=vc;
  assert public.crm_prospect_agents(conf_v)='{"enabled":false,"ready":0}'::jsonb;
  assert public.crm_prospect_agents(conf_v||'{"enabled":true}')='{"enabled":true,"ready":0}'::jsonb;
  assert public.crm_prospect_agents(take)='[]'::jsonb;
  assert (select attempts=30 from rutherford_crm.prospect_usage where company='V');
  assert (select attempts=3 from rutherford_crm.prospect_usage where company='R');
  assert not exists(select from rutherford_crm.campaign_members where status<>'pending' or approved is not null or history<>'[]');
  raise notice 'Prospect agents · owner opt-in, ACLs, data minimisation, revocation, retries and quotas OK';
end $$;
rollback;

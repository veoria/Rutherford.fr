-- Local, synthetic data. Party edits must never rewrite the imported records.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  rpc text:='public.admin_crm_parties(uuid,uuid,jsonb)';
  tbl text; who text; result jsonb; invalid_party jsonb; filters jsonb;
  original_accounts jsonb; original_contacts jsonb;
  deal_r jsonb:='{"brand":"R","deal":111,"action":"get"}';
  deal_v jsonb:='{"brand":"V","deal":222,"action":"get"}';
  save_r jsonb:=deal_r || '{"action":"save","revision":0,"parties":[
    {"role":"distributor","entity":"org","id":811},
    {"role":"reseller","entity":"org","id":812},
    {"role":"referrer","entity":"org","id":812},
    {"role":"referrer","entity":"person","id":901},
    {"role":"end","entity":"org","id":810}
  ]}'::jsonb;
begin
  foreach tbl in array array['rutherford_crm.deal_networks','rutherford_crm.deal_parties'] loop
    assert (select relrowsecurity from pg_class where oid=tbl::regclass);
    foreach who in array array['anon','authenticated','service_role'] loop
      assert not has_table_privilege(who,tbl,'select,insert,update,delete');
    end loop;
  end loop;
  assert not has_function_privilege('anon',rpc,'execute');
  assert not has_function_privilege('authenticated',rpc,'execute');
  assert has_function_privilege('service_role',rpc,'execute');

  insert into auth.users(id,email,email_confirmed_at) values(admin_id,'party-test@rutherford.fr',now());
  insert into auth.mfa_factors values(factor,admin_id,'verified');
  insert into auth.sessions values(sid,admin_id,factor,'aal2',null,null);
  insert into public.profiles values(admin_id,'team',true);
  update rutherford_crm.snapshots set as_of=now(),
    deals='[{"id":111,"b":"R","o":810},{"id":112,"b":"R","o":811}]',
    orgs='[{"id":810,"name":"Fixture Press"},{"id":811,"name":"Fixture Distributor"}]' where company='R';
  update rutherford_crm.snapshots set as_of=now(),deals='[{"id":222,"b":"V","o":820}]',
    orgs='[{"id":820,"name":"Fixture Private"}]' where company='V';
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  insert into rutherford_crm.contacts(company,person,data)
  select b,p,jsonb_build_object('id',p,'name',n,'orgId',o,'orgName',org,'linked',o in (810,820),
    'kind','client','role','end','labels','[]'::jsonb,'products','[]'::jsonb,
    'email',p||'@example.org','eligible',ok,'marketing',case when ok then 'Abonné' else 'Désabonné' end)
  from (values
    ('R',901,'Fixture Alex',810,'Fixture Press',true),('R',902,'Fixture Lee',810,'Fixture Press',true),
    ('R',903,'Fixture Max',812,'Fixture Dealer',true),('R',904,'Fixture Kim',810,'Fixture Press',false),
    ('V',901,'Fixture Private Alex',820,'Fixture Private',true),('V',906,'Fixture Private Jo',820,'Fixture Private',true),
    ('U',905,'Fixture Unassigned',815,'Fixture Unassigned',false)
  ) t(b,p,n,o,org,ok);
  select jsonb_agg(to_jsonb(s) order by company) into original_accounts from rutherford_crm.snapshots s;
  select jsonb_agg(to_jsonb(c) order by company,person) into original_contacts from rutherford_crm.contacts c;

  assert public.admin_crm_parties(admin_id,sid,save_r) is null;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'party-test@rutherford.fr','R');
  assert public.admin_crm_parties(admin_id,gen_random_uuid(),deal_r) is null;
  assert public.admin_crm_parties(admin_id,sid,deal_v) is null;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'party-test@rutherford.fr','V');
  assert public.admin_crm_parties(admin_id,sid,deal_r || '{"brand":"V"}') is null;
  assert public.admin_crm_parties(admin_id,sid,save_r || '{"deal":222}') is null;
  assert public.admin_crm_parties(admin_id,sid,deal_r || '{"deal":99999}') is null;
  result:=public.admin_crm_parties(admin_id,sid,deal_r);
  assert result->>'revision'='0' and result->'parties'='[]'::jsonb;
  result:=public.admin_crm_parties(admin_id,sid,deal_r || '{"action":"search","q":"Fixture"}');
  assert result->'results' @> '[{"entity":"org","id":811},{"entity":"org","id":812},{"entity":"person","id":901}]';
  assert result::text not like '%Private%' and result::text not like '%Unassigned%';

  -- Snapshot-only and contact-only organisations are valid. Out-of-scope
  -- identities and exact duplicates must reject the entire edit.
  for invalid_party in select value from jsonb_array_elements('[
    {"role":"referrer","entity":"person","id":901},
    {"role":"end","entity":"org","id":820},
    {"role":"end","entity":"person","id":906},
    {"role":"end","entity":"person","id":905}
  ]') loop
    result:=public.admin_crm_parties(admin_id,sid,jsonb_set(save_r,'{parties}',(save_r->'parties')||invalid_party));
    assert result->>'error'='invalid';
  end loop;
  assert public.admin_crm_parties(admin_id,sid,jsonb_set(save_r,'{parties}',(save_r->'parties')||'[{"role":"direct","entity":"person","id":901}]'::jsonb))->>'error'='incompatible';
  foreach who in array array['distributor','reseller'] loop
    result:=public.admin_crm_parties(admin_id,sid,save_r || jsonb_build_object('parties',jsonb_build_array(
      jsonb_build_object('role',who,'entity','org','id',811),
      jsonb_build_object('role','direct','entity','org','id',810))));
    assert result->>'error'='incompatible';
  end loop;
  result:=public.admin_crm_parties(admin_id,sid,save_r);
  assert result->>'revision'='1' and result->'parties' @> (save_r->'parties');
  assert public.admin_crm_parties(admin_id,sid,save_r || '{"parties":[]}')->>'error'='conflict';
  assert public.admin_crm_parties(admin_id,sid,deal_r)->'parties' @> (save_r->'parties');
  assert public.admin_crm_parties(admin_id,sid,deal_v)->'parties'='[]'::jsonb;
  result:=public.admin_crm_parties(admin_id,sid,save_r ||
    '{"deal":112,"parties":[{"role":"direct","entity":"person","id":902},{"role":"referrer","entity":"person","id":903}]}');
  assert result->>'revision'='1';

  -- 902 belongs to deal 111 through an organisation, but is direct only on 112.
  filters:='{"brand":"R","dealRole":"direct","linkedDeal":"111"}';
  result:=public.admin_crm_contacts(admin_id,sid,filters);
  assert result->>'total'='0';
  assert not exists(select from rutherford_crm.candidates('R',filters));
  result:=public.admin_crm_contacts(admin_id,sid,filters || '{"linkedDeal":"112","dealRole":"end"}');
  assert result->>'total'='1' and result#>>'{rows,0,id}'='902' and result#>'{rows,0,dealRoles}' @> '[{"role":"direct","deal":112}]';
  assert (select array_agg(pid)=array[902]::bigint[] from rutherford_crm.candidates('R',filters || '{"linkedDeal":"112","dealRole":"end"}'));
  assert public.admin_crm_parties(admin_id,sid,'{"brand":"R","action":"list","orgId":810}')->'items' @> '[{"deal":112},{"deal":111}]';
  assert public.admin_crm_parties(admin_id,sid,'{"brand":"V","action":"list"}')->'items'='[]'::jsonb;
  assert public.admin_crm_contacts(admin_id,sid,filters || '{"brand":"V"}')->>'total'='0';
  assert not exists(select from rutherford_crm.candidates('V',filters-'brand'));
  assert public.admin_crm_contacts(admin_id,sid,filters-'linkedDeal')->>'total'='1';
  assert public.admin_crm_contacts(admin_id,sid,filters-'dealRole')->>'total'='4';
  filters:=filters || '{"dealRole":"end"}';
  result:=public.admin_crm_contacts(admin_id,sid,filters);
  assert result->>'total'='3' and result->>'audience'='2';
  assert (select array_agg(pid order by pid)=array[901,902]::bigint[]
          from rutherford_crm.candidates('R',filters) where usable);
  result:=public.admin_crm_contacts(admin_id,sid,filters || '{"dealRole":"referrer"}');
  assert result->>'total'='2' and result->'rows' @> '[{"id":901},{"id":903}]';

  -- A partner and final buyer must participate in one and the same deal.
  result:=public.admin_crm_contacts(admin_id,sid,'{"brand":"R","dealRole":"end","viaParty":"R:distributor:org:811"}');
  assert result->>'total'='3' and result#>'{facets,viaParty}' @> '[{"key":"R:distributor:org:811","name":"Fixture Distributor"}]';
  assert (select count(*)=2 from rutherford_crm.candidates('R','{"dealRole":"end","viaParty":"R:distributor:org:811"}') where usable);
  assert public.admin_crm_contacts(admin_id,sid,'{"brand":"R","dealRole":"direct","viaParty":"R:distributor:org:811"}')->>'total'='0';
  assert not exists(select from rutherford_crm.candidates('R','{"dealRole":"direct","viaParty":"R:distributor:org:811"}'));
  assert not exists(select from rutherford_crm.candidates('V','{"viaParty":"R:distributor:org:811"}'));
  assert public.admin_crm_contacts(admin_id,sid,'{"brand":"A","dealRole":"end","viaParty":"R:referrer:person:903"}')->>'total'='1';

  -- A representative must not inherit the final buyer's role from an
  -- organisation when their mailbox belongs to the distributor.
  update rutherford_crm.contacts set data=data || '{"email":"synthetic@EU.xrite.com"}'
    where company='R' and person=902;
  update rutherford_crm.contacts set data=data || '{"channelNote":"Adresse également utilisée par un partenaire."}'
    where company='R' and person=901;
  assert not exists(select from rutherford_crm.candidates('R',filters) where usable);
  assert public.admin_crm_contacts(admin_id,sid,filters || '{"linkedDeal":"112","dealRole":"direct"}')->>'total'='0';
  update rutherford_crm.contacts set data=data - 'channelNote' || jsonb_build_object('email',person||'@example.org')
    where company='R' and person in (901,902);
  result:=public.admin_crm_parties(admin_id,sid,jsonb_set(save_r || '{"revision":1}', '{parties}',
     (save_r->'parties')||'[{"role":"distributor","entity":"person","id":902}]'::jsonb));
  assert result->>'revision'='2';
  assert (select array_agg(pid)=array[901]::bigint[] from rutherford_crm.candidates('R',filters) where usable);
  result:=public.admin_crm_parties(admin_id,sid,save_r || '{"revision":2,"parties":[]}');
  assert result->>'revision'='3' and result->'parties'='[]'::jsonb;
  assert public.admin_crm_contacts(admin_id,sid,filters-'dealRole')->>'total'='0';
  assert not exists(select from rutherford_crm.candidates('R',filters));
  assert public.admin_crm_contacts(admin_id,sid,filters || '{"linkedDeal":"112","dealRole":"direct"}')->>'total'='1';
  assert (select jsonb_agg(to_jsonb(s) order by company)=original_accounts from rutherford_crm.snapshots s);
  assert (select jsonb_agg(to_jsonb(c) order by company,person)=original_contacts from rutherford_crm.contacts c);
end $$;
rollback;

-- Standalone fixture. Equal audience size, different people, same contact import.
begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  party jsonb:='{"brand":"R","action":"save","deal":571,"revision":0,"parties":[{"role":"direct","entity":"person","id":8501}]}';
  draft_cmd jsonb:='{"brand":"R","action":"save","name":"Fixture role guard","steps":[{"channel":"email","delay":0,"subject":"Test","body":"Test"}]}';
  query jsonb:='{"brand":"R","action":"preview"}';
  pre jsonb; current_pre jsonb; baseline jsonb; cmd jsonb; output jsonb; filters jsonb;
  party_rev integer:=0;
  old_person integer:=8501;
  replacement integer;
begin
  assert not has_function_privilege('authenticated','rutherford_crm.party_audience_revision(text,jsonb)','execute');
  assert not has_function_privilege('service_role','rutherford_crm.party_audience_revision(text,jsonb)','execute');
  insert into auth.users(id,email,email_confirmed_at) values(admin_id,'guard-test@rutherford.fr',now());
  insert into auth.mfa_factors values(factor,admin_id,'verified');
  insert into auth.sessions values(sid,admin_id,factor,'aal2',null,null);
  insert into public.profiles values(admin_id,'team',true);
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'guard-test@rutherford.fr','R');
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  update rutherford_crm.snapshots set as_of=now(),deals='[{"id":571,"b":"R"},{"id":572,"b":"R"}]',
    orgs='[]' where company='R';
  insert into rutherford_crm.contacts(company,person,data)
    select 'R',i,jsonb_build_object('id',i,'name','Fixture '||i,'role','end','kind','client',
      'country','Test guard','email',i||'@example.org','eligible',true,'marketing','Abonné')
      from generate_series(8501,8502) i;
  output:=public.admin_crm_parties(admin_id,sid,party);
  assert output->>'revision'='1';
  party_rev:=1;
  baseline:=public.admin_crm_campaigns(admin_id,sid,query || '{"filters":{"country":"Test guard"}}');
  assert not baseline ? 'audienceRevision' and baseline->>'eligible'='2';

  for filters in select value from jsonb_array_elements('[
    {"dealRole":"end"},{"linkedDeal":"571"},{"linkedDeal":"571","dealRole":"direct"}
  ]') loop
    query:=query || jsonb_build_object('filters',filters);
    pre:=public.admin_crm_campaigns(admin_id,sid,query);
    assert pre->>'eligible'='1' and pre#>>'{rows,0,id}'=old_person::text;
    assert length(pre->>'audienceRevision')=64 and pre->>'asOf'=baseline->>'asOf';
    output:=public.admin_crm_campaigns(admin_id,sid,draft_cmd || jsonb_build_object('filters',filters));
    assert output#>>'{campaign,state}'='draft';
    cmd:=jsonb_build_object('brand','R','action','prepare','id',output#>'{campaign,id}',
      'revision',output#>'{campaign,revision}','asOf',pre->'asOf');
    assert public.admin_crm_campaigns(admin_id,sid,cmd)->>'error'='refresh';
    cmd:=cmd || jsonb_build_object('audienceRevision',pre->'audienceRevision');
    assert public.admin_crm_campaigns(admin_id,sid,cmd-'asOf')->>'error'='refresh';

    replacement:=case when old_person=8501 then 8502 else 8501 end;
    party:=jsonb_set(party,'{parties,0,id}',to_jsonb(replacement)) || jsonb_build_object('revision',party_rev);
    output:=public.admin_crm_parties(admin_id,sid,party);
    party_rev:=party_rev+1;
    assert (output->>'revision')::int=party_rev;
    assert public.admin_crm_campaigns(admin_id,sid,cmd)->>'error'='refresh';
    assert not exists(select from rutherford_crm.campaign_members where campaign=(cmd->>'id')::uuid);
    current_pre:=public.admin_crm_campaigns(admin_id,sid,query);
    assert current_pre->>'eligible'='1' and current_pre#>>'{rows,0,id}'=replacement::text;
    assert current_pre->>'asOf'=pre->>'asOf' and current_pre->>'audienceRevision'<>pre->>'audienceRevision';
    if filters ? 'linkedDeal' and filters ? 'dealRole' then
      output:=public.admin_crm_parties(admin_id,sid,party || '{"deal":572,"revision":0}');
      assert output->>'revision'='1';
      assert public.admin_crm_campaigns(admin_id,sid,query)->>'audienceRevision'=current_pre->>'audienceRevision';
    end if;
    output:=public.admin_crm_campaigns(admin_id,sid,cmd || jsonb_build_object('audienceRevision',current_pre->'audienceRevision'));
    assert output#>>'{campaign,state}'='active' and output->>'total'='1' and output#>>'{rows,0,person}'=replacement::text;
    old_person:=replacement;
  end loop;
  output:=public.admin_crm_campaigns(admin_id,sid,draft_cmd || '{"filters":{"country":"Test guard"}}');
  cmd:=jsonb_build_object('brand','R','action','prepare','id',output#>'{campaign,id}',
    'revision',output#>'{campaign,revision}','asOf',baseline->'asOf');
  output:=public.admin_crm_campaigns(admin_id,sid,cmd);
  assert output#>>'{campaign,state}'='active' and output->>'total'='2';
end $$;
rollback;

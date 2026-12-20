-- Only for the disposable cluster in test-crm.sh. Previous suites have
-- synthetic CRM grants. Isolate the single-owner job and roll everything back.
begin;
delete from rutherford_crm.access where company in ('R','V');
create temporary view day_source_state as
select jsonb_build_object(
  'snapshots',(select jsonb_agg(to_jsonb(s) order by company) from rutherford_crm.snapshots s),
  'jobs',(select jsonb_agg(to_jsonb(j) order by source) from rutherford_crm.jobs j),
  'contacts',(select jsonb_agg(to_jsonb(c) order by company,person) from rutherford_crm.contacts c),
  'networks',(select jsonb_agg(to_jsonb(n) order by company,deal) from rutherford_crm.deal_networks n),
  'roles',(select jsonb_agg(to_jsonb(p) order by company,deal,role,entity,party_id) from rutherford_crm.deal_parties p),
  'campaigns',(select jsonb_agg(to_jsonb(c) order by id) from rutherford_crm.campaigns c),
  'members',(select jsonb_agg(to_jsonb(m) order by campaign,person) from rutherford_crm.campaign_members m)
) as state;

do $$
declare
  admin_id uuid:=gen_random_uuid(); factor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  other_id uuid:=gen_random_uuid(); campaign_id uuid:=gen_random_uuid();
  obj text; who text; before_state jsonb; result jsonb; invalid jsonb; job jsonb; saved jsonb;
  list_r jsonb:='{"brand":"R","action":"list"}';
  list_v jsonb:='{"brand":"V","action":"list"}';
  task jsonb:='{"brand":"R","action":"done","deal":501,"id":"sales:501"}';
  ok jsonb:='{"ok":true}';
  old_stamp timestamptz:=now()-interval '76 minutes';
begin
  foreach obj in array array['rutherford_crm.day_actions','rutherford_crm.day_runs'] loop
    assert (select relrowsecurity from pg_class where oid=obj::regclass);
    foreach who in array array['anon','authenticated','service_role'] loop
      assert not has_table_privilege(who,obj,'select,insert,update,delete');
    end loop;
  end loop;
  foreach obj in array array['public.admin_crm_day(uuid,uuid,jsonb)','public.crm_daily_briefing(text,jsonb)'] loop
    assert not has_function_privilege('anon',obj,'execute');
    assert not has_function_privilege('authenticated',obj,'execute');
    assert has_function_privilege('service_role',obj,'execute');
  end loop;
  foreach obj in array array['rutherford_crm.day_owner(text)','rutherford_crm.day_input(text,uuid,boolean)'] loop
    foreach who in array array['anon','authenticated','service_role'] loop
      assert not has_function_privilege(who,obj,'execute');
    end loop;
  end loop;

  insert into auth.users(id,email,email_confirmed_at) values
    (admin_id,'day-test@rutherford.fr',now()),(other_id,'day-other@veoria.fr',now());
  insert into auth.mfa_factors values(factor,admin_id,'verified');
  insert into auth.sessions values(sid,admin_id,factor,'aal2',null,null);
  insert into public.profiles values(admin_id,'team',true),(other_id,'team',true);
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  update rutherford_crm.snapshots set as_of=now(),orgs='[{"id":89001,"name":"Fixture R"}]',deals='[
    {"id":501,"b":"R","s":"open","o":89001,"g":4,"u":"2026-03-05","t":"PRIVATE TITLE","po":"PRIVATE PO"},
    {"id":502,"b":"R","s":"won","o":89001},{"id":503,"b":"R","s":"lost"},
    {"id":504,"b":"V","s":"open"}
  ]' where company='R';
  update rutherford_crm.snapshots set as_of=now(),orgs='[{"id":89001,"name":"Fixture V"}]',
    deals='[{"id":501,"b":"V","s":"open","o":89001},{"id":601,"b":"V","s":"open"}]' where company='V';
  insert into rutherford_crm.contacts(company,person,data)
  select b,p,jsonb_build_object('id',p,'name','PRIVATE CONTACT','kind','client','orgId',89001,
    'role','end','eligible',subscribed,'marketing',case when subscribed then 'Abonné' else 'Désabonné' end,
    'email',mail,'language',lang)
  from (values
    ('R',9101,'day@example.org',true,'fr'),('R',9102,'DAY@example.org',true,'fr'),
    ('R',9103,'unsub@example.org',false,'en'),('R',9104,'partner@eu.xrite.com',true,'en'),
    ('V',9101,'other@example.org',true,'en')
  ) t(b,p,mail,subscribed,lang);
  insert into rutherford_crm.deal_networks(company,deal,revision,editor) values('R',501,1,admin_id);
  insert into rutherford_crm.deal_parties values('R',501,'direct','org',89001);
  insert into rutherford_crm.campaigns(id,company,name,filters,steps)
    values(campaign_id,'R','Fixture campaign','{}','[{"channel":"email","body":"PRIVATE BODY"}]');
  insert into rutherford_crm.campaign_members(company,campaign,person,destination)
    values('R',campaign_id,9101,'PRIVATE DESTINATION');
  select state into before_state from day_source_state;

  assert public.admin_crm_day(admin_id,sid,list_r) is null;
  assert public.crm_daily_briefing('R') is null;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'day-test@rutherford.fr','R');
  assert public.admin_crm_day(other_id,sid,task) is null;
  assert public.admin_crm_day(admin_id,gen_random_uuid(),list_r) is null;
  assert public.admin_crm_day(admin_id,sid,list_v) is null;
  assert public.admin_crm_day(admin_id,sid,task || '{"brand":"V"}') is null;
  assert public.crm_daily_briefing('V') is null;
  insert into rutherford_crm.access(actor,email,company) values(admin_id,'day-test@rutherford.fr','V');
  insert into rutherford_crm.access(actor,email,company) values(other_id,'day-other@veoria.fr','V');
  assert public.crm_daily_briefing('R') is null;
  delete from rutherford_crm.access where actor=other_id;
  update auth.sessions set aal='aal1' where id=sid;
  assert public.admin_crm_day(admin_id,sid,task) is null;
  update auth.sessions set aal='aal2' where id=sid;
  update auth.mfa_factors set status='unverified' where id=factor;
  assert public.crm_daily_briefing('R') is null;
  assert public.admin_crm_day(admin_id,sid,list_r) is null;
  update auth.mfa_factors set status='verified' where id=factor;
  for invalid in select value from jsonb_array_elements('[
    {"brand":"A"},{"action":"send"},{"id":"unknown:501"},{"id":"sales:502"},
    {"deal":502,"id":"sales:502"},{"deal":503,"id":"sales:503"},
    {"deal":504,"id":"sales:504"},{"deal":601,"id":"sales:601"}
  ]') loop
    assert public.admin_crm_day(admin_id,sid,task || invalid) is null;
  end loop;
  assert not exists(select from rutherford_crm.day_actions);

  result:=public.admin_crm_day(admin_id,sid,list_r);
  assert jsonb_array_length(result->'deals')=2;
  assert result->'deals' @> '[{"id":501,"orgName":"Fixture R","po":"yes","roles":["direct"],"emailCount":1,"language":"fr"},{"id":502}]';
  assert result::text !~ 'Fixture V|PRIVATE|@';
  assert public.admin_crm_day(admin_id,sid,list_v)->'deals' @> '[{"id":501,"orgName":"Fixture V","roles":[],"emailCount":0}]';

  insert into public.reseller_activity(key,ref,company,country,machine,snapshot,won,po,source)
    values('deal:501',501,'Fixture','FR','Example',current_date,current_date,'PRIVATE','X-Rite');
  assert public.admin_crm_day(admin_id,sid,list_r)->'deals' @> '[{"id":501,"partnerHint":"partner","po":"yes"}]';
  assert not (public.admin_crm_day(admin_id,sid,list_v)->'deals' @> '[{"id":501,"partnerHint":"partner"}]');
  delete from public.reseller_activity where ref=501;
  -- Won deals may still need a partner attribution, but no sales or campaign task.
  assert public.admin_crm_day(admin_id,sid,task || '{"deal":502,"id":"campaigns:502"}') is null;
  assert public.admin_crm_day(admin_id,sid,task || '{"deal":502,"id":"network:502"}')=ok;
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{"network:502":"done"}'::jsonb;
  assert public.admin_crm_day(admin_id,sid,task || '{"action":"reopen","deal":502,"id":"network:502"}')=ok;

  -- A reminder expires at the next Paris day. Done survives until the source changes.
  assert public.admin_crm_day(admin_id,sid,task)=ok;
  assert public.admin_crm_day(admin_id,sid,task || '{"id":"network:501","action":"later"}')=ok;
  assert public.admin_crm_day(admin_id,sid,list_v)->'actions'='{}'::jsonb;
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{"sales:501":"done","network:501":"later"}'::jsonb;
  assert public.crm_daily_briefing('R')->'actions'='{"sales:501":"done","network:501":"later"}'::jsonb;
  update rutherford_crm.day_actions set changed=changed-1 where actor=admin_id;
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{"sales:501":"done"}'::jsonb;
  update rutherford_crm.deal_networks set revision=2 where company='R' and deal=501;
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{}'::jsonb;
  update rutherford_crm.deal_networks set revision=1 where company='R' and deal=501;
  update rutherford_crm.snapshots set deals=jsonb_set(deals,'{0,g}','5') where company='R';
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{}'::jsonb;
  update rutherford_crm.snapshots set deals=jsonb_set(deals,'{0,g}','4') where company='R';
  assert public.admin_crm_day(admin_id,sid,task || '{"action":"later"}')=ok;
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{"sales:501":"later"}'::jsonb;
  assert public.admin_crm_day(admin_id,sid,task || '{"action":"reopen"}')=ok;
  assert not exists(select from rutherford_crm.day_actions where actor=admin_id and agent='sales');
  assert public.admin_crm_day(admin_id,sid,list_r)->'actions'='{}'::jsonb;
  assert (select count(distinct action)=3 from public.admin_audit_log where actor_id=admin_id
          and action in ('crm.day.done','crm.day.later','crm.day.reopen') and metadata->>'company'='R');

  -- Only aggregate data reaches the job. A successful write keeps an allowlist of keys.
  result:=public.crm_daily_briefing('R');
  assert result->>'brand'='R' and result::text !~ 'orgName|Fixture|PRIVATE|@';
  assert result->'deals' @> '[{"id":501,"emailCount":1,"po":"yes"}]';
  job:=jsonb_build_object('asOf',result->'asOf','contactsAt',result->'contactsAt','items',
    '[{"agent":"campaigns","priority":2,"deal":501,"days":12,"guided":true,"email":"PRIVATE","draft":"PRIVATE"}]'::jsonb);
  assert public.crm_daily_briefing('R',job || '{"items":[{"agent":"network","priority":1,"deal":502}]}')=ok;
  assert public.crm_daily_briefing('R',job)=ok;
  select summary into saved from rutherford_crm.day_runs where company='R';
  assert saved='[{"agent":"campaigns","priority":2,"deal":501,"days":12,"guided":true}]'::jsonb;
  assert public.crm_daily_briefing('V',jsonb_set(job,'{items,0,deal}','502')) is null;
  for invalid in select value from jsonb_array_elements('[
    {"agent":"send"},{"priority":0},{"deal":502},{"deal":503},{"deal":504},{"deal":601},{"deal":-1}
  ]') loop
    assert public.crm_daily_briefing('R',jsonb_set(job,'{items,0}',(job#>'{items,0}') || invalid)) is null;
  end loop;
  assert public.crm_daily_briefing('R',job || '{"items":{}}') is null;
  assert public.crm_daily_briefing('R',jsonb_set(job,'{items}',
    (select jsonb_agg(job#>'{items,0}') from generate_series(1,76)))) is null;

  -- Both timestamps must match and still be fresh, even if the caller knows the old values.
  assert public.crm_daily_briefing('R',job || jsonb_build_object('asOf',now()-interval '1 minute')) is null;
  assert public.crm_daily_briefing('R',job || jsonb_build_object('contactsAt',now()-interval '1 minute')) is null;
  update rutherford_crm.snapshots set as_of=old_stamp where company='R';
  assert public.crm_daily_briefing('R',job || jsonb_build_object('asOf',old_stamp)) is null;
  update rutherford_crm.snapshots set as_of=now() where company='R';
  update rutherford_crm.jobs set succeeded_at=old_stamp where source='contacts';
  assert public.crm_daily_briefing('R',job || jsonb_build_object('contactsAt',old_stamp)) is null;
  update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  assert (select count(*)=1 and bool_and(company='R' and summary=saved) from rutherford_crm.day_runs);
  assert (select state=before_state from day_source_state);
end $$;
rollback;

-- Microsoft 365 is Rutherford's provider only. VEORIA will use a separate
-- provider and consent flow. Do not copy, convert or delete older records.
begin;

-- Immediately enforce the restriction on every new write, even if an
-- unexpected legacy link exists. Quarantine it in place for manual review.
alter table rutherford_crm.mailboxes add constraint microsoft_rutherford_only
  check (company='R') not valid;
do $$
begin
  if exists(select from rutherford_crm.mailboxes where company<>'R') then
    raise warning 'Legacy non-Rutherford Microsoft connection blocked. Review required.';
  else
    alter table rutherford_crm.mailboxes validate constraint microsoft_rutherford_only;
  end if;
end $$;

-- Guard the entire session RPC before either path, including a sales-only
-- user linking a profile without a mailbox token. Keep the existing identity
-- check, AAL2 grants, consent and disconnect logic behind the new boundary.
alter function public.team_crm_mailbox(uuid,uuid,jsonb) set schema rutherford_crm;
alter function rutherford_crm.team_crm_mailbox(uuid,uuid,jsonb) security invoker;
revoke all on function rutherford_crm.team_crm_mailbox(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.team_crm_mailbox(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if request->>'brand' is distinct from 'R' then return null; end if;
  return rutherford_crm.team_crm_mailbox(actor_id,session_id,request);
end $$;
revoke all on function public.team_crm_mailbox(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.team_crm_mailbox(uuid,uuid,jsonb) to service_role;

-- crm_mail_sync calls this before collecting any credentials and again
-- before finishing a lease, including one issued before this migration.
create or replace function rutherford_crm.mail_authorized(who uuid,b text,login text,as_owner boolean)
returns boolean language sql stable set search_path = '' as $$
  select b is not distinct from 'R'
    and (select count(*)=2 and count(distinct actor)=1 from rutherford_crm.access)
    and case when as_owner then exists(
      select from auth.users u join public.profiles p on p.id=u.id
      where u.id=who and lower(u.email)=login and u.email_confirmed_at is not null
        and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
        and p.is_admin and p.account_type='team'
        and exists(select from auth.mfa_factors f where f.user_id=who and f.status='verified')
        and split_part(login,'@',2) in ('rutherford.fr','veoria.fr')
        and (select count(*) from rutherford_crm.access g where g.actor=who and g.email=login)=2
    ) else exists(
      select from rutherford_crm.team_directory m where m.id=who and m.email=login
        and m.eligible and m.mfa and m.assigned
        and m.rights_r->'permissions' ?& array['sales','contacts']
    ) end
$$;
revoke all on function rutherford_crm.mail_authorized(uuid,text,text,boolean) from public,anon,authenticated,service_role;

-- A shared customer is no reason to scan a VEORIA e-mail or to treat a
-- simultaneous Google Workspace step as a duplicate Microsoft 365 action.
create or replace view rutherford_crm.confirmed_mail with (security_invoker=true) as
  select m.company,m.campaign,m.person,m.destination,m.status,c.state,c.filters,
    h.step,h.at,h.actor,s.stage->>'assignee' as assignee,s.stage->>'subject' as subject,
    lower(rutherford_crm.acquisition_endpoint(t.data,'email')) as recipient
  from rutherford_crm.campaign_members m join rutherford_crm.campaigns c
    on c.id=m.campaign and c.company=m.company
  join rutherford_crm.contacts t on t.company=m.company and t.person=m.person
  cross join lateral jsonb_to_recordset(m.history) h(action text,step int,at timestamptz,actor uuid)
  cross join lateral (select c.steps->h.step as stage) s
  where m.company='R' and h.action='done' and h.step>=0 and h.step<m.step and s.stage->>'channel'='email'
    and m.destination=rutherford_crm.destination(t.data);
revoke all on rutherford_crm.confirmed_mail from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;

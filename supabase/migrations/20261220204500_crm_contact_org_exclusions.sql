-- A rule is confined to a single company, person and upstream organisation.
-- It survives a directory refresh. Remove the rule and refresh to restore the
-- upstream relationship. A different organisation passes through immediately.
create table rutherford_crm.contact_org_exclusions (
  company text not null check (company in ('R','V')),
  person bigint not null check (person > 0),
  org_id bigint not null check (org_id > 0),
  primary key (company,person,org_id)
);
alter table rutherford_crm.contact_org_exclusions enable row level security;
revoke all on rutherford_crm.contact_org_exclusions from public, anon, authenticated, service_role;

-- Applies before the sync compares excluded.data with the existing row.
-- Labels and products in this projection mix person and organisation data.
-- Do not retain them while the employer is disputed.
create function rutherford_crm.exclude_contact_org() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    select from rutherford_crm.contact_org_exclusions e
    where e.company = new.company and e.person = new.person
      and e.org_id::text = new.data->>'orgId'
  ) then
    new.data := new.data || jsonb_build_object(
      'name', case when coalesce(new.data->>'name','') ~ '^[[:space:].…]*$'
                   then 'Contact #' || new.person else new.data->>'name' end,
      'firstName', case when coalesce(new.data->>'firstName','') ~ '^[[:space:].…]*$'
                        then '' else new.data->>'firstName' end,
      'orgId', null, 'orgName', '', 'linked', false, 'country', 'Non renseigné',
      'distributor', '', 'distributorOffice', '', 'reseller', '', 'endCustomer', '',
      'labels', '[]'::jsonb, 'products', '[]'::jsonb, 'kind', 'unknown', 'role', 'review',
      'channelNote', 'Rattachement Pipedrive écarté dans le CRM. Organisation à vérifier.',
      'eligible', false,
      'reason', coalesce(nullif(btrim(new.data->>'reason'),''),
                         case when new.data->>'marketing' = 'Rebond' then 'Statut Pipedrive · Rebond'
                              else 'Organisation à vérifier' end)
    );
  end if;
  return new;
end $$;
revoke all on function rutherford_crm.exclude_contact_org() from public, anon, authenticated, service_role;

create trigger exclude_contact_org before insert or update on rutherford_crm.contacts
  for each row when (new.data->>'orgId' is not null)
  execute function rutherford_crm.exclude_contact_org();

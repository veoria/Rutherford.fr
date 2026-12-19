-- The production API enforces safeupdate. Keep that protection enabled.
create or replace function public.crm_contacts_finish(ticket uuid,payload jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  previous_count integer;
  new_count integer;
  ambiguous boolean;
begin
  perform from rutherford_crm.jobs where source='contacts' and lease=ticket
    and started_at>now()-interval '3 minutes' for update;
  if not found then return false; end if;
  if payload is null then
    update rutherford_crm.jobs set lease=null,failed_at=now() where source='contacts';
    return false;
  end if;
  select count(distinct person) into previous_count from rutherford_crm.contacts;
  if jsonb_typeof(payload)<>'array' or jsonb_array_length(payload)=0 then raise exception 'Missing contacts'; end if;
  -- Validate the complete source before changing any existing record.
  with incoming as (
    select e->>'brand' as company, (e->'data'->>'id')::bigint as person
    from jsonb_array_elements(payload) e
  )
  select count(*),bool_or(mixed) into new_count,ambiguous from (
    select person,bool_or(company='U') and count(*)>1 as mixed from incoming group by person
  ) grouped_people;
  if new_count<previous_count*0.9 or new_count=0 or ambiguous
     then raise exception 'Incomplete contact batch'; end if;

  -- Retain stable rows, update only changed data and prune only missing keys.
  insert into rutherford_crm.contacts as c (company,person,data)
    select e->>'brand',(e->'data'->>'id')::bigint,e->'data' from jsonb_array_elements(payload) e
    on conflict (company,person) do update set data=excluded.data
    where c.data is distinct from excluded.data;
  delete from rutherford_crm.contacts as c
    where (c.company,c.person) in (
      select company,person from rutherford_crm.contacts
      except
      select e->>'brand',(e->'data'->>'id')::bigint from jsonb_array_elements(payload) e
    );
  update rutherford_crm.jobs set lease=null,succeeded_at=now() where source='contacts';
  insert into public.admin_audit_log(action,target_type,summary,metadata)
    values('crm.auto_sync','crm','Synchronisation des contacts',jsonb_build_object('source','contacts','count',new_count));
  return true;
end $$;
revoke all on function public.crm_contacts_finish(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.crm_contacts_finish(uuid,jsonb) to service_role;

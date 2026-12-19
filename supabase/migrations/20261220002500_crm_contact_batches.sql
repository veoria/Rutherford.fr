-- Short-lived, private staging area. A partial batch is never a directory.
create unlogged table rutherford_crm.contact_batches (
  run_id uuid not null,
  part_no integer not null check (part_no>=0),
  total_rows integer not null check(total_rows>0),
  items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 300),
  primary key (run_id,part_no)
);
alter table rutherford_crm.contact_batches enable row level security;
revoke all on rutherford_crm.contact_batches from public,anon,authenticated,service_role;

create function public.crm_contacts_batch(ticket uuid, part integer, expected integer, payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  assembled jsonb;
  completed boolean;
begin
  perform from rutherford_crm.jobs where source='contacts' and lease=ticket
    and started_at>now()-interval '3 minutes' for update;
  if not found then return false; end if;
  delete from rutherford_crm.contact_batches where run_id<>ticket;
  if payload is null then
    delete from rutherford_crm.contact_batches where run_id=ticket;
    return public.crm_contacts_finish(ticket,null);
  end if;
  if part<0 or expected<=0 or expected>50000 or part*300>=expected or
     jsonb_array_length(payload)<>least(300,expected-part*300) or
     (select count(*) from rutherford_crm.contact_batches where run_id=ticket and total_rows=expected)<>part
    then raise exception 'Unexpected contact batch'; end if;
  insert into rutherford_crm.contact_batches(run_id,part_no,total_rows,items)
    values(ticket,part,expected,payload);
  if (part+1)*300<expected then return true; end if;
  select jsonb_agg(e) into assembled
    from rutherford_crm.contact_batches b, jsonb_array_elements(b.items) e
    where b.run_id=ticket and b.total_rows=expected;
  if jsonb_array_length(assembled) is distinct from expected then raise exception 'Missing contacts';end if;
  completed:=public.crm_contacts_finish(ticket,assembled);
  delete from rutherford_crm.contact_batches where run_id=ticket;
  return completed;
end $$;
revoke all on function public.crm_contacts_batch(uuid,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.crm_contacts_batch(uuid,integer,integer,jsonb) to service_role;

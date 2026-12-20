-- Privileged imports only. Press histories are separate from sales and from
-- information shared with the reseller who handled a validation.
create table rutherford_crm.press_traces (
  id text primary key check (length(id) <= 55 and id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  data jsonb not null check (
    jsonb_typeof(data) = 'object' and data ? 'id' and data->'id' = to_jsonb(id)
  )
);
alter table rutherford_crm.press_traces enable row level security;
revoke all on rutherford_crm.press_traces from public, anon, authenticated, service_role;

-- Match admin_crm_sales. Check the sole administrator and their live AAL2
-- session, audit access and read the private projection in one snapshot.
create function public.admin_crm_press_traces(actor_id uuid, session_id uuid) returns jsonb
language sql security definer set search_path = '' as $$
  with authorized as (
    insert into public.admin_audit_log(actor_id, action, target_type, summary)
      select $1, 'crm.press_traces.read', 'crm', 'Consultation de l’historique des presses'
      where public.admin_crm_scope($1, $2) = array['R','V']::text[]
        and (select count(distinct g.actor) from rutherford_crm.access g) = 1
      returning 1
  )
  select coalesce(
    (select jsonb_agg(t.data order by t.id) from rutherford_crm.press_traces t),
    '[]'::jsonb
  ) from authorized
$$;
revoke all on function public.admin_crm_press_traces(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.admin_crm_press_traces(uuid,uuid) to service_role;

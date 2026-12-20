-- Rutherford sales report. A privileged import replaces the projection.
-- Commercial confirmations remain in the existing deal and review tables.
create table rutherford_crm.sales_history (
  company text primary key check (company = 'R'),
  report jsonb not null
);
alter table rutherford_crm.sales_history enable row level security;
revoke all on rutherford_crm.sales_history from public, anon, authenticated, service_role;

-- admin_crm_scope checks the live first-party AAL2 session, verified factor,
-- administrator profile and confirmed address against each named grant.
-- As for the private MCP connection, any second grantee disables this read.
-- Authorization, audit and report use the same statement snapshot.
create function public.admin_crm_sales(actor_id uuid, session_id uuid) returns jsonb
language sql security definer set search_path = '' as $$
  with authorized as (
    insert into public.admin_audit_log(actor_id, action, target_type, summary)
      select $1, 'crm.sales.read', 'crm', 'Consultation de l’historique des ventes Rutherford'
      where public.admin_crm_scope($1, $2) = array['R','V']::text[]
        and (select count(distinct g.actor) from rutherford_crm.access g) = 1
      returning 1
  )
  select s.report from authorized cross join rutherford_crm.sales_history s
    where s.company = 'R'
$$;
revoke all on function public.admin_crm_sales(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.admin_crm_sales(uuid,uuid) to service_role;

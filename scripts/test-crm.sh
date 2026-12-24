#!/bin/bash
# New, socket-only cluster. Never read a linked database, application env file or PG service.
set -euo pipefail
unset PGHOSTADDR PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSFILE PGPASSWORD
export PGUSER=postgres PGDATABASE=postgres PGPORT=55357
tmp=$(mktemp -d /tmp/rutherford-crm-test.XXXXXXXX)
export PGHOST="$tmp"
cleanup() {
  if [ -f "$tmp/data/postmaster.pid" ]; then pg_ctl -D "$tmp/data" -w stop >/dev/null || return; fi
  if [[ "$tmp" == /tmp/rutherford-crm-test.???????? ]]; then rm -rf -- "$tmp"; fi
}
trap cleanup EXIT
initdb -U postgres --auth=trust --encoding=UTF8 --locale=C -D "$tmp/data" >/dev/null
pg_ctl -D "$tmp/data" -l "$tmp/pg.log" -o "-h '' -k $tmp -p $PGPORT" -w start >/dev/null
psql -X -q -v ON_ERROR_STOP=1 <<'SQL'
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create table auth.mfa_factors(id uuid primary key,user_id uuid,status text);
create table auth.sessions(id uuid primary key,user_id uuid,factor_id uuid,aal text,not_after timestamptz,oauth_client_id uuid);
create table public.profiles(id uuid primary key,account_type text,is_admin boolean);
create table public.organizations(id uuid primary key,name text,type text,country text);
create table public.console_validations(id uuid primary key,pipedrive_deal_id bigint,deleted_at timestamptz);
\i supabase/migrations/20260719_admin_audit_log.sql
\i supabase/migrations/20261219_reseller_activity.sql
\i supabase/migrations/20261219223000_admin_crm.sql
\i supabase/migrations/20261219230000_crm_sync.sql
\i supabase/migrations/20261219234500_invoiced_products.sql
\i supabase/migrations/20261220001500_crm_contacts.sql
\i supabase/migrations/20261220002500_crm_contact_batches.sql
\i supabase/migrations/20261220003500_crm_contact_refresh.sql
\i supabase/migrations/20261220004500_crm_distribution_channels.sql
\i supabase/migrations/20261220011500_crm_campaigns.sql
\i supabase/migrations/20261220013500_crm_deal_roles.sql
\i supabase/migrations/20261220020000_crm_day.sql
\i supabase/migrations/20261220021000_crm_agents_mcp.sql
\i supabase/migrations/20261220110500_crm_order_notes.sql
\i supabase/migrations/20261220173500_crm_circuit_review.sql
\i supabase/migrations/20261220185500_crm_sales_history.sql
\i supabase/migrations/20261220204500_crm_contact_org_exclusions.sql
\i supabase/migrations/20261220220000_crm_press_traces.sql
\i supabase/migrations/20261220231500_crm_marketing.sql
alter table public.console_validations add column company text, add column country text, add column machine text,
  add column status text, add column created_at timestamptz;
\i supabase/migrations/20261221001000_crm_team.sql
\i supabase/migrations/20261221002000_crm_team_tools.sql
\i supabase/migrations/20261221010000_crm_workspace.sql
\i supabase/migrations/20261221011000_crm_team_preview.sql
\i supabase/migrations/20261221012000_crm_team_dashboard.sql
\i supabase/migrations/20261221013000_crm_acquisition_tasks.sql
\i supabase/migrations/20261221014000_crm_ideas.sql
\i supabase/migrations/20261221015000_crm_mailboxes.sql
\i supabase/migrations/20261221020000_crm_mail_rutherford.sql
\i supabase/migrations/20261221021000_crm_prospect_agents.sql
\i supabase/migrations/20261221022000_crm_mail_automation.sql
\i supabase/migrations/20261221023000_crm_mail_consent.sql
\i supabase/migrations/20261224120000_crm_deal_country.sql
\i scripts/test-crm-prospect-agents.sql
\i scripts/test-crm-mail-automation.sql
\i scripts/test-crm-mail-consent.sql
\i scripts/test-crm-mail-rutherford.sql
\i scripts/test-crm-mailboxes.sql
\i scripts/check-acquisition.sql
\i scripts/check-ideas.sql
\i scripts/check-team.sql
\i scripts/check-team-data.sql
\i scripts/check-workspace.sql
\i scripts/check-team-preview.sql
\i scripts/check-team-dashboard.sql
\i scripts/check-marketing.sql
\i scripts/check-press-traces.sql
\i scripts/check-contact-org-exclusions.sql
\i scripts/check-sales-history.sql
\i scripts/check-circuit-review.sql
\i scripts/check-order-notes.sql
\i scripts/check-crm.sql
\i scripts/check-sync.sql
\i scripts/check-contacts.sql
\i scripts/check-campaigns.sql
\i scripts/check-parties.sql
\i scripts/check-day.sql
create table public.marketing_test_fixture(only_in_socket_test boolean);
SQL
node --import tsx scripts/check-crm.mjs
node --import tsx scripts/check-order-notes.mjs
node scripts/check-archives.mjs
node --import tsx scripts/check-sync.mjs
node --import tsx scripts/check-contacts.mjs
node --import tsx scripts/check-campaigns.mjs
node --import tsx scripts/check-parties.mjs
node --import tsx scripts/check-day-rules.mjs
node --import tsx scripts/check-reviews.mjs
node --import tsx scripts/check-sales.mjs
node --import tsx scripts/check-press-traces.mjs
node scripts/check-press-series.mjs
node --import tsx scripts/check-reseller-profile.mjs
node --import tsx scripts/check-marketing.mjs
node --import tsx scripts/check-buffer.mjs
node scripts/check-marketing-results.mjs
node scripts/check-marketing-route.mjs
node --import tsx scripts/check-team-mcp.mjs
node scripts/check-team-api.mjs
node scripts/check-team-model.mjs
node --import tsx scripts/check-crm-mail-replies.ts
node scripts/check-crm-mailbox-ui.mjs
node scripts/check-crm-microsoft.mjs
node --import tsx scripts/check-prospect-agents.ts
node scripts/check-prospect-ui.mjs
node --import tsx scripts/check-mail-dispatch.ts

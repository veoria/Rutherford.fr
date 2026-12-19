-- Run via psql in a single transaction with rows.json in the current directory.
-- The input JSON is a single line from scripts/reseller-history.mjs.
-- Example: psql -v ON_ERROR_STOP=1 -v as_of=2026-12-19 -f scripts/reseller-import.sql
-- This creates pending rows only. Never assign by email or replace a reviewed record.
begin;
create temp table input_json (body jsonb) on commit drop;
\copy input_json from 'rows.json' with (format csv, quote E'\x01', delimiter E'\x02')
insert into public.reseller_activity
(key,gid,ref,company,country,machine,press,domain,source,eligibility,validated,won,po,ticket,snapshot)
select r.key,r.gid,r.ref,r.company,r.country,r.machine,r.press,r.domain,r.source,r.eligibility,r.validated,
  r.won,r.po,r.ticket,:'as_of'::date
from input_json i cross join lateral jsonb_populate_recordset(null::public.reseller_activity,i.body) r
where r.validated <= :'as_of'::date or r.ticket <= :'as_of'::date or r.won <= :'as_of'::date
on conflict (key) do nothing;
commit;

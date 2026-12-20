-- Verified invoice evidence, separate from the imported deal amounts and statuses.
-- An order can span multiple deals and can have more than one invoice.
create table rutherford_crm.order_notes (
  company text not null check (company in ('R','V')),
  po text not null check (btrim(po)<>''),
  invoice text not null check (btrim(invoice)<>''),
  issuer text not null check (btrim(issuer)<>''),
  invoiced_on date not null,
  included bigint[] not null,
  replaced bigint[] not null default '{}',
  note text not null check (btrim(note)<>''),
  checked_on date not null,
  primary key (company,issuer,invoice),
  check (cardinality(included)>0 and array_ndims(included)=1
    and array_position(included,null) is null and 0<all(included)),
  check (cardinality(replaced)=0 or (array_ndims(replaced)=1
    and array_position(replaced,null) is null and 0<all(replaced))),
  check (not (included && replaced))
);
alter table rutherford_crm.order_notes enable row level security;
revoke all on rutherford_crm.order_notes from public,anon,authenticated,service_role;

-- Only an explicit deal ID in this company's current snapshot can expose a note.
-- The PO alone never links a deal. Preserve the historical IDs on a visible note.
create function public.admin_crm_order_notes(actor_id uuid,session_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(n) order by n.company,n.invoiced_on desc,n.issuer,n.invoice),'[]'::jsonb)
    from rutherford_crm.order_notes n
    join rutherford_crm.snapshots s on s.company=n.company
   where n.company=any(public.admin_crm_scope(actor_id,session_id))
     and exists (
       select from unnest(n.included || n.replaced) as ids(deal_id)
        where s.deals @> jsonb_build_array(jsonb_build_object('id',ids.deal_id,'b',n.company))
     )
$$;
revoke all on function public.admin_crm_order_notes(uuid,uuid) from public,anon,authenticated;
grant execute on function public.admin_crm_order_notes(uuid,uuid) to service_role;

-- Reject legacy unfiltered catalog payloads, including from an older worker.
-- No invoice content or customer details are needed in this schema.
alter table rutherford_crm.catalogs
  add constraint catalogs_invoiced_only
  check (jsonb_array_length(products) =
    jsonb_array_length(jsonb_path_query_array(products, '$[*] ? (@.invoiced == true)')));

-- Rutherford only. The import supplies evidence, never live campaign recipients.
create table rutherford_crm.circuit_reviews (
  company text not null check (company = 'R'),
  deal bigint not null check (deal > 0),
  proposal jsonb not null check (jsonb_typeof(proposal) = 'object'),
  version integer not null default 1 check (version > 0),
  status text not null default 'pending' check (status in ('pending','approved','dismissed')),
  network_revision integer not null default 0 check (network_revision >= 0),
  labels jsonb not null default '[]' check (jsonb_typeof(labels) = 'array' and jsonb_array_length(labels) <= 30),
  editor uuid,
  updated timestamptz not null default now(),
  primary key (company,deal)
);
create table rutherford_crm.circuit_years (
  company text not null check (company = 'R'),
  year integer not null check (year between 1900 and 2200),
  stats jsonb not null check (jsonb_typeof(stats) = 'object'),
  primary key (company,year)
);
alter table rutherford_crm.circuit_reviews enable row level security;
alter table rutherford_crm.circuit_years enable row level security;
revoke all on rutherford_crm.circuit_reviews,rutherford_crm.circuit_years
  from public,anon,authenticated,service_role;

-- A separate edit in the existing party editor invalidates the prior decision.
-- Keep unlinked names for correction, outside deal_parties and all audiences.
create function rutherford_crm.reopen_circuit_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  update rutherford_crm.circuit_reviews r
    set status='pending', version=r.version+1, network_revision=new.revision,
        editor=new.editor, updated=now()
    where r.company=new.company and r.deal=new.deal and r.network_revision<>new.revision;
  return null;
end $$;
revoke all on function rutherford_crm.reopen_circuit_review() from public,anon,authenticated,service_role;
create trigger reopen_circuit_review after insert or update of revision on rutherford_crm.deal_networks
  for each row when (new.company='R') execute function rutherford_crm.reopen_circuit_review();

create function public.admin_crm_reviews(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  op text:=request->>'action';
  decision text:=request->>'status';
  links jsonb:=request->'parties';
  names jsonb:=request->'labels';
  deal_id bigint;
  current_review rutherford_crm.circuit_reviews%rowtype;
  rev integer;
  network jsonb;
  result jsonb;
begin
  if request->>'brand' is distinct from 'R' or op is null or op not in ('list','get','decide')
     or ('R'=any(public.admin_crm_scope(actor_id,session_id))) is not true then return null; end if;

  if op='list' then
    with available as (
      select (d->>'id')::bigint as id from rutherford_crm.snapshots s,jsonb_array_elements(s.deals) d
      where s.company='R' and d->>'b'='R'
    ), items as (
      select r.deal,r.version,
        case when r.network_revision=coalesce(n.revision,0) then r.status else 'pending' end as status,
        r.proposal,r.labels,coalesce(n.revision,0) as revision,r.updated
      from rutherford_crm.circuit_reviews r join available a on a.id=r.deal
      left join rutherford_crm.deal_networks n using(company,deal)
      where r.company='R'
    )
    select jsonb_build_object(
      'items',coalesce((select jsonb_agg(to_jsonb(i) order by i.deal desc) from items i),'[]'),
      'years',coalesce((select jsonb_agg(y.stats order by y.year desc) from rutherford_crm.circuit_years y
        where y.company='R' and exists(select from available)),'[]')
    ) into result;
  else
    if jsonb_typeof(request->'deal') is distinct from 'number'
      or request->>'deal' !~ '^[1-9][0-9]{0,15}$' then return '{"error":"invalid"}'; end if;
    deal_id:=(request->>'deal')::bigint;
    perform from rutherford_crm.snapshots s where s.company='R'
      and s.deals @> jsonb_build_array(jsonb_build_object('id',deal_id,'b','R')) for share;
    if not found then return null; end if;

    -- Same lock order as admin_crm_parties(save). The contacts job serializes
    -- even the first network insert, for which there is no row to lock yet.
    if op='decide' then
      perform from rutherford_crm.jobs where source='contacts' for update;
      if not found then return null; end if;
      select * into current_review from rutherford_crm.circuit_reviews
        where company='R' and deal=deal_id for update;
    else
      select * into current_review from rutherford_crm.circuit_reviews
        where company='R' and deal=deal_id for share;
    end if;
    if current_review.deal is null then
      if op='decide' then return '{"error":"conflict"}'; end if;
      result:='{"item":null}';
    else
      rev:=coalesce((select n.revision from rutherford_crm.deal_networks n
                     where n.company='R' and n.deal=deal_id),0);
      if op='decide' then
        if decision is null or decision not in ('approved','dismissed','pending')
          or jsonb_typeof(request->'version') is distinct from 'number'
          or jsonb_typeof(request->'revision') is distinct from 'number'
          then return '{"error":"invalid"}'; end if;
        if request->'version'<>to_jsonb(current_review.version) or request->'revision'<>to_jsonb(rev)
          then return '{"error":"conflict"}'; end if;
        if decision='approved' then
          if jsonb_typeof(links) is distinct from 'array' or jsonb_typeof(names) is distinct from 'array'
            then return '{"error":"invalid"}'; end if;
          if jsonb_array_length(links)+jsonb_array_length(names) not between 1 and 30
            or exists(select from jsonb_array_elements(links) i
                       where jsonb_typeof(i->'id') is distinct from 'number'
                         or i->>'id' !~ '^[1-9][0-9]{0,15}$')
            or exists(select from jsonb_array_elements(names) i where
              case when jsonb_typeof(i)<>'object' then true else
                i - 'role' - 'name' <> '{}'::jsonb
                or coalesce(i->>'role','') not in ('distributor','reseller','referrer','direct','end')
                or jsonb_typeof(i->'name') is distinct from 'string'
                or length(i->>'name') not between 1 and 125
                or i->>'name' !~ '[^[:space:]]'
                or i->>'name' ~* '[@<>[:cntrl:]]|https?://|www[.]|([0-9][ .()+-]*){8}'
              end)
            then return '{"error":"invalid"}'; end if;
          select coalesce(jsonb_agg(jsonb_build_object('role',i->>'role','name',btrim(i->>'name'))
                                    order by seq),'[]') into names
            from jsonb_array_elements(names) with ordinality as entries(i,seq);
          if exists(select from jsonb_array_elements(names) i group by i->>'role',lower(i->>'name') having count(*)>1)
            then return '{"error":"invalid"}'; end if;
          if exists(select from jsonb_array_elements(links||names) i where i->>'role'='direct')
             and exists(select from jsonb_array_elements(links||names) i where i->>'role' in ('distributor','reseller'))
            then return '{"error":"incompatible"}'; end if;
          -- The existing save routine checks linked identities by ID. Also
          -- check text-only names against one another and linked organisations.
          if jsonb_array_length(names)>0 and exists(
            with identities as (
              select lower(i->>'name') as name,i->>'role' as role,true as free
                from jsonb_array_elements(names) i
              union all
              select lower(btrim(o.name)),i->>'role',false from jsonb_array_elements(links) i
                join rutherford_crm.party_options('R') o on o.entity='org' and o.id=(i->>'id')::bigint
                where i->>'entity'='org'
            )
            select from identities a join identities b using(name)
              where a.free and ((a.role=b.role and not b.free)
               or (a.role<>b.role and a.role in ('direct','end') and b.role in ('direct','end')))
          ) then return '{"error":"incompatible"}'; end if;
        end if;

        -- Stage the expected new revision before save. The trigger therefore
        -- leaves this decision alone. A rejected nested save rolls it all back.
        update rutherford_crm.circuit_reviews r set
          version=r.version+1,status=decision,editor=actor_id,updated=now(),
          labels=case when decision='approved' then names else r.labels end,
          network_revision=case when decision='approved' then rev+1 else rev end
        where r.company='R' and r.deal=deal_id and r.version=current_review.version
        returning * into current_review;
        if not found then return '{"error":"conflict"}'; end if;
      end if;
      if op='decide' and decision='approved' then
        network:=public.admin_crm_parties(actor_id,session_id,jsonb_build_object(
          'brand','R','action','save','deal',deal_id,'revision',rev,'parties',links));
      else
        network:=public.admin_crm_parties(actor_id,session_id,jsonb_build_object(
          'brand','R','action','get','deal',deal_id));
      end if;
      if network is null or network ? 'error' then raise sqlstate 'P0421'; end if;
      rev:=(network->>'revision')::integer;
      if op='decide' and rev is distinct from current_review.network_revision then
        network:='{"error":"conflict"}';
        raise sqlstate 'P0421';
      end if;
      result:=jsonb_build_object('deal',deal_id,'version',current_review.version,
        'status',case when current_review.network_revision=rev then current_review.status else 'pending' end,
        'proposal',current_review.proposal,'labels',current_review.labels,'revision',rev,
        'updated',current_review.updated,'parties',network->'parties');
    end if;
  end if;
  insert into public.admin_audit_log(actor_id,action,target_type,summary,metadata)
    values(actor_id,'crm.reviews.'||op,'crm','Revue du circuit de vente',
      jsonb_strip_nulls(jsonb_build_object('company','R','deal',deal_id,'version',current_review.version,
        'revision',rev,'status',result->>'status')));
  return result;
exception when sqlstate 'P0421' then
  return network;
end $$;
revoke all on function public.admin_crm_reviews(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_crm_reviews(uuid,uuid,jsonb) to service_role;

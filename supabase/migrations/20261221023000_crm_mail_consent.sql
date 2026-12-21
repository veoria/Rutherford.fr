-- A personal, explicit delegated Mail.Send consent. Existing mailboxes
-- remain read-only. This migration grants no operator or account access.
begin;

-- A revoked refresh credential cannot carry the right into a later login.
create function rutherford_crm.clear_send_consent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.ciphertext is null then new.can_send:=false; end if;
  return new;
end $$;
revoke all on function rutherford_crm.clear_send_consent() from public,anon,authenticated,service_role;
create trigger clear_send_consent before insert or update on rutherford_crm.mailboxes
  for each row execute function rutherford_crm.clear_send_consent();

-- A re-grant can never resurrect a previously authorized sending token.
-- Leave any tracking-only mailbox intact.
create function rutherford_crm.clear_operator_consent() returns trigger
language plpgsql set search_path = '' as $$
begin
  update rutherford_crm.mailboxes m set can_send=false,ciphertext=null,lease=null,claimed='[]'
    where m.actor=old.actor and m.company='R' and not m.as_owner and m.can_send;
  return null;
end $$;
revoke all on function rutherford_crm.clear_operator_consent() from public,anon,authenticated,service_role;
create trigger clear_operator_consent after update or delete on rutherford_crm.mail_operators
  for each row execute function rutherford_crm.clear_operator_consent();

-- Preserve the existing status shape for older clients during rollout.
-- sendStatus is set by the trusted server only. It never grants permission.
-- canSend=true is supplied by the OAuth callback only after checking Entra
-- scopes, the encrypted state and the primary mailbox address.
create or replace function public.team_crm_mailbox(actor_id uuid,session_id uuid,request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  asking boolean:=request ? 'sendStatus';
  sending boolean:=request ? 'canSend';
  change_link boolean:=request->>'action'='connect';
  eligible boolean:=false;
  rights jsonb;
  answer jsonb;
  consented boolean:=false;
begin
  if actor_id is null or session_id is null or jsonb_typeof(request) is distinct from 'object'
    or request->>'brand' is distinct from 'R'
    or (asking and request->'sendStatus' is distinct from 'true'::jsonb)
    or (sending and (not asking or change_link is not true or request->'canSend' is distinct from 'true'::jsonb))
    then return null; end if;
  if asking then
    -- Share the rights lock and recheck the same authenticated session
    -- that the underlying profile/mailbox RPC checks.
    perform pg_advisory_xact_lock(hashtextextended(actor_id::text,0));
    rights:=rutherford_crm.team_rights(actor_id,session_id);
    if rights is null then return null; end if;
    if sending and rights->>'revision'<>'0' then
      perform from rutherford_crm.mail_operators o where o.actor=actor_id for share;
      if not found then return null; end if;
    end if;
    if rights->'R'->'permissions' ?& array['sales','contacts'] then
      select coalesce(rutherford_crm.mail_operator(actor_id,lower(u.email),rights->>'revision'='0'),false)
        into eligible from auth.users u where u.id=actor_id;
    end if;
    if sending and eligible is not true then return null; end if;
  end if;
  answer:=rutherford_crm.team_crm_mailbox(actor_id,session_id,request-array['sendStatus','canSend']);
  if answer is null then return null; end if;

  if change_link then
    -- Reconnecting for tracking alone drops the previous delegated right.
    -- The encrypted envelope itself is tied to the exact consent mode.
    update rutherford_crm.mailboxes m set can_send=sending
      where m.actor=actor_id and m.company='R' and m.can_send<>sending;
    if found then
      insert into public.admin_audit_log(actor_id,action,target_type,target_id,metadata)
        values(actor_id,'crm.mailbox.consent','crm_mailbox',actor_id::text,
          jsonb_build_object('brand','R','canSend',sending));
    end if;
  end if;
  if asking then
    consented:=eligible is true and exists(select from rutherford_crm.mailboxes m
      where m.actor=actor_id and m.company='R' and m.can_send and m.ciphertext is not null);
    answer:=answer||jsonb_build_object('sendEligible',eligible is true,'canSend',consented);
  end if;
  return answer;
end $$;
revoke all on function public.team_crm_mailbox(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.team_crm_mailbox(uuid,uuid,jsonb) to service_role;

-- The reply worker still requests only User.Read and Mail.ReadBasic. It
-- needs the consent flag to verify and preserve the original token binding.
alter function public.crm_mail_sync(jsonb) set schema rutherford_crm;
alter function rutherford_crm.crm_mail_sync(jsonb) security invoker;
revoke all on function rutherford_crm.crm_mail_sync(jsonb) from public,anon,authenticated,service_role;
create function public.crm_mail_sync(request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
begin
  result:=rutherford_crm.crm_mail_sync(request);
  if request='{"action":"collect"}'::jsonb and result is not null then
    select coalesce(jsonb_agg(b.item||jsonb_build_object('canSend',m.can_send) order by b.position),'[]')
      into result from jsonb_array_elements(result) with ordinality b(item,position)
      join rutherford_crm.mailboxes m on m.actor=(b.item->>'user')::uuid and m.company='R'
        and m.lease=(b.item->>'lease')::uuid and m.account=(b.item->>'account')::uuid;
  end if;
  return result;
end $$;
revoke all on function public.crm_mail_sync(jsonb) from public,anon,authenticated;
grant execute on function public.crm_mail_sync(jsonb) to service_role;

notify pgrst,'reload schema';
commit;

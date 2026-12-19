import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { acceptsCron } from '@/lib/crm/sync';
import { collectContacts, contactBatches } from '@/lib/crm/contacts';
import { deny } from '@/lib/crm/access';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;
export async function GET(request: Request) {
  if (!acceptsCron(request)) return deny(401);
  let ticket: string | undefined;
  let stage = 'claim';
  try {
    const db = createSupabaseAdminClient();
    const claim = await db.rpc('crm_sync_claim', { job: 'contacts' });
    if (claim.error) throw Error();
    if (claim.data === null) return deny(204);
    ticket = claim.data?.ticket;
    if (!ticket) throw Error();
    stage = 'read';
    const payload = await collectContacts(process.env.PIPEDRIVE_API_TOKEN || '');
    for (const batch of contactBatches(payload)) {
      stage = (batch.part + 1) * 300 >= batch.expected ? 'commit' : 'stage';
      const saved = await db.rpc('crm_contacts_batch', { ticket, ...batch });
      if (saved.error || saved.data !== true) {
        const code = saved.error?.code || '';
        stage += ' ' + saved.status + ' ' + (/^[A-Z0-9]{5,10}$/.test(code) ? code : '');
        throw Error();
      }
    }
    return deny(204);
  } catch (e) {
    const tag = e instanceof Error ? e.message : '';
    const safe =
      /^(Pipedrive (pipelines|deals|organizations|persons|personFields|organizationFields) \d{3}|Invalid contact page|Contact fields unavailable|Contact data unavailable|Missing pipeline|Bad Pipedrive response|Missing contacts|Pipeline mapping changed)$/.test(
        tag,
      );
    console.error('CRM contact sync failed', stage, safe ? tag : '');
    if (ticket)
      try {
        await createSupabaseAdminClient().rpc('crm_contacts_batch', {
          ticket,
          part: 0,
          expected: 0,
          payload: null,
        });
      } catch {
        /* Lease expires. */
      }
    return deny(503);
  }
}

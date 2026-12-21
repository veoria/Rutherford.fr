import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { deny } from '@/lib/crm/access';
import { acceptsCron } from '@/lib/crm/sync';
import { microsoftSettings } from '@/lib/crm/microsoft';
import { syncMailReplies } from '@/lib/crm/mail-sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(req: Request) {
  if (!acceptsCron(req)) return deny(401);
  const settings = microsoftSettings();
  if (!settings) return deny(204);
  try {
    const db = createSupabaseAdminClient();
    const ok = await syncMailReplies(async request => {
      const { data, error } = await db.rpc('crm_mail_sync', { request });
      if (error) throw Error('Mailbox sync unavailable');
      return data;
    }, settings);
    return deny(ok ? 204 : 503);
  } catch {
    // No upstream exceptions, identities, headers or access tokens in logs.
    return deny(503);
  }
}

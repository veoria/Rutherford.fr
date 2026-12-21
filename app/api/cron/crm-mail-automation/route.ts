import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { deny } from '@/lib/crm/access';
import { acceptsCron } from '@/lib/crm/sync';
import { dispatchApprovedMail } from '@/lib/crm/mail-dispatch';

export const dynamic = 'force-dynamic';
export const maxDuration = 110;

export async function GET(req: Request) {
  if (!acceptsCron(req)) return deny(401);
  try {
    const ok = await dispatchApprovedMail(async request => {
      const { data,error } = await createSupabaseAdminClient().rpc('crm_mail_automation',{request});
      if (error) throw Error();
      return data;
    },AbortSignal.timeout(85000));
    return deny(ok ? 204 : 503);
  } catch { return deny(503); }
}

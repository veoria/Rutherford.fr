import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { deny } from '@/lib/crm/access';
import { acceptsCron } from '@/lib/crm/sync';
import { prepareProspects } from '@/lib/crm/prospect-jobs';

export const dynamic = 'force-dynamic';
export const maxDuration = 110;

export async function GET(req: Request) {
  if (!acceptsCron(req)) return deny(401);
  const signal = AbortSignal.timeout(85000);
  const jobs = await Promise.allSettled((['R','V'] as const).map(brand =>
    prepareProspects(async request => {
      const { data, error } = await createSupabaseAdminClient().rpc('crm_prospect_agents', { request });
      if (error) throw Error();
      return data;
    }, brand, signal)
  ));
  return deny(jobs.every(r => r.status === 'fulfilled' && r.value) ? 204 : 503);
}

import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { acceptsCron } from '@/lib/crm/sync';
import { companies } from '@/lib/crm/model';
import { history } from '@/lib/crm/history';
import { buildDay, digest } from '@/lib/crm/briefing';

export const dynamic = 'force-dynamic';
export const maxDuration = 90;
function empty(status: number) {
  return new Response(null, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
}

// The production scheduler uses UTC. Only one of the two slots is 08:32 in Paris.
export async function GET(request: Request) {
  if (!acceptsCron(request)) return empty(401);
  const now = new Date();
  if (
    new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .find((x) => x.type === 'hour')?.value !== '08'
  )
    return empty(204);
  const db = createSupabaseAdminClient();
  const outcomes = await Promise.allSettled(
    companies.map(async (tenant) => {
      const { data, error } = await db.rpc('crm_daily_briefing', { tenant, summary: null });
      if (!data || error) throw Error('source');
      const day = buildDay(tenant, data, tenant === 'R' ? await history() : new Map(), now);
      const wrote = await db.rpc('crm_daily_briefing', { tenant, summary: digest(day, data.contactsAt) });
      if (wrote.error || !wrote.data?.ok) throw Error('changed');
    }),
  );
  return empty(outcomes.every((x) => x.status === 'fulfilled') ? 204 : 503);
}

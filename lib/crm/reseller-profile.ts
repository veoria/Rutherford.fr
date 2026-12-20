import { z } from 'zod';
import type { createSupabaseAdminClient } from '@/lib/supabase/server';
import { orderRef, type salesReport, type salesRequest } from './sales';

type DB = ReturnType<typeof createSupabaseAdminClient>;
type Report = z.infer<typeof salesReport>;
type Profile = NonNullable<Report['profileSources']>[number];
const nullableDay = z.iso.date().nullable();
const event = z.object({
  ref: z.number().int().positive().nullable(),
  validated: nullableDay, won: nullableDay, ticket: nullableDay,
  po: z.string().nullable(), eligibility: z.enum(['eligible','rejected','review']).nullable(),
  source: z.literal('X-Rite').nullable(),
});
type Event = z.infer<typeof event> & { pending?: boolean; crm?: boolean; reason?: string };

function projectEvent(raw: unknown, p: Profile, reason?: string): Event | null {
  const row = event.parse(raw);
  const inRange = (day: string | null) => day && day >= p.from && day <= p.asOf ? day : null;
  const validated = inRange(row.validated), won = inRange(row.won), ticket = inRange(row.ticket);
  if (!ticket && !validated && !won) return null;
  const order = orderRef.safeParse(row.po?.trim().toUpperCase());
  return {
    validated, won, ticket, ref: ticket ? null : row.ref,
    po: won && order.success && !/^(?:0+$|FA|AV|DEVIS|QUOTE|INV|F-)/.test(order.data) ? order.data : null,
    eligibility: validated ? row.eligibility : null, source: validated ? row.source : null,
    ...(reason ? { crm:true, pending:true, reason } : {}),
  };
}

// A single paged read for the whole network. Only a configured portal or an
// explicitly reviewed candidate key can select an event. Neither is user input.
async function activity(db: DB, profiles: Profile[]) {
  const byPortal = new Map<string, Profile>();
  const byKey = new Map<string, { profile: Profile; reason: string }>();
  const legacy = new Map<number, Profile>();
  const events = new Map<Profile, Event[]>();
  for (const p of profiles) {
    events.set(p,[]);
    if (p.portal) byPortal.set(p.portal,p);
    for (const match of p.matches || []) byKey.set(match.key,{profile:p,reason:match.reason});
    for (const id of p.candidates || []) legacy.set(id,p);
  }
  if (byPortal.size) {
    const { data,error } = await db.from('organizations').select('id,pipedrive_org_id')
      .eq('type','reseller').in('id',[...byPortal.keys()]);
    if (error || !data || data.length !== byPortal.size || data.some((org) =>
      !byPortal.has(org.id) || (org.pipedrive_org_id != null &&
        Number(org.pipedrive_org_id) !== byPortal.get(org.id)?.org))) throw Error('Reseller link unavailable');
  }
  const last = profiles.map((p) => p.asOf).sort().at(-1);
  const seen = new Set<string>();
  for (let offset = 0; last; offset += 500) {
    const { data,error } = await db.from('reseller_activity')
      .select('key,org_id,snapshot,ref,validated,won,ticket,po,eligibility,source')
      .eq('excluded',false).lte('snapshot',last).order('key').range(offset,offset+499);
    if (error || !data) throw Error('Reseller activity unavailable');
    for (const row of data) {
      if (seen.has(row.key)) continue;
      seen.add(row.key);
      // A manual portal decision always wins over a provisional admin match.
      const match = row.org_id == null ? byKey.get(row.key) : undefined;
      const p = row.org_id == null ? match?.profile ?? legacy.get(row.ref) : byPortal.get(row.org_id);
      if (!p || row.snapshot > p.asOf) continue;
      const value = projectEvent(row,p,row.org_id == null ? match?.reason ?? 'Circuit proposé' : undefined);
      if (value) events.get(p)!.push(value);
    }
    if (data.length < 500) break;
  }
  return profiles.map(({org,partner,country,from,asOf,review,portal},i) => ({
    org, partner, country, from, asOf, review, linked:!!portal, events:events.get(profiles[i])!,
  }));
}

export async function projectSales(db: DB, report: Report, view: z.infer<typeof salesRequest>['view']) {
  const { profileSources = [], ...sales } = report;
  const profiles = profileSources.map(({ org, partner }) => ({ org, partner }));
  if (view === 'directory') return { profiles };
  if (view !== 'resellers') return { ...sales, profiles };
  return { ...sales, profiles: await activity(db,profileSources) };
}

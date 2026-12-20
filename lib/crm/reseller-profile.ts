import { z } from 'zod';
import type { createSupabaseAdminClient } from '@/lib/supabase/server';
import { orderRef, type salesReport, type salesRequest } from './sales';

type DB = ReturnType<typeof createSupabaseAdminClient>;
type Report = z.infer<typeof salesReport>;
type Profile = NonNullable<Report['profileSources']>[number];
const nullableDay = z.iso.date().nullable();
const event = z.strictObject({
  ref: z.number().int().positive().nullable(),
  validated: nullableDay, won: nullableDay, ticket: nullableDay,
  po: orderRef.nullable(), eligibility: z.enum(['eligible','rejected','review']).nullable(),
  source: z.literal('X-Rite').nullable(),
});

// The stored mapping is private. A browser cannot supply a portal ID or request another tenant.
async function activity(db: DB, { portal, ...profile }: Profile) {
  const org = await db.from('organizations').select('pipedrive_org_id')
    .eq('id',portal).eq('type','reseller').single();
  if (org.error || !org.data || (org.data.pipedrive_org_id != null &&
    Number(org.data.pipedrive_org_id) !== profile.org)) throw Error('Reseller link unavailable');
  const events: z.infer<typeof event>[] = [];
  const inRange = (day: string | null) => day && day >= profile.from && day <= profile.asOf ? day : null;
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from('reseller_activity')
      .select('ref,validated,won,ticket,po,eligibility,source')
      .eq('org_id',portal).eq('excluded',false).lte('snapshot',profile.asOf)
      .order('key').range(offset,offset+499);
    if (error || !data) throw Error('Reseller activity unavailable');
    for (const raw of data) {
      const row = event.parse(raw);
      const validated = inRange(row.validated), won = inRange(row.won), ticket = inRange(row.ticket);
      if (ticket || validated || won) events.push({
        validated, won, ticket, ref: ticket ? null : row.ref, po: won ? row.po : null,
        eligibility: validated ? row.eligibility : null, source: validated ? row.source : null,
      });
    }
    if (data.length < 500) break;
  }
  // An unassigned validation may be proposed in the admin CRM. A reassignment
  // or exclusion on the portal immediately takes precedence over that proposal.
  if (profile.candidates?.length) {
    const { data, error } = await db.from('reseller_activity').select('ref')
      .in('ref',profile.candidates).is('org_id',null).eq('excluded',false)
      .lte('snapshot',profile.asOf).gte('validated',profile.from).lte('validated',profile.asOf);
    if (error || !data) throw Error('Reseller candidates unavailable');
    return { ...profile, candidates:profile.candidates.filter((id) => data.some((r) => r.ref === id)), events };
  }
  return { ...profile, events };
}

export async function projectSales(db: DB, report: Report, view: z.infer<typeof salesRequest>['view']) {
  const { profileSources = [], ...sales } = report;
  const profiles = profileSources.map(({ org, partner }) => ({ org, partner }));
  if (view === 'directory') return { profiles };
  if (view !== 'resellers') return { ...sales, profiles };
  return { ...sales, profiles: await Promise.all(profileSources.map((p) => activity(db,p))) };
}

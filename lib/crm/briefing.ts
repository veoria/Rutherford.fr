import { z } from 'zod';
import { planDay, type DayDeal, type DayItem } from './day-rules';
import { enrich, type Activity, type Company } from './model';

const brand = z.enum(['R', 'V']);
const request = z.union([
  z.strictObject({ brand, action: z.literal('list') }),
  z
    .strictObject({
      brand,
      action: z.enum(['done', 'later', 'reopen']),
      id: z.string().max(28),
      deal: z.number().int().positive(),
    })
    .refine((r) => ['sales', 'network', 'campaigns'].some((k) => r.id === k + ':' + r.deal)),
]);
export function dayRequest(data: unknown) {
  const parsed = request.safeParse(data);
  return parsed.success ? parsed.data : null;
}
export type DayInput = {
  brand: Company;
  asOf: string;
  contactsAt: string | null;
  deals: DayDeal[];
  actions: Partial<Record<string, 'later' | 'done'>>;
};
export const parisDate = (time: Date) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(time);
function current(value: string | null, now: Date) {
  if (!value) return false;
  const age = now.getTime() - Date.parse(value);
  return age >= -60000 && age < 75 * 60000;
}

export function buildDay(tenant: Company, input: DayInput, history: Map<number, Activity>, now = new Date()) {
  if (
    !input ||
    input.brand !== tenant ||
    !Array.isArray(input.deals) ||
    input.deals.some((d) => d.b !== tenant)
  )
    throw Error('Invalid day scope');
  const day = parisDate(now),
    stale = !current(input.asOf, now) || !current(input.contactsAt, now);
  const deals = input.deals.map((d) => enrich(d, tenant === 'R' ? history.get(d.id) : undefined) as DayDeal);
  const planned = planDay(tenant, day, deals, input.actions);
  const items = planned.map((item) => {
    const status: 'later' | 'done' | 'open' = input.actions[item.id] || 'open';
    if (stale || status !== 'open') {
      delete item.filters;
      delete item.draft;
    }
    return { ...item, status };
  });
  return { day, asOf: input.asOf, generatedAt: now.toISOString(), stale, items };
}
export function forAgent(
  day: ReturnType<typeof buildDay>,
  brand: Company,
  agent: DayItem['agent'],
  deal?: number,
) {
  // Return only text from our controlled templates, never contact records or editable account titles.
  const items = day.items.filter(
    (i) =>
      i.agent === agent && i.status === 'open' && (!deal || i.deal === deal || i.related?.includes(deal)),
  );
  return {
    brand,
    agent,
    asOf: day.asOf,
    day: day.day,
    stale: day.stale,
    total: items.length,
    readOnly: true,
    results: day.stale
      ? []
      : items.slice(0, deal ? 1 : 10).map((i) => ({
          deal: i.deal,
          action: i.title,
          reason: i.reason,
          next: i.next,
          priority: i.priority,
          related: i.related?.slice(0, 10),
          link: 'https://rutherford.fr/admin/crm#affaire-' + i.deal,
          ...(i.draft ? { draft: i.draft, internalOnly: !i.filters, manualReview: true } : {}),
        })),
  };
}
export function dayTopic(i: DayItem) {
  if (i.agent === 'network') return i.related?.length ? 'group' : 'roles';
  if (i.agent === 'campaigns')
    return i.filters ? 'draft' : i.title.startsWith('Note interne') ? 'partner' : 'review';
  if (i.title.includes('commande')) return 'order';
  if (i.reason.startsWith('Demande de Console')) return 'validation';
  if (i.title.includes('négociation')) return 'negotiation';
  if (i.title.includes('offre')) return 'offer';
  return 'project';
}
export function digest(day: ReturnType<typeof buildDay>, contactsAt: string | null) {
  if (day.stale) throw Error('Stale source');
  return {
    asOf: day.asOf,
    contactsAt,
    items: day.items
      .filter((i) => i.status === 'open')
      .map((i) => ({
        agent: i.agent,
        priority: i.priority,
        deal: i.deal,
        days: i.days,
        guided: !!i.filters,
        topic: dayTopic(i),
      })),
  };
}

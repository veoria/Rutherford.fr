import { z } from 'zod';
import { day } from './team';
import { expectedCloseDate } from './expected-close-date';
import { planDay } from './day-rules';
import { parisDate } from './briefing';
import type { Company } from './model';

const id = z.number().int().positive();
const closing = z.strictObject({ id, w: day, l: day });
const count = z.number().int().nonnegative();
const reminder = z.strictObject({
  id,
  b: z.enum(['R', 'V']),
  s: z.enum(['open', 'won']),
  g: count,
  o: id.nullable(),
  a: day,
  u: day,
  w: day,
  orgName: z.string().max(360),
  todo: count,
  due: z.string().max(10).transform(expectedCloseDate),
  po: z.enum(['yes', '']),
  val: day,
  elig: z.enum(['eligible', 'rejected', 'review', '']),
  roles: z.array(z.string().max(40)),
  partnerHint: z.enum(['partner', '']),
});
const actions = z.record(z.string().regex(/^(sales|network):[1-9]\d*$/), z.enum(['later', 'done']));

// Keep the planner's inputs on the server. A browser (including a preview)
// receives only the closed dates for the chart or the permitted action cards.
export function dashboardResponse(
  cmd: { brand: Company; revision: number; action: 'day' | 'overview' },
  data: unknown,
  now = new Date()
) {
  const envelope = {
    brand: z.literal(cmd.brand),
    revision: z.literal(cmd.revision),
    asOf: z.iso.datetime({ offset: true }),
  };
  if (cmd.action === 'overview') {
    const { asOf, closed, shared, orgCounts } = z
      .strictObject({
        ...envelope,
        closed: z.array(closing),
        shared: z.array(id),
        orgCounts: z.strictObject({ R: count, V: count }).nullable(),
      })
      .parse(data);
    if (shared.length && !orgCounts) throw Error('Invalid shared scope');
    return { asOf, closed, shared, orgCounts };
  }
  const input = z.strictObject({ ...envelope, deals: z.array(reminder), actions }).parse(data);
  if (input.deals.some((d) => d.b !== cmd.brand)) throw Error('Day scope mismatch');
  const date = parisDate(now);
  const age = now.getTime() - Date.parse(input.asOf);
  const planned = planDay(
    cmd.brand,
    date,
    input.deals.map((d) => ({ ...d, emailCount: 0 })),
    input.actions,
    'team'
  );
  const items = planned
    .filter((item) => item.agent === 'sales' || item.agent === 'network')
    .map(({ id, agent, deal, title, company, reason, next, priority, days, related }) => ({
      id,
      agent,
      deal,
      title,
      company,
      reason,
      next,
      priority,
      days,
      related,
      status: input.actions[id] ?? 'open',
    }));
  return {
    day: date,
    asOf: input.asOf,
    generatedAt: now.toISOString(),
    stale: age < -60000 || age >= 75 * 60000,
    items,
  };
}

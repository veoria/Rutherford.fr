import { z } from 'zod';
import { mediaAllowed, permalinkAllowed, type Network } from './marketing-content';
import { salesReport } from './sales';

const channel = z.enum(['linkedin', 'tiktok', 'instagram', 'facebook', 'youtube', 'x']);
const count = z.number().int().min(0).max(1e12).optional();
const metrics = z.strictObject({
  views: count,
  impressions: count,
  clicks: count,
  likes: count,
  comments: count,
  shares: count,
});
const plain = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]+$/u);
export const socialContent = z.strictObject({
  channel,
  title: plain.max(100).regex(/^[^\r\n]+$/),
  text: plain.max(5000),
  language: z.enum(['fr', 'en', 'es', 'de', 'it', 'pt', 'other']),
  mediaUrl: z.string().max(800).refine(mediaAllowed),
  scheduledAt: z.iso
    .datetime()
    .refine((value) => value.startsWith('20'))
    .nullable(),
  track: z.boolean(),
});
const scope = { brand: z.enum(['R', 'V']) };
const ref = { ...scope, id: z.uuidv4() };
const current = { ...ref, revision: z.number().int().positive() };
const confirm = z.literal(true);
export const marketingRequest = z.discriminatedUnion('action', [
  z.strictObject({ ...scope, action: z.literal('list') }),
  z.strictObject({ ...scope, action: z.literal('inspectBuffer') }),
  z.strictObject({ ...ref, action: z.literal('create'), content: socialContent }),
  z.strictObject({ ...current, action: z.literal('save'), content: socialContent }),
  z.strictObject({ ...current, action: z.literal('approve'), confirm }),
  z.strictObject({ ...current, action: z.literal('schedule'), confirm }),
  z.strictObject({ ...current, action: z.literal('cancel') }),
  z.strictObject({ ...current, action: z.literal('reopen') }),
  z.strictObject({ ...current, action: z.literal('refresh') }),
  z.strictObject({
    ...current,
    action: z.literal('record'),
    channel,
    permalink: z.string().min(1).max(500),
    metrics,
    confirm,
  }),
]);
export const claimed = socialContent.extend({ revision: current.revision });
export const lookup = z.strictObject({ channel, providerId: z.string().min(1).max(150) });
export const socialPosts = z.array(
  socialContent
    .extend({
      id: ref.id,
      revision: current.revision,
      status: z.enum(['draft', 'approved', 'sending', 'scheduled', 'published', 'failed', 'cancelled']),
      approvedAt: z.string().nullable(),
      source: z.enum(['manual', 'buffer']).nullable(),
      permalink: z.string().max(1000),
      metrics,
      syncedAt: z.string().nullable(),
      deals: z.array(z.number().int().positive()),
      conversions: z.number().int().nonnegative(),
    })
    .refine((row) => !row.permalink || permalinkAllowed(row.channel, row.permalink))
);
export function socialAttribution(
  a?: { campaign?: string; medium?: string; source?: string; content?: string } | null
) {
  if (
    a?.campaign !== 'crm-social' ||
    a.medium !== 'social' ||
    !channel.safeParse(a.source).success ||
    !ref.id.safeParse(a.content).success
  )
    return;
  return { post: a.content!, network: a.source as Network };
}

type Match = { id: string; deals: number[] };
export function revenueByPost(posts: Match[], report: Pick<z.infer<typeof salesReport>, 'rows'>) {
  // A deal may appear on several CVs. Only unambiguous single-post invoices
  // count. Group all lines, including credits, without multiplying by ID count.
  const owner = new Map<number, string | null>();
  for (const p of posts)
    for (const d of p.deals) owner.set(d, owner.has(d) && owner.get(d) !== p.id ? null : p.id);
  const documents = new Map<string, typeof report.rows>();
  for (const row of report.rows) {
    const key = row.issuer + '/' + row.doc;
    if (!documents.has(key)) documents.set(key, []);
    documents.get(key)!.push(row);
  }
  const total = new Map<string, number>(),
    orders = new Map<string, { owner: string | null; ht: number }>();
  for (const lines of documents.values()) {
    const matches = new Set(lines.flatMap((r) => r.ids.map((d) => owner.get(d))));
    const [post] = matches;
    const valid = matches.size === 1 && post && lines.every((r) => !r.missing && r.ids.length) ? post : null;
    const ht = lines.reduce((sum, r) => sum + r.ht, 0);
    if (valid) total.set(valid, (total.get(valid) ?? 0) + ht);
    for (const key of new Set(
      lines.flatMap((r) =>
        (r.orders || []).map((po) =>
          po
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .replace(/^PO/, '')
        )
      )
    )) {
      if (!key) continue;
      const order = lines[0].issuer + '/' + key;
      const prev = orders.get(order);
      orders.set(order, { owner: prev && prev.owner !== valid ? null : valid, ht: (prev?.ht || 0) + ht });
    }
  }
  const counts = new Map<string, number>();
  for (const row of orders.values())
    if (row.owner && row.ht > 0) counts.set(row.owner, (counts.get(row.owner) || 0) + 1);
  return posts.map((p) => ({ revenue: total.get(p.id) ?? null, orders: counts.get(p.id) ?? null }));
}

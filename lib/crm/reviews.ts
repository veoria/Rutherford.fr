import { z } from 'zod';
import { partiesRequest } from './parties';

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const counter = z.number().int().nonnegative().lt(2147483647);
const base = { brand: z.literal('R') };
const role = z.enum(['reseller', 'distributor', 'referrer', 'end', 'direct']);
const label = z.object({
  role,
  name: z.string().trim().min(1).max(125)
    .refine((s) => !/[@<>\u0000-\u001f\u007f\ud800-\udfff]|https?:\/\/|www\.|(?:[0-9][ .()+-]*){8}/iu.test(s)),
});
const schema = z.discriminatedUnion('action', [
  z.object({ ...base, action: z.literal('list') }),
  z.object({ ...base, action: z.literal('get'), deal: id }),
  z.object({
    ...base, action: z.literal('decide'), deal: id, version: counter.positive(), revision: counter,
    status: z.enum(['pending','approved','dismissed']),
    parties: z.array(z.object({ role, entity: z.enum(['org','person']), id })).max(30).default([]),
    labels: z.array(label).max(30).default([]),
  }),
]);

// The browser never supplies proposals, audit fields or organisation names for linked IDs.
export function reviewRequest(raw: unknown) {
  const result = schema.safeParse(raw);
  if (!result.success) return null;
  const r = result.data;
  if (r.action !== 'decide') return r;
  if (r.status !== 'approved') return { ...r, parties: [], labels: [] };
  const n = r.parties.length + r.labels.length;
  if (!n || n > 30 || !partiesRequest({ ...r, action: 'save' })) return null;
  const unique = new Set(r.labels.map((v) => v.role + '/' + v.name.toLowerCase()));
  if (unique.size !== r.labels.length) return null;
  return r;
}

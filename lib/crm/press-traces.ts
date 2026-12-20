import { z } from 'zod';
import type { Company } from './model';

// Expose curated text only. Keep raw correspondence, links and contact fields
// out of the admin projection, including when a private import is malformed.
const text = z.string().max(600).regex(/^[^@<>\x00-\x1f\x7f]*$/u)
  .refine((value) => !/(?:[a-z]+:\/\/|www\.|mailto:|javascript:)/i.test(value));
const required = text.refine((value) => value.trim().length > 0);
const references = z.array(z.number().int().positive()).max(100);

export const pressTrace = z.strictObject({
  id: z.string().max(55).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  date: z.iso.date(),
  kind: z.enum(['sale', 'auction', 'lead', 'lease']),
  machine: required,
  origin: text,
  seller: text,
  buyer: text,
  destination: text,
  evidence: required,
  next: required,
  source: required,
  orgs: references,
  deals: references,
});
export const pressTraces = z.array(pressTrace).max(5000)
  .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length);

export async function readPressTraces(
  scopes: Company[],
  read: () => PromiseLike<{ data: unknown; error: unknown }>,
) {
  if (scopes.join('') !== 'RV') return {};
  try {
    const { data, error } = await read();
    const result = !error && pressTraces.safeParse(data);
    return { traces: result && result.success ? result.data : null };
  } catch {
    // A rollout or unavailable RPC must not prevent access to the rest of the CRM.
    return { traces: null };
  }
}

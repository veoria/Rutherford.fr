import { z } from 'zod';

export const salesRequest = z.strictObject({
  brand: z.literal('R'), view: z.enum(['directory','resellers']).optional(),
});
export const orderRef = z.string().regex(/^[A-Z0-9][A-Z0-9 /#.-]{0,39}$/);
const label = z.string().max(110).regex(/^[^@<>\x00-\x1f]*$/u);
const amount = z.number().int().min(-1e11).max(1e11);

// Keep the ledger, source files, notes and all contact fields off the wire.
export const salesReport = z.strictObject({
  asOf: z.iso.date(),
  aliases: z.array(z.strictObject({ name: label.min(1), partner: label.min(1) })).max(250).optional(),
  profileSources: z.array(z.strictObject({
    org: z.number().int().positive(), partner: label.min(1), country: label.min(1),
    candidates: z.array(z.number().int().positive()).max(200).optional(),
    portal: z.uuid(), from: z.iso.date(), asOf: z.iso.date(),
  })).max(100).optional(),
  annual: z.array(amount).min(1).max(93),
  rows: z.array(z.strictObject({
    year: z.number().int().min(2008).max(2100),
    issuer: z.enum(['PLF DAVID', 'RUTHERFORD']),
    doc: z.string().regex(/^(?:(?:AV|FA)\d{6}|F-\d{4}-\d{1,5})$/),
    ht: amount, systems: z.number().int().min(-1000).max(1000).nullable(),
    country: label, partner: label,
    basis: z.enum(['Site','Livraison','Indice','Facturation','Inconnu']),
    status: z.enum(['Document','Proposition','Règle','Indéterminé','X-Rite sans revendeur','Conflit','À qualifier','Direct possible']),
    kind: label, ids: z.array(z.number().int().positive()).max(50),
    hint: label, missing: z.boolean(),
    orderHint: orderRef.optional(), orders: z.array(orderRef).max(50).optional(),
  })).max(20000),
}).refine((s) => Number(s.asOf.slice(0, 4)) === s.annual.length + 2007 &&
  new Set(s.aliases?.map((a) => a.name)).size === (s.aliases?.length ?? 0) &&
  (!s.aliases || s.aliases.every((a) => s.rows.some((r) => r.partner === a.partner) &&
    !s.rows.some((r) => r.partner === a.name))) &&
  (!s.profileSources || (
    new Set(s.profileSources.map((p) => p.org)).size === s.profileSources.length &&
    new Set(s.profileSources.map((p) => p.portal)).size === s.profileSources.length &&
    new Set(s.profileSources.map((p) => p.partner)).size === s.profileSources.length &&
    s.profileSources.every((p) => p.from <= p.asOf && p.asOf <= s.asOf && s.rows.some((r) => r.partner === p.partner))
  )) &&
  s.rows.every((r) => r.year <= s.annual.length + 2007 && (!r.missing || !r.ht)));

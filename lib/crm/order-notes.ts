import type { Company, Deal } from './model';
import { z } from 'zod';

const reference = z.number().int().positive();
const notes = z.array(
  z.object({
    company: z.enum(['R', 'V']),
    po: z.string().trim().min(1),
    issuer: z.string().min(1),
    invoice: z.string().min(1),
    invoiced_on: z.iso.date(),
    checked_on: z.iso.date(),
    included: z.array(reference).min(1),
    replaced: z.array(reference),
    note: z.string().min(1),
  }),
);

// Server-only. Never put customer information or internal billing history in static assets.
export function billingInfo(scopes: Company[], deals: Pick<Deal, 'id' | 'b'>[], raw: unknown) {
  const parsed = notes.safeParse(raw);
  const visible = new Set(deals.filter((d) => scopes.includes(d.b)).map((d) => d.b + ':' + d.id));
  const rows = parsed.success
    ? parsed.data.filter((n) => n.included.concat(n.replaced).some((id) => visible.has(n.company + ':' + id)))
    : null;
  return {
    orderNotes: rows,
    billingGuide: scopes.includes('R')
      ? 'Avant 2026, recherche les factures Rutherford dans le dossier PLF DAVID de Pennylane. À partir de 2026, consulte Rutherford en priorité. Pour janvier 2026, vérifie les deux dossiers et le nom de l’émetteur sur la facture.'
      : undefined,
  };
}

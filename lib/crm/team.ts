import { z } from 'zod';
import { socialContent } from './marketing';

export const areas = z.enum(['sales', 'contacts', 'orders', 'technical', 'marketing']);
export const brands = z.enum(['R', 'V']);
export const permission = z.enum([...areas.options, 'drafts']);
const grant = z
  .strictObject({
    permissions: z.array(permission).max(6),
    chatgpt: z.boolean(),
  })
  .refine(
    ({ permissions: p, chatgpt: c }) =>
      new Set(p).size === p.length && (!c || p.length > 0) && (!p.includes('drafts') || p.includes('marketing'))
  );
const companySettings = { R: grant, V: grant.refine((g) => !g.permissions.includes('technical')) };
const revision = z.number().int().min(0).max(999999999);
const subject = { id: z.uuid(), revision };
export const adminRequest = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('save'), ...subject, email: z.string().max(320), ...companySettings }),
  z.strictObject({ action: z.literal('revoke'), ...subject }),
  z.strictObject({ action: z.literal('disconnect'), ...subject }),
]);
export const teamRights = z.strictObject({ revision, ...companySettings });
export const teamSearch = z.strictObject({
  brand: brands,
  module: areas,
  query: z
    .string()
    .trim()
    .max(80)
    .regex(/^[^\x00-\x1f]*$/)
    .default(''),
  offset: z.number().int().min(0).max(100000).multipleOf(20).default(0),
});
export const draftContent = socialContent
  .pick({ channel: true, title: true, text: true, language: true })
  .extend({ brand: brands });
export const teamRequest = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('me') }),
  teamSearch.extend({ action: z.literal('search') }),
  draftContent.extend({ action: z.literal('draft'), id: z.uuidv4() }),
]);
const field = z.string().max(360);
export const results = z.strictObject({
  total: z.number().int().nonnegative(),
  rows: z
    .array(
      z.strictObject({
        title: field,
        subtitle: field,
        detail: field,
        date: z.union([z.literal(''), z.iso.date()]),
        state: field,
      })
    )
    .max(20),
});
export const done = z.strictObject({ ok: z.literal(true) });

import { z } from 'zod';
import { socialContent } from './marketing';
import { ownerTasks, previewTasks, teamTasks } from './acquisition';
import { ownerIdeas, previewIdeas, teamIdeas } from './ideas';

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
      new Set(p).size === p.length &&
      (!c || p.length > 0) &&
      (!p.includes('drafts') || p.includes('marketing'))
  );
const companySettings = { R: grant, V: grant.refine((g) => !g.permissions.includes('technical')) };
const revision = z.number().int().min(0).max(999999999);
const subject = { id: z.uuid(), revision };
export const adminRequest = z.discriminatedUnion('action', [
  ...ownerTasks,
  ...ownerIdeas,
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
const workspace = z.strictObject({
  action: z.literal('workspace'),
  brand: brands,
  module: areas,
  revision,
  offset: z.number().int().min(0).max(100000).multipleOf(500),
});
// A preview is tied to one saved set of permissions. It never accepts a
// caller-supplied identity for the administrator, or any staff write command.
const previewSubject = { id: subject.id, revision: revision.min(1) };
const selected = { brand: brands, revision: previewSubject.revision };
const overview = z.strictObject({ action: z.literal('overview'), ...selected });
const daily = z.strictObject({ action: z.literal('day'), ...selected });
export const previewRequest = z.discriminatedUnion('action', [
  previewTasks,
  previewIdeas,
  z.strictObject({ action: z.literal('me'), ...previewSubject }),
  workspace.extend(previewSubject),
  overview.extend(previewSubject),
  daily.extend(previewSubject),
]);
export const previewRights = teamRights.extend({ email: z.string().min(1).max(320) });
export const teamRequest = z.discriminatedUnion('action', [
  ...teamTasks,
  ...teamIdeas,
  z.strictObject({ action: z.literal('me') }),
  teamSearch.extend({ action: z.literal('search') }),
  workspace,
  overview,
  daily,
  z.strictObject({
    action: z.literal('dayStatus'),
    ...selected,
    agent: z.enum(['sales', 'network']),
    deal: z.number().int().positive(),
    state: z.enum(['later', 'done', 'reopen']),
  }),
  draftContent.extend({ action: z.literal('draft'), id: z.uuidv4() }),
]);
const field = z.string().max(360);
export const day = z.union([z.literal(''), z.iso.date()]);
const id = z.number().int().positive();
const deal = { id, o: id.nullable(), name: field, country: field, orgCountry: field.optional() };
const workspaceRows = {
  sales: z.strictObject({
    ...deal,
    g: z.number().int().nonnegative(),
    s: z.enum(['open', 'won', 'lost']),
    a: day,
    u: day,
  }),
  orders: z.strictObject({ ...deal, po: field, w: day }),
  contacts: z.strictObject({
    name: field,
    orgName: field,
    orgId: id.nullable(),
    job: field,
    country: field,
    kind: z.enum(['partner', 'client', 'prospect', 'unknown']),
  }),
  technical: z.strictObject({
    ref: z.string().regex(/^[0-9]{0,19}$/),
    company: field,
    country: field,
    machine: field,
    date: day,
    state: z.enum(['Éligible', 'Non éligible', 'À vérifier', 'Support']),
    units: z.number().int().min(1).max(16).nullable(),
    format: z.enum(['B0', 'B1', 'B2']).nullable(),
  }),
  marketing: z.strictObject({
    title: field,
    channel: socialContent.shape.channel,
    language: socialContent.shape.language,
    date: day,
    status: z.enum(['draft', 'approved', 'scheduled', 'published', 'sending', 'failed']),
  }),
};

// Keep the database scope envelope on the server. Reject a mismatched scope,
// a mixed result, or any extra field before serializing to the browser.
export function workspacePage(request: z.infer<typeof workspace>, data: unknown) {
  const { total, rows } = z
    .strictObject({
      brand: z.literal(request.brand),
      module: z.literal(request.module),
      revision: z.literal(request.revision),
      total: z.number().int().nonnegative(),
      rows: z.array(workspaceRows[request.module]).max(500),
    })
    .parse(data);
  if (rows.length !== Math.max(0, Math.min(500, total - request.offset))) throw Error('Incomplete CRM page');
  return { total, rows };
}

export const results = z.strictObject({
  total: z.number().int().nonnegative(),
  rows: z
    .array(
      z.strictObject({
        title: field,
        subtitle: field,
        detail: field,
        date: day,
        state: field,
      })
    )
    .max(20),
});
export const done = z.strictObject({ ok: z.literal(true) });

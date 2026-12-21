import { z } from 'zod';

const states = ['review', 'accepted', 'progress', 'done', 'declined'] as const;
const page = 20;
const version = z.number().int().positive().max(999999999);
const scope = { brand: z.enum(['R', 'V']), revision: version };
const description = z.string().trim().min(1).max(1500);
const title = z.string().trim().min(3).max(100).regex(/^[^\x00-\x1f\x7f]+$/);
const response = z.string().trim().max(1000);
const idea = z.uuidv4();
const read = z.strictObject({
  action: z.literal('ideas'), ...scope,
  filter: z.enum(['all', 'mine', ...states]),
  offset: z.number().int().min(0).max(100000).multipleOf(page),
});
const suggest = z.strictObject({ action: z.literal('suggest'), ...scope, idea, title, description });
const owner = { revision: z.literal(0) };
const decide = z.strictObject({
  action: z.literal('decide'), ...scope, ...owner, idea, version, status: z.enum(states), response,
}).refine((value) => value.status !== 'declined' || value.response.length > 0);

export const ownerIdeas = [read.extend(owner), suggest.extend(owner), decide] as const;
export const teamIdeas = [read, suggest] as const;
export const previewIdeas = read.extend({ id: z.uuid() });

const timestamp = z.iso.datetime({ offset: true });
const row = z.strictObject({
  idea, version, title, description, response, status: z.enum(states),
  author: z.string().max(320), mine: z.boolean(), created: timestamp, updated: timestamp,
});
export function ideasPage(cmd: z.infer<typeof read>, data: unknown) {
  const { total, items } = z.strictObject({
    brand: z.literal(cmd.brand), revision: z.literal(cmd.revision),
    total: z.number().int().nonnegative(), items: z.array(row).max(page),
  }).parse(data);
  if (items.length !== Math.max(0, Math.min(page, total - cmd.offset))) throw Error('Incomplete ideas page');
  return { total, items };
}

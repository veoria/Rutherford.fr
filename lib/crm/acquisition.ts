import { z } from 'zod';
import { personalize } from './personalize';

const pageSize = 30;
const positive = z.number().int().positive();
const brand = z.enum(['R', 'V']);
const revision = positive.max(999999999);
const read = z.strictObject({
  action: z.literal('acquisition'),
  brand,
  revision,
  offset: z.number().int().min(0).max(100000).multipleOf(pageSize),
});
const change = z.strictObject({
  action: z.literal('acquisitionStatus'),
  brand,
  revision,
  campaign: z.uuid(),
  version: positive.max(2147483647),
  person: positive,
  step: z.number().int().min(0).max(7),
  state: z.enum(['approve', 'done', 'later', 'replied', 'stop']),
  text: z.string().trim().min(1).max(3000).regex(/^(?![\s\S]*[{}]{2})[^\x00-\x08\x0b\x0c\x0e-\x1f]*$/).optional(),
  connected: z.boolean().optional(),
});
function checked(value: z.infer<typeof change>) {
  return value.state === 'approve'
    ? value.text !== undefined && value.connected !== undefined
    : value.text === undefined && value.connected === undefined;
}
const owner = { revision: z.literal(0) };
export const ownerTasks = [read.extend(owner), change.extend(owner).refine(checked)] as const;
export const teamTasks = [read, change.refine(checked)] as const;
export const previewTasks = read.extend({ id: z.uuid() });

const label = z.string().max(360);
const card = z.strictObject({
  campaign: z.uuid(), version: positive, title: label, person: positive,
  step: z.number().int().min(0).max(7), length: positive.max(8),
  channel: z.enum(['invite', 'linkedin', 'call', 'email']),
  due: z.iso.datetime({ offset: true }),
  name: label, orgName: label, valid: z.boolean(), destination: label,
  body: z.string().max(6000), subject: label, approved: z.string().max(6000),
  vars: z.strictObject({ firstName: label, country: label, reseller: label, distributor: label }),
});

function usable(channel: string, value: string) {
  if (channel === 'email') return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
  if (channel === 'call') return /^[+()0-9 .-]{3,55}$/.test(value);
  return /^https:\/\/www\.linkedin\.com\/in\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,98}[a-zA-Z0-9])?$/.test(value);
}

// Only the current step is projected. Never send the contact record, other
// channels, campaign filters or the rest of the sequence to an assignee.
export function acquisitionPage(cmd: z.infer<typeof read>, data: unknown) {
  const { total, items } = z.strictObject({
    brand: z.literal(cmd.brand), revision: z.literal(cmd.revision),
    total: z.number().int().nonnegative(), items: z.array(card).max(pageSize),
  }).parse(data);
  if (items.length !== Math.max(0, Math.min(pageSize, total - cmd.offset))) throw Error('Incomplete page');
  return {
    total,
    items: items.map(({ vars, body, subject, approved, valid, destination, ...item }) => {
      if (item.step >= item.length) throw Error('Invalid step');
      const person = { ...vars, name: item.name, orgName: item.orgName };
      if (!valid || !usable(item.channel, destination))
        return { ...item, valid: false, destination: '', subject: '', body: '', approved: '' };
      return {
        ...item, valid, destination,
        subject: item.channel === 'email' ? personalize(subject, person, cmd.brand) : '',
        body: personalize(body, person, cmd.brand),
        approved: ['invite', 'linkedin'].includes(item.channel) ? approved : '',
      };
    }),
  };
}

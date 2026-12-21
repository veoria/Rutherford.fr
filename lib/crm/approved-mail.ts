import { z } from 'zod';
import { personalize } from './personalize';

const label = z.string().max(360);
export const mailVars = z.strictObject({
  name:label, orgName:label, firstName:label, country:label, reseller:label, distributor:label,
});
const message = z.strictObject({
  subject:z.string().min(1).max(160), body:z.string().min(1).max(3000),
});
const campaignRef = {
  campaign:z.uuid(), version:z.number().int().positive().max(2147483647),
  fingerprint:z.string().regex(/^[0-9a-f]{64}$/),
};
export const mailDecision = z.discriminatedUnion('action', [
  z.strictObject({ action:z.literal('list'),brand:z.literal('R') }),
  z.strictObject({ action:z.literal('approve'),brand:z.literal('R'),...campaignRef }),
  z.strictObject({ action:z.literal('disable'),brand:z.literal('R'),...campaignRef }),
]);
const audience = z.strictObject({
  person:z.number().int().positive(), name:label, orgName:label, email:label, vars:mailVars,
});
const group = z.strictObject({
  ...campaignRef, name:label, enabled:z.boolean(), warning:z.boolean(),
  incidentPerson:z.number().int().positive().nullable().optional(),
  steps:z.array(message.extend({delay:z.number().int().min(0).max(90)})).max(8),
  recipients:z.array(audience).max(30),
});
const listing = z.strictObject({ connected:z.boolean(), campaigns:z.array(group) });

export function renderedMail(template: z.infer<typeof message>, vars:z.infer<typeof mailVars>) {
  const subject = personalize(template.subject, vars, 'R');
  const body = personalize(template.body, vars, 'R');
  // No fallback salutations or invisible edits after a recipient was approved.
  if (!subject.trim() || subject.length > 160 || /[\r\n]/.test(subject) ||
      !body.trim() || body.length > 3000 ||
      /[{}\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(subject + body)) return null;
  return { subject, body };
}

export function previewApprovedMail(data:unknown, sender:string) {
  const list = listing.parse(data);
  return {connected:list.connected, campaigns:list.campaigns.map(({recipients, ...row}) => {
    const seen = new Set([sender.trim().toLowerCase()]);
    let valid = !!recipients.length && !!row.steps.length &&
      row.steps.every((s,i) => i ? s.delay >= 1 : s.delay === 0);
    const people = recipients.map(({ vars,...person }) => {
      const address = person.email.toLowerCase();
      const messages = row.steps.map(step => renderedMail(step,vars));
      if (!z.email().safeParse(address).success || seen.has(address) || messages.some(m=>!m)) valid = false;
      seen.add(address);
      return {...person, messages:messages.filter(m=>m!==null)};
    });
    return {...row, recipients:people, valid};
  })};
}

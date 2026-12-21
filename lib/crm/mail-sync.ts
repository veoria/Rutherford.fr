import { z } from 'zod';
import { personalize } from './personalize';
import { checkMailReplies, MailCheckError, MailPermissionError } from './mail-replies';
import {
  type Settings, exchangeMicrosoft, Reconnect, seal, unseal, verifyMicrosoftAccount,
} from './microsoft';

const vars = z.object({
  firstName: z.string(), name: z.string(), orgName: z.string(),
  country: z.string(), reseller: z.string(), distributor: z.string(),
});
const mailbox = z.object({
  user: z.uuid(), brand: z.literal('R'), email: z.string().email(),
  canSend: z.boolean().default(false),
  account: z.guid(), consentedAt: z.iso.datetime({ offset: true }), lease: z.uuid(), token: z.string().max(32000),
  items: z.array(z.object({
    campaign: z.uuid(), person: z.number().int().positive(),
    step: z.number().int().min(0).max(7), at: z.iso.datetime({ offset: true }),
    recipient: z.string().min(3).max(200), subject: z.string().max(160), vars,
  })).min(1).max(20),
});

type Worker = (request: Record<string, unknown>) => Promise<unknown>;
async function checkBox(db: Worker, settings: Settings, raw: unknown) {
  const box = mailbox.parse(raw);
  const { user, brand, lease, email, account } = box;
  const signal = AbortSignal.timeout(88000);
  const work = box.items.map((item, index) => ({
    key: String(index), consentedAt: box.consentedAt, mailbox: email, email: item.recipient,
    subject: personalize(item.subject, item.vars, brand), sentAt: item.at,
  }));
  let token: string | undefined;
  let result: 'ok' | 'retry' | 'reconnect' = 'retry';
  let found: string[] = [];
  try {
    const refresh = unseal(settings, box.token, box);
    // Keep the original encrypted binding when rotating a refresh credential.
    // This worker only requests read rights, including for a sender's mailbox.
    const grant = await exchangeMicrosoft(settings, { refresh }, signal);
    token = seal(settings, grant.refresh, box);
    const current = await verifyMicrosoftAccount(grant.access, email, signal);
    if (!current || current !== account) throw new Reconnect();
    found = await checkMailReplies(grant.access, work, signal);
    result = 'ok';
  } catch (e) {
    if (e instanceof Reconnect || e instanceof MailPermissionError) {
      result = 'reconnect';
      token = undefined;
    }
    if (e instanceof MailCheckError) found = e.confirmed;
  }
  // The matcher only supplies indices. No Microsoft data gets persisted.
  const replies = box.items.filter((_, i) => found.includes(String(i)))
    .map(({ campaign, person, step }) => ({ campaign, person, step }));
  const saved = await db({ action: 'finish', user, brand, lease, result, replies, ...(token ? { token } : {}) });
  // An explicit disconnect or revocation also invalidates the lease.
  return saved !== null && result !== 'retry';
}

export async function syncMailReplies(db: Worker, settings: Settings) {
  const batch = z.array(z.unknown()).max(6).parse(await db({ action: 'collect' }));
  const updates = await Promise.allSettled(batch.map(box => checkBox(db, settings, box)));
  return updates.every(x => x.status === 'fulfilled' && x.value === true);
}

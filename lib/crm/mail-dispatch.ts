import { z } from 'zod';
import { mailVars, renderedMail } from './approved-mail';
import { checkMailReplies, MailCheckError, MailEvidenceError, MailPermissionError } from './mail-replies';
import {
  exchangeMicrosoft, microsoftSendEnabled, microsoftSettings, Reconnect, seal, unseal, verifyMicrosoftAccount,
} from './microsoft';

const time = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
});
export function officeHours(now: Date) {
  const parts = time.formatToParts(now);
  const day = parts.find(p => p.type === 'weekday')?.value || '';
  const hour = Number(parts.find(p => p.type === 'hour')?.value);
  return ['Mon','Tue','Wed','Thu','Fri'].includes(day) && hour >= 9 && hour < 17;
}

const subject = z.string().min(1).max(160);
const iso = z.iso.datetime({ offset: true });
const delivery = z.strictObject({
  user: z.uuid(), account: z.guid(), email: z.email(), token: z.string().min(1).max(32000),
  lease: z.uuid(), consentedAt: iso, recipient: z.email(), subject,
  body: z.string().min(1).max(3000), vars: mailVars,
  prior: z.array(z.strictObject({ at: iso, subject })).max(7),
});
type Result = 'accepted' | 'unknown' | 'blocked' | 'retry' | 'replied';
type Worker = (request: Record<string, unknown>) => Promise<unknown>;
const success = (data: unknown) => z.object({ok:z.literal(true)}).safeParse(data).success;

// One claim per run. A committed "begin" spends the unique delivery slot,
// including when the Graph response or the final database acknowledgement is lost.
export async function dispatchApprovedMail(
  db: Worker, signal: AbortSignal, now = () => new Date(), exchange = exchangeMicrosoft,
) {
  const settings = microsoftSettings();
  if (!settings || !microsoftSendEnabled() || !officeHours(now())) return true;
  signal.throwIfAborted();
  const raw = await db({action:'claim', brand:'R'});
  if (raw === null) return true;
  const { lease } = z.object({ lease:z.uuid() }).parse(raw);
  const finish = async (result:Result) =>
    success(await db({action:'finish',brand:'R',lease,result})) && (result === 'accepted' || result === 'replied');
  const parsed = delivery.safeParse(raw);
  if (!parsed.success) return finish('blocked');
  const job = parsed.data;
  const mail = renderedMail(job,job.vars);
  if (!mail || job.email.toLowerCase() === job.recipient.toLowerCase()) return finish('blocked');
  const binding = { user:job.user, brand:'R' as const, account:job.account, email:job.email, canSend:true };
  let refresh;
  try { refresh = unseal(settings,job.token,binding); } catch { return finish('blocked'); }
  let grant;
  try {
    grant = await exchange(settings,{refresh},signal,false,true);
    if (await verifyMicrosoftAccount(grant.access,job.email,signal) !== job.account) return finish('blocked');
    const watch = job.prior.map(({at,subject},i) => ({
      key:String(i), sentAt:at, mailbox:job.email, email:job.recipient, consentedAt:job.consentedAt,
      subject:renderedMail({subject,body:'-'},job.vars)?.subject || '',
    }));
    if ((await checkMailReplies(grant.access,watch,signal,true)).length) return finish('replied');
  } catch (e) {
    if (e instanceof MailCheckError && e.confirmed.length) return finish('replied');
    if (e instanceof MailEvidenceError || e instanceof MailPermissionError || e instanceof Reconnect)
      return finish('blocked');
    return finish('retry');
  }
  if (signal.aborted || !officeHours(now()) || !microsoftSendEnabled()) return finish('retry');
  const token = seal(settings,grant.refresh,binding);
  if (!success(await db({ action:'begin',brand:'R',lease,token }))) return false;
  let accepted = false;
  try {
    if (!signal.aborted && officeHours(now())) {
      const response = await fetch('https://graph.microsoft.com/v1.0/me/sendMail',{
        method:'POST', cache:'no-store', redirect:'error',
        signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),
        headers:{Authorization:'Bearer '+grant.access,'Content-Type':'application/json'},
        body:JSON.stringify({
          message:{subject:mail.subject, body:{contentType:'Text',content:mail.body},
            toRecipients:[{emailAddress:{address:job.recipient}}]},
          saveToSentItems:true,
        }),
      });
      accepted = response.status === 202;
      await response.body?.cancel();
    }
  } catch { /* Do not retry an uncertain submission. */ }
  return finish(accepted ? 'accepted' : 'unknown');
}

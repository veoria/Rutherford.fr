import { z } from 'zod';

// Server only. These are completed, individually confirmed e-mail steps, never
// a list of contacts to search for in someone's inbox.
export type MailWatch = {
  key: string;
  email: string;
  subject: string;
  sentAt: string;
  mailbox?: string;
  consentedAt?: string;
};

export class MailPermissionError extends Error {
  constructor() {
    super('Autorisation Microsoft 365 à renouveler.');
  }
}

// A busy conversation must not prevent unrelated, fully checked matches from
// stopping. Never include a Graph error, token, address or message in the error.
export class MailCheckError extends Error {
  constructor(readonly confirmed: string[]) {
    super('Contrôle Microsoft 365 incomplet.');
  }
}

const root = 'https://graph.microsoft.com/v1.0/me';
const sentFields = 'sentDateTime,subject,conversationId,internetMessageId,from,toRecipients,ccRecipients,bccRecipients,isDraft';
const threadFields = 'id,conversationId,receivedDateTime,isDraft,from,sender,subject';
const recipient = z.object({ emailAddress: z.object({ address: z.string().nullish() }).nullish() }).nullish();
const sentRow = z.object({
  isDraft: z.boolean(), sentDateTime: z.string(), subject: z.string().nullish(),
  from: recipient, toRecipients: z.array(recipient), ccRecipients: z.array(recipient), bccRecipients: z.array(recipient),
  conversationId: z.string().nullish(), internetMessageId: z.string().nullish(),
});
const threadRow = z.object({
  id: z.string(), conversationId: z.string(), isDraft: z.boolean(),
  receivedDateTime: z.string().nullish(), from: recipient, sender: recipient, subject: z.string().nullish(),
});
const detail = z.object({
  id: z.string(),
  internetMessageHeaders: z.array(z.object({ name: z.string(), value: z.string() })).max(1000),
});

function graphReader(token: string, signal: AbortSignal) {
  let budget = 100;
  let halted = false;
  let forbidden = false;
  async function get(url: URL): Promise<unknown> {
    if (halted || signal.aborted || --budget < 0) throw Error();
    const response = await fetch(url, {
      method: 'GET', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    forbidden = response.status === 401 || response.status === 403;
    if (forbidden || [429, 503].includes(response.status)) halted = true;
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      throw Error();
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let remaining = 2 * 1024 * 1024;
    let body = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      remaining -= value.byteLength;
      if (remaining < 0) {
        await reader.cancel();
        throw Error();
      }
      body += decoder.decode(value, { stream: true });
    }
  }
  async function list<T>(path: string, select: string, filter: string, schema: z.ZodType<T>) {
    const first = new URL(root + path);
    first.search = '$select=' + select + '&$filter=' + encodeURIComponent(filter) + '&$top=50';
    let url = first;
    const rows: T[] = [];
    const page = z.object({ value: z.array(schema).max(50), '@odata.nextLink': z.string().max(8192).optional() });
    for (let i = 0; i < 5; i++) {
      const data = page.parse(await get(url));
      rows.push(...data.value);
      if (data['@odata.nextLink'] === undefined) return rows;
      // Use Graph's full cursor URL, without letting it change the mailbox,
      // projection, filter or origin of the next authenticated request.
      url = new URL(data['@odata.nextLink']);
      if (url.origin !== first.origin || url.username || url.password || url.hash ||
          url.pathname.toLowerCase() !== first.pathname.toLowerCase()) throw Error();
      const params = url.searchParams;
      for (const key of params.keys()) {
        if (params.getAll(key).length !== 1 || !['$select', '$filter', '$top', '$skip', '$skiptoken'].includes(key))
          throw Error();
      }
      if (params.get('$select') !== select || params.get('$filter') !== filter ||
          (!params.has('$skip') && !params.has('$skiptoken'))) throw Error();
    }
    // A partial sent-items result can hide another matching message.
    throw Error();
  }
  async function headers(id: string) {
    if (!/^[\w+/=-]{1,1024}$/.test(id)) throw Error();
    const data = detail.parse(await get(new URL(root + '/messages/' + encodeURIComponent(id) + '?$select=internetMessageHeaders')));
    if (data.id !== id || !data.internetMessageHeaders.length) throw Error();
    return data.internetMessageHeaders;
  }
  return { list, headers, forbidden: () => forbidden };
}

function address(person: z.infer<typeof recipient>) {
  return person?.emailAddress?.address?.trim().toLowerCase();
}

const autoSubject = /^(?:(?:re|aw|tr|fw|fwd)\s*:\s*)*(?:auto(?:matic)?[ -]?(?:reply|response)|out of (?:the )?office|réponse automatique|absence du bureau|abwesenheitsnotiz|automatische antwort|respuesta automática|risposta automatica|resposta automática|delivery status|undeliverable|read receipt|read:|lu:|non remis)/i;
function replyParent(headers: z.infer<typeof detail>['internetMessageHeaders']) {
  let direct = '';
  let refs = '';
  for (const field of headers) {
    const name = field.name.toLowerCase();
    const value = field.value.trim();
    if (
      (name === 'auto-submitted' && !/^no(?:\s*;|$)/i.test(value)) ||
      (name === 'precedence' && /^(?:bulk|list|junk|auto)/i.test(value)) ||
      (name === 'return-path' && /^<\s*>$/.test(value)) ||
      (name === 'content-type' && /multipart\/report|delivery-status|disposition-notification|text\/calendar/i.test(value)) ||
      (name === 'authentication-results' && /\bdmarc=fail\b/i.test(value)) ||
      /^(?:x-auto-?reply|x-auto-?respond|x-auto-response|x-autoreply-from|x-ms-exchange-inbox-rules-loop|x-failed-recipients|list-id)$/.test(name)
    ) return;
    if (name === 'in-reply-to') {
      if (direct || !/^<[^<>\s]+>$/.test(value)) return;
      direct = value;
    }
    if (name === 'references') {
      if (refs || !value) return;
      refs = value;
    }
  }
  // An older ancestor may belong to a different step of the same thread.
  return direct || refs.match(/<[^<>\s]+>$/)?.[0];
}

const before = 120 * 60_000;
const after = 2 * 60_000;
type Window = { start: number; end: number; tasks: MailWatch[] };
function consentTime(task: MailWatch) {
  if (task.consentedAt === undefined) return 0;
  const iso = z.iso.datetime({ offset: true }).parse(task.consentedAt);
  // PostgreSQL can send microseconds. Never round a consent boundary down.
  return Date.parse(iso) + (/\.\d{3}\d*[1-9]/.test(iso) ? 1 : 0);
}
function windows(tasks: MailWatch[]) {
  const ranges: Window[] = [];
  // One mailbox per batch. If timestamps disagree, use the most recent consent.
  const consent = Math.max(...tasks.map(consentTime));
  if (!Number.isFinite(consent)) throw Error();
  for (const task of [...tasks].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt))) {
    const time = Date.parse(task.sentAt);
    if (!Number.isFinite(time)) throw Error();
    if (time < consent || time + after > Date.now() || !task.subject.trim() || /[{}]{2}/.test(task.subject)) continue;
    const last = ranges[ranges.length - 1];
    if (last && time - before <= last.end && time + after - last.start < 4 * 3600_000) {
      last.tasks.push(task);
      last.end = time + after;
    } else ranges.push({ start: Math.max(consent, time - before), end: time + after, tasks: [task] });
  }
  return ranges;
}

type Match = { task: MailWatch; id: string; thread: string; time: number };
function matchSent(task: MailWatch, rows: z.infer<typeof sentRow>[]): Match | undefined {
  const confirmed = Date.parse(task.sentAt);
  const email = task.email.toLowerCase();
  const matches = rows.filter((s) => {
    const at = Date.parse(s.sentDateTime);
    return !s.isDraft && at >= confirmed - before && at <= confirmed + after &&
      s.subject === task.subject && s.toRecipients.length === 1 && address(s.toRecipients[0]) === email &&
      !s.ccRecipients.length && !s.bccRecipients.length &&
      address(s.from) !== email && (!task.mailbox || address(s.from) === task.mailbox.toLowerCase());
  });
  if (matches.length !== 1) return;
  const { conversationId: thread, internetMessageId: id, sentDateTime } = matches[0];
  if (!thread || !/^[\w+/=-]{1,1024}$/.test(thread) || !id || !/^<[^<>\s]{1,1024}>$/.test(id)) return;
  return { task, id, thread, time: Date.parse(sentDateTime) };
}

// A manual check may return no match. Automatic follow-ups require positive
// evidence of each original send and a conversation without other inbound mail.
export class MailEvidenceError extends Error {}

export async function checkMailReplies(accessToken: string, tasks: MailWatch[], signal: AbortSignal, forDispatch = false): Promise<string[]> {
  if (!tasks.length) return [];
  const confirmed = new Set<string>();
  const matched = new Set<string>();
  let ambiguous = false;
  const graph = graphReader(accessToken, signal);
  let incomplete = false;
  try {
    if (!accessToken || tasks.length > 20 || signal.aborted) throw Error();
    const threads = new Map<string, Match[]>();
    for (const range of windows(tasks)) {
      try {
        const filter = 'sentDateTime ge ' + new Date(range.start).toISOString() +
          ' and sentDateTime le ' + new Date(range.end).toISOString();
        const rows = await graph.list('/mailFolders/sentitems/messages', sentFields, filter, sentRow);
        const sent = rows.filter((s) => Date.parse(s.sentDateTime) >= range.start);
        for (const task of range.tasks) {
          const match = matchSent(task, sent);
          if (!match) continue;
          if (tasks.some((other) => other !== task && other.email.toLowerCase() === task.email.toLowerCase() &&
                other.subject === task.subject && Math.abs(Date.parse(other.sentAt) - Date.parse(task.sentAt)) <= before + after))
            continue;
          const group = threads.get(match.thread) ?? [];
          matched.add(match.id);
          group.push(match);
          threads.set(match.thread, group);
        }
      } catch {
        incomplete = true;
      }
    }
    for (const [thread, group] of threads) {
      try {
        // Even a long-running conversation must not return pre-consent metadata.
        const earliest = new Date(Math.min(...group.map(m => m.time))).toISOString();
        const filter = "receivedDateTime gt " + earliest + " and conversationId eq '" + thread + "'";
        const messages = await graph.list('/messages', threadFields, filter, threadRow);
        let remaining = 8;
        const seen = new Set<string>();
        for (const message of messages) {
          if (message.isDraft) continue;
          const from = address(message.from);
          if (forDispatch && (!from || message.conversationId !== thread ||
              group.some(m => from !== m.task.mailbox?.toLowerCase()))) ambiguous = true;
          if (message.conversationId !== thread || autoSubject.test(message.subject || '')) continue;
          if (!from || from !== address(message.sender) || /^(mailer-daemon|postmaster)@/.test(from)) continue;
          const received = Date.parse(message.receivedDateTime || '');
          const targets = group.filter((m) => !confirmed.has(m.task.key) &&
            received > m.time && m.task.email.toLowerCase() === from);
          if (!targets.length || seen.has(message.id)) continue;
          seen.add(message.id);
          if (--remaining < 0) throw Error();
          try {
            const parent = replyParent(await graph.headers(message.id));
            const target = targets.find((m) => m.id === parent);
            if (target) confirmed.add(target.task.key);
          } catch {
            // A message can have moved between the listing and the header GET.
            incomplete = true;
          }
        }
      } catch {
        incomplete = true;
      }
    }
  } catch {
    incomplete = true;
  }
  if (graph.forbidden()) throw new MailPermissionError();
  if (incomplete || signal.aborted) throw new MailCheckError([...confirmed]);
  if (forDispatch && !confirmed.size && (matched.size !== tasks.length || ambiguous)) throw new MailEvidenceError();
  return [...confirmed];
}

import { z } from 'zod';
import { getAdminAccess } from '../admin-access';
import { sameSiteWrite } from '../admin-policy';
import { createSupabaseAdminClient } from '../supabase/server';
import { type Manager, crmArgs, deny, hosted, privateHeaders } from './access';
import {
  beginMicrosoft, exchangeMicrosoft, microsoftSendEnabled, microsoftSettings, readMicrosoftState, seal,
  stateCookie, verifyMicrosoftAccount,
} from './microsoft';

const status = z.strictObject({
  profileOnly: z.boolean().default(false), email: z.string().email(), connected: z.boolean(), needsReconnect: z.boolean(),
  sendEligible: z.boolean().default(false), canSend: z.boolean().default(false),
  checkedAt: z.iso.datetime({ offset: true }).nullable(),
});
const command = z.strictObject({ action: z.enum(['start', 'startSend', 'disconnect', 'status']), brand: z.literal('R') });

async function mailbox(user: Manager, request: Record<string, unknown>) {
  const { data, error } = await createSupabaseAdminClient().rpc('team_crm_mailbox', {
    ...crmArgs(user), request: microsoftSendEnabled() ? { ...request, sendStatus: true } : request,
  });
  if (error) throw Error('Mailbox unavailable');
  if (!data) return null;
  const { sendEligible, canSend, ...current } = status.parse(data);
  if (current.email !== user.email.toLowerCase()) return null;
  const sendAvailable = sendEligible && !current.profileOnly && microsoftSendEnabled() && !!microsoftSettings();
  return {
    ...current, sendAvailable,
    canSend: sendAvailable && canSend && current.connected && !current.needsReconnect,
  };
}

function cookie(value: string) {
  return stateCookie + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + (value ? 600 : 0);
}

export async function mailboxPost(req: Request) {
  if (!hosted(req)) return deny(404);
  if (!sameSiteWrite(req.headers) || req.headers.get('x-crm-request') !== '1') return deny();
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(req.headers.get('content-length')) > 1024) return deny(413);
  try {
    const raw = await req.text();
    if (raw.length > 1024) return deny(413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return deny(400); }
    const parsed = command.safeParse(body);
    if (!parsed.success) return deny(400);
    const { brand, action } = parsed.data;
    const user = await getAdminAccess();
    if (!user.ok) return deny(user.reason === 'unauthenticated' ? 401 : 403);
    const canSend = action === 'startSend';
    const starting = action === 'start' || canSend;
    const data = await mailbox(user, { brand, action: starting ? 'status' : action });
    if (!data) return deny();
    const settings = microsoftSettings();
    if (starting) {
      if (canSend && !data.sendAvailable) return deny();
      if (!settings) return deny(503);
      const pending = beginMicrosoft(settings, user.userId, user.sessionId, brand, data.profileOnly, canSend);
      return Response.json({ url: pending.url }, { headers: { ...privateHeaders, 'Set-Cookie': cookie(pending.cookie) } });
    }
    const headers = new Headers(privateHeaders);
    if (action === 'disconnect') headers.set('Set-Cookie', cookie(''));
    return Response.json({ ...data, configured: Boolean(settings) }, { headers });
  } catch {
    return deny(503);
  }
}

export async function mailboxCallback(req: Request) {
  if (!hosted(req)) return deny(404);
  const settings = microsoftSettings();
  const values = req.headers.get('cookie')?.split(/;\s*/).filter(c => c.startsWith(stateCookie + '=')) || [];
  if (!settings || values.length !== 1) return deny(400);
  const params = new URL(req.url).searchParams;
  const user = await getAdminAccess().catch(() => null);
  if (!user?.ok) return deny(401);
  let pending;
  try {
    pending = readMicrosoftState(settings, values[0].slice(stateCookie.length + 1), params, user.userId, user.sessionId);
  } catch {
    return deny(400);
  }
  const { brand, verifier, canSend } = pending;
  const finish = (outcome: 'connected' | 'denied' | 'failed' | 'mismatch') => {
    const path = user.canManage ? '/admin/crm' : '/account/crm';
    const location = 'https://rutherford.fr' + path + '?outlook=' + outcome + '&company=' + brand + '#day';
    return new Response(null, { status: 303, headers: { ...privateHeaders, Location: location, 'Set-Cookie': cookie('') } });
  };
  if (params.has('company') || params.has('brand') || params.has('canSend') || params.has('action')) return finish('failed');
  if (params.has('error')) return finish(params.get('error') === 'access_denied' ? 'denied' : 'failed');
  const code = params.get('code');
  if (!code || code.length > 16000 || params.getAll('code').length !== 1) return finish('failed');
  try {
    const before = await mailbox(user, { brand, action: 'status' });
    if (!before || before.profileOnly !== pending.profileOnly || (canSend && !before.sendAvailable)) return finish('denied');
    const signal = AbortSignal.timeout(16000);
    const { access, refresh } = await exchangeMicrosoft(settings, { code, verifier }, signal, before.profileOnly, canSend);
    const account = await verifyMicrosoftAccount(access, before.email, signal);
    if (!account) return finish('mismatch');
    const credential = before.profileOnly ? {} : {
      token: seal(settings, refresh, { user: user.userId, brand, account, email: before.email, canSend }),
      ...(canSend ? { canSend: true } : {}),
    };
    const saved = await mailbox(user, { action: 'connect', brand, account, email: before.email, ...credential });
    return finish(saved?.connected && saved.canSend === canSend ? 'connected' : 'failed');
  } catch {
    return finish('failed');
  }
}

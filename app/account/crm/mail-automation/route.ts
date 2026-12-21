import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { deny, hosted, privateHeaders } from '@/lib/crm/access';
import { mailDecision, previewApprovedMail } from '@/lib/crm/approved-mail';
import { microsoftSendEnabled, microsoftSettings } from '@/lib/crm/microsoft';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!hosted(req)) return deny(404);
  if (req.headers.get('x-crm-request') !== '1' || !sameSiteWrite(req.headers)) return deny();
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(req.headers.get('content-length')) > 1024) return deny(413);
  try {
    const user = await getAdminAccess();
    if (!user.ok) return deny(user.reason === 'unauthenticated' ? 401 : 403);
    const text = await req.text();
    if (text.length > 1024) return deny(413);
    let cmd;
    try { cmd = mailDecision.parse(JSON.parse(text)); } catch { return deny(400); }
    const db = createSupabaseAdminClient();
    const available = microsoftSendEnabled() && Boolean(microsoftSettings());
    async function run(body:object) {
      const { data, error } = await db.rpc('crm_mail_automation', {
        request:{ ...body, actor:user.ok ? user.userId : null, session:user.ok ? user.sessionId : null },
      });
      if (error) throw Error();
      return data;
    }
    if (cmd.action !== 'disable') {
      // Validate every final subject, text and destination before approval. The
      // DB then rechecks the digest, grant, mailbox and revision under lock.
      const raw = await run({action:'list',brand:'R'});
      if (!raw) return deny();
      const preview = previewApprovedMail(raw,user.email);
      if (cmd.action === 'list') return Response.json({
        connected:available && preview.connected, campaigns:preview.campaigns,
      }, {headers:privateHeaders});
      if (!available || !preview.connected || !preview.campaigns.some(c =>
          !c.enabled && !c.warning && c.valid && c.campaign === cmd.campaign &&
          c.version === cmd.version && c.fingerprint === cmd.fingerprint)) return deny(409);
    }
    const saved = await run(cmd);
    if (!saved) return deny();
    if (saved.ok !== true) return deny(409);
    return Response.json({ok:true},{headers:privateHeaders});
  } catch { return deny(503); }
}

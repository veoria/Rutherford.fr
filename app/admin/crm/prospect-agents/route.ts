import { z } from 'zod';
import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { agentSettings } from '@/lib/crm/prospect-agents';

export const dynamic = 'force-dynamic';

const command = z.strictObject({
  brand: z.enum(['R','V']), campaign: z.uuid(),
  version: z.number().int().positive().max(2147483647), enabled: z.boolean().optional(),
});
const reply = z.strictObject({ enabled: z.boolean(), ready: z.number().int().nonnegative() });

export async function POST(req: Request) {
  if (!hosted(req)) return deny(404);
  if (req.headers.get('x-crm-request') !== '1' || !sameSiteWrite(req.headers)) return deny();
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(req.headers.get('content-length')) > 1024) return deny(413);
  try {
    const user = await getAdminAccess();
    if (!user.ok || !user.canManage) return deny();
    const text = await req.text();
    if (text.length > 1024) return deny(413);
    let cmd;
    try { cmd = command.parse(JSON.parse(text)); } catch { return deny(400); }
    if (!(await crmScopes(user)).includes(cmd.brand)) return deny();
    const settings = agentSettings(cmd.brand);
    const configured = Boolean(settings);
    if (cmd.enabled && !configured) return deny(409);
    const { data, error } = await createSupabaseAdminClient().rpc('crm_prospect_agents', {
      request: { action: 'settings', actor: user.userId, session: user.sessionId, ...cmd },
    });
    if (error) return deny(503);
    if (!data || data.conflict) return deny(409);
    return Response.json({ ...reply.parse(data), configured, gateway:settings?.gateway === true }, { headers: privateHeaders });
  } catch { return deny(503); }
}

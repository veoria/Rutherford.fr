import { getAdminAccess } from '../admin-access';
import { sameSiteWrite } from '../admin-policy';
import { enabled } from '../mcp/config';
import { createSupabaseAdminClient } from '../supabase/server';
import { crmArgs, deny, hosted, privateHeaders } from './access';
import { adminRequest, teamRequest, done, results, teamRights, workspacePage } from './team';

export async function teamApi(req: Request, kind: 'admin' | 'staff') {
  if (!hosted(req)) return deny(404);
  if (req.headers.get('x-crm-request') !== '1' || !sameSiteWrite(req.headers)) return deny();
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(req.headers.get('content-length')) > 32000) return deny(413);
  try {
    const user = await getAdminAccess();
    if (!user.ok) return deny(user.reason === 'unauthenticated' ? 401 : 403);
    const admin = kind === 'admin';
    if (admin && !user.canManage) return deny();
    const raw = await req.text();
    if (raw.length > 32000) return deny(413);
    let parsed;
    try {
      parsed = (admin ? adminRequest : teamRequest).safeParse(JSON.parse(raw));
    } catch {
      return deny(400);
    }
    if (!parsed.success) return deny(400);
    const cmd = parsed.data;
    const rpc = admin ? 'admin_crm_team' : cmd.action === 'workspace' ? 'team_crm_workspace' : 'team_crm_web';
    const { data, error } = await createSupabaseAdminClient().rpc(rpc, {
      ...crmArgs(user),
      request: cmd,
    });
    if (error) return deny(503);
    if (!data) return deny();
    if (data.conflict) return deny(409);
    let reply;
    if (admin && cmd.action === 'list') reply = { ...data, mcpEnabled: enabled() };
    else if (cmd.action === 'me') reply = { ...teamRights.parse(data), email: user.email, mcpEnabled: enabled() };
    else if (cmd.action === 'search') reply = results.parse(data);
    else if (cmd.action === 'workspace') reply = workspacePage(cmd, data);
    else reply = done.parse(data);
    return Response.json(reply, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

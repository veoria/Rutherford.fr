import { getAdminAccess } from '../admin-access';
import { sameSiteWrite } from '../admin-policy';
import { enabled } from '../mcp/config';
import { createSupabaseAdminClient } from '../supabase/server';
import { crmArgs, deny, hosted, privateHeaders } from './access';
import { dashboardResponse } from './team-dashboard';
import { acquisitionPage } from './acquisition';
import { agentSettings } from './prospect-agents';
import { automatedCampaigns } from './automation-status';
import { ideasPage } from './ideas';
import {
  adminRequest,
  previewRequest,
  previewRights,
  teamRequest,
  done,
  results,
  teamRights,
  workspacePage,
} from './team';

export async function teamApi(req: Request, kind: 'admin' | 'staff' | 'preview') {
  if (!hosted(req)) return deny(404);
  if (req.headers.get('x-crm-request') !== '1' || !sameSiteWrite(req.headers)) return deny();
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(req.headers.get('content-length')) > 32000) return deny(413);
  try {
    const user = await getAdminAccess();
    if (!user.ok) return deny(user.reason === 'unauthenticated' ? 401 : 403);
    if (kind !== 'staff' && !user.canManage) return deny();
    const raw = await req.text();
    if (raw.length > 32000) return deny(413);
    let parsed;
    try {
      const schema = { admin: adminRequest, staff: teamRequest, preview: previewRequest }[kind];
      parsed = schema.safeParse(JSON.parse(raw));
    } catch {
      return deny(400);
    }
    if (!parsed.success) return deny(400);
    const cmd = parsed.data;
    const dashboard = cmd.action === 'day' || cmd.action === 'overview' || cmd.action === 'dayStatus';
    const acquisition = cmd.action === 'acquisition' || cmd.action === 'acquisitionStatus';
    const ideas = cmd.action === 'ideas' || cmd.action === 'suggest' || cmd.action === 'decide';
    let rpc = {
      preview: 'admin_crm_preview',
      admin: 'admin_crm_team',
      staff: cmd.action === 'workspace' ? 'team_crm_workspace' : 'team_crm_web',
    }[kind];
    if (ideas) rpc = 'team_crm_ideas';
    else if (acquisition) rpc = 'team_crm_acquisition';
    else if (dashboard) rpc = 'team_crm_dashboard';
    const db = createSupabaseAdminClient();
    const { data, error } = await db.rpc(rpc, {
      ...crmArgs(user),
      request: cmd,
    });
    if (error) return deny(503);
    if (!data) return deny();
    if (data.conflict) return deny(409);
    let reply;
    if (cmd.action === 'ideas') {
      reply = ideasPage(cmd, data);
    } else if (cmd.action === 'acquisition') {
      const queue = acquisitionPage(cmd, data);
      const ids = queue.items.filter(i => i.channel === 'email').map(i => i.campaign);
      const automated = await automatedCampaigns(db, cmd.brand, ids);
      const items = queue.items.filter(i => i.valid && !i.approved && !automated.has(i.campaign))
        .map(({campaign,version,person,step}) => ({campaign,version,person,step}));
      let suggestions: unknown = [];
      if (kind !== 'preview' && agentSettings(cmd.brand) && items.length) {
        // A provider outage should never prevent access to the approved campaign text.
        const result = await Promise.resolve(db.rpc('crm_prospect_agents', {
          request: { action:'suggestions', brand:cmd.brand, actor:user.userId, session:user.sessionId,
            revision:cmd.revision, items },
        })).catch(() => null);
        if (result && !result.error) suggestions = result.data;
      }
      reply = acquisitionPage(cmd, data, suggestions, automated);
    } else if (cmd.action === 'day' || cmd.action === 'overview') {
      reply = dashboardResponse(cmd, data);
    } else if (kind === 'preview' && cmd.action === 'me' && 'revision' in cmd) {
      const member = previewRights.parse(data);
      if (member.revision !== cmd.revision) return deny();
      reply = { ...member, mcpEnabled: enabled() };
    } else if (kind === 'admin' && cmd.action === 'list') reply = { ...data, mcpEnabled: enabled() };
    else if (cmd.action === 'me')
      reply = { ...teamRights.parse(data), email: user.email, mcpEnabled: enabled() };
    else if (cmd.action === 'search') reply = results.parse(data);
    else if (cmd.action === 'workspace') reply = workspacePage(cmd, data);
    else reply = done.parse(data);
    return Response.json(reply, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

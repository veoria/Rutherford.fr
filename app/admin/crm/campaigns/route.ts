import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { campaignRequest } from '@/lib/crm/campaigns';
import { automatedCampaigns } from '@/lib/crm/automation-status';

export const dynamic = 'force-dynamic';

// Private planner only. No credentials or calls to delivery providers.
export async function POST(request: Request) {
  if (!hosted(request)) return deny(404);
  if (request.headers.get('x-crm-request') !== '1' || !sameSiteWrite(request.headers)) return deny();
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(request.headers.get('content-length')) > 120000) return deny(413);
  try {
    const admin = await getAdminAccess();
    if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
    const scopes = await crmScopes(admin);
    if (!scopes.length) return deny();
    const body = await request.text();
    if (body.length > 120000) return deny(413);
    let command;
    try {
      command = campaignRequest(JSON.parse(body));
    } catch {
      return deny(400);
    }
    if (!command) return deny(400);
    if (!scopes.includes(command.brand)) return deny();
    const db = createSupabaseAdminClient();
    const { data, error } = await db.rpc('admin_crm_campaigns', {
      ...crmArgs(admin),
      request: command,
    });
    if (error?.code === '23514' && error.message === 'Invalid campaign assignee')
      return Response.json({ error: 'assignee' }, { headers: privateHeaders });
    if (error) return deny(503);
    if (!data) return deny(403);
    if (data.campaign?.id && data.campaign.steps?.some((s: {channel:string}) => s.channel === 'email')) {
      const managed = await automatedCampaigns(db, command.brand, [data.campaign.id]);
      if (managed.has(data.campaign.id)) {
        data.campaign.automated = true;
        if (Array.isArray(data.rows)) for (const row of data.rows) row.automated = true;
      }
    }
    if ((await crmScopes(admin)).join('') !== scopes.join('')) return deny();
    return Response.json(data, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { buildDay, dayRequest } from '@/lib/crm/briefing';
import { history } from '@/lib/crm/history';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// A completion or deferral changes this administrator's task list only.
export async function POST(request: Request) {
  if (!hosted(request)) return deny(404);
  if (request.headers.get('x-crm-request') !== '1' || !sameSiteWrite(request.headers)) return deny();
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(request.headers.get('content-length')) > 1024) return deny(413);
  try {
    const admin = await getAdminAccess();
    if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
    const scopes = await crmScopes(admin);
    if (!scopes.length) return deny();
    const body = await request.text();
    if (body.length > 1024) return deny(413);
    let command;
    try {
      command = dayRequest(JSON.parse(body));
    } catch {
      return deny(400);
    }
    if (!command) return deny(400);
    if (!scopes.includes(command.brand)) return deny();
    const { data, error } = await createSupabaseAdminClient().rpc('admin_crm_day', {
      ...crmArgs(admin),
      request: command,
    });
    if (error) return deny(503);
    if (!data) return deny(403);
    const response =
      command.action === 'list'
        ? buildDay(command.brand, data, command.brand === 'R' ? await history() : new Map())
        : data;
    if ((await crmScopes(admin)).join('') !== scopes.join('')) return deny();
    return Response.json(response, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { partiesRequest } from '@/lib/crm/parties';

export const dynamic = 'force-dynamic';

// Links are stored only in the private CRM. Every request rechecks the deal and tenant in SQL.
export async function POST(request: Request) {
  if (!hosted(request)) return deny(404);
  if (request.headers.get('x-crm-request') !== '1' || !sameSiteWrite(request.headers)) return deny();
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(request.headers.get('content-length')) > 10000) return deny(413);
  try {
    const admin = await getAdminAccess();
    if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
    const scopes = await crmScopes(admin);
    if (!scopes.length) return deny();
    const body = await request.text();
    if (body.length > 10000) return deny(413);
    let command;
    try {
      command = partiesRequest(JSON.parse(body));
    } catch {
      return deny(400);
    }
    if (!command) return deny(400);
    if (!scopes.includes(command.brand)) return deny();
    const { data, error } = await createSupabaseAdminClient().rpc('admin_crm_parties', {
      ...crmArgs(admin),
      request: command,
    });
    if (error) return deny(503);
    if (!data) return deny(403);
    if ((await crmScopes(admin)).join('') !== scopes.join('')) return deny();
    return Response.json(data, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

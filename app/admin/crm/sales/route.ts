import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { salesRequest, salesReport } from '@/lib/crm/sales';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!hosted(request)) return deny(404);
  if (request.headers.get('x-crm-request') !== '1' || !sameSiteWrite(request.headers)) return deny();
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(request.headers.get('content-length')) > 256) return deny(413);
  try {
    const admin = await getAdminAccess();
    if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
    if ((await crmScopes(admin)).join('') !== 'RV') return deny();
    const body = await request.text();
    if (body.length > 256) return deny(413);
    try {
      if (!salesRequest.safeParse(JSON.parse(body)).success) return deny(400);
    } catch {
      return deny(400);
    }
    const { data, error } = await createSupabaseAdminClient().rpc('admin_crm_sales', crmArgs(admin));
    if (error) return deny(503);
    if (!data || (await crmScopes(admin)).join('') !== 'RV') return deny();
    const result = salesReport.safeParse(data);
    if (!result.success) return deny(503);
    return Response.json(result.data, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

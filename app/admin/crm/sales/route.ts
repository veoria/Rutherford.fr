import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { projectSales } from '@/lib/crm/reseller-profile';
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
    let view;
    try {
      const parsed = salesRequest.safeParse(JSON.parse(body));
      if (!parsed.success) return deny(400);
      view = parsed.data.view;
    } catch {
      return deny(400);
    }
    const db = createSupabaseAdminClient();
    const { data, error } = await db.rpc('admin_crm_sales', crmArgs(admin));
    if (error) return deny(503);
    if (!data || (await crmScopes(admin)).join('') !== 'RV') return deny();
    const result = salesReport.safeParse(data);
    if (!result.success) return deny(503);
    const payload = await projectSales(db, result.data, view);
    if (view === 'resellers' && (await crmScopes(admin)).join('') !== 'RV') return deny();
    return Response.json(payload, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

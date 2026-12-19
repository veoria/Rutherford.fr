import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { parseContactFilters } from '@/lib/crm/contacts';

export const dynamic = 'force-dynamic';

// Read-only POST keeps names, email addresses and search terms out of URLs.
export async function POST(request: Request) {
  if (!hosted(request)) return deny(404);
  if (request.headers.get('x-crm-request') !== '1' || !sameSiteWrite(request.headers)) return deny();
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(request.headers.get('content-length')) > 6000) return deny(413);
  try {
    const admin = await getAdminAccess();
    if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
    const scopes = await crmScopes(admin);
    if (!scopes.length) return deny();
    const body = await request.text();
    if (body.length > 6000) return deny(413);
    let filters;
    try {
      filters = parseContactFilters(JSON.parse(body));
    } catch {
      return deny(400);
    }
    if (!filters) return deny(400);
    if (filters.brand === 'A' ? scopes.length !== 2 : !scopes.some((b) => b === filters.brand)) return deny();
    const { data, error } = await createSupabaseAdminClient().rpc('admin_crm_contacts', {
      ...crmArgs(admin),
      filters,
    });
    if (error || !data) return deny(503);
    if ((await crmScopes(admin)).join('') !== scopes.join('')) return deny();
    return Response.json(data, { headers: privateHeaders });
  } catch {
    return deny(503);
  }
}

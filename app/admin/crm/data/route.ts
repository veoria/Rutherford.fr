import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { type Snapshot, project } from '@/lib/crm/model';
import { refresh } from '@/lib/crm/refresh';
import { catalogSources, visibleCatalogs } from '@/lib/crm/catalog';
import { history } from '@/lib/crm/history';
import { billingInfo } from '@/lib/crm/order-notes';
import { readPressTraces } from '@/lib/crm/press-traces';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
async function serve(request: Request) {
  if (!hosted(request)) return deny(404);
  const post = request.method === 'POST';
  if (request.headers.get('x-crm-request') !== '1' || (post && !sameSiteWrite(request.headers)))
    return deny();
  try {
    const a = await getAdminAccess();
    if (!a.ok) return deny(a.reason === 'unauthenticated' ? 401 : 403);
    const scopes = await crmScopes(a);
    if (!scopes.length) return deny();
    if (request.method === 'HEAD')
      return new Response(null, {
        status: 204,
        headers: { ...privateHeaders, 'X-CRM-Scope': scopes.join('') },
      });
    const db = createSupabaseAdminClient();
    const { data, error } = await db.rpc('admin_crm_read', crmArgs(a));
    if (error || !data) return deny(503);
    const parts: Snapshot[] = data;
    if (post) {
      if (parts.some((p) => Date.now() - Date.parse(p.as_of) < 60000)) return deny(429);
      const payload = await refresh(parts, process.env.PIPEDRIVE_API_TOKEN || '');
      const saved = await db.rpc('admin_crm_refresh', { ...crmArgs(a), payload });
      return deny(saved.error || saved.data !== true ? 503 : 204);
    }
    const records = scopes.includes('R') ? await history() : new Map();
    const projection = project(scopes, parts, records);
    const sources = catalogSources().filter((s) => scopes.includes(s.company));
    const { data: catalogs } = sources.length ? await db.rpc('admin_crm_catalogs', crmArgs(a)) : { data: [] };
    const products = visibleCatalogs(scopes, sources, catalogs || []);
    const notes = await db.rpc('admin_crm_order_notes', crmArgs(a));
    const billing = billingInfo(scopes, projection.ds, notes.error ? null : notes.data);
    const presses = await readPressTraces(scopes, () => db.rpc('admin_crm_press_traces', crmArgs(a)));
    if ((await crmScopes(a)).join('') !== scopes.join('')) return deny();
    return Response.json(
      { ...projection, ...billing, ...presses, catalogs: products, configured: sources.map((s) => s.company) },
      { headers: privateHeaders },
    );
  } catch {
    console.error(post ? 'CRM refresh unavailable' : 'CRM read unavailable');
    return deny(503);
  }
}
export { serve as GET, serve as HEAD, serve as POST };

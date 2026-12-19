import { getAdminAccess } from '@/lib/admin-access';
import { crmScopes, deny, hosted, privateHeaders } from '@/lib/crm/access';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  if (!hosted(request)) return deny(404);
  const access = await getAdminAccess();
  if (!access.ok) {
    if (access.reason === 'forbidden') return deny(403);
    const part =
      access.reason === 'unauthenticated'
        ? 'sign-in'
        : access.reason === 'needs_2fa_setup'
          ? 'security'
          : 'verify-2fa';
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: 'https://rutherford.fr/account/' + part + '?next=/admin/crm' },
    });
  }
  if (!(await crmScopes(access)).length) return deny();
  return new Response(
    '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Rutherford CRM · Administration</title><link rel="stylesheet" href="/internal-crm/main.css?v=3"></head><body><main id="root"><div class="empty" role="status">Ouverture du CRM…</div></main><script defer src="/internal-crm/main.js?v=3"></script></body></html>',
    { headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

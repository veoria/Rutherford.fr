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
    '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Rutherford CRM · Administration</title><link rel="stylesheet" href="/internal-crm/main.css?v=21"></head><body><main id="root"><div class="empty" role="status">Ouverture du CRM…</div></main><script defer src="/internal-crm/main.js?v=21"></script></body></html>',
    // WebKit sends Origin: null on same-origin POSTs under no-referrer.
    // Keep the API's strict origin check and suppress cross-origin referrers.
    { headers: { ...privateHeaders, 'Content-Security-Policy': privateHeaders['Content-Security-Policy'] + "; media-src 'self'", 'Referrer-Policy': 'same-origin', 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

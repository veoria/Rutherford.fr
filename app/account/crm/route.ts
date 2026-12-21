import { getAdminAccess } from '@/lib/admin-access';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { teamRights } from '@/lib/crm/team';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  if (!hosted(req)) return deny(404);
  const headers = {
    ...privateHeaders,
    'Referrer-Policy': 'same-origin',
    'Content-Type': 'text/html; charset=utf-8',
  };
  const user = await getAdminAccess();
  if (!user.ok) {
    if (user.reason === 'forbidden') return deny();
    const step =
      user.reason === 'unauthenticated'
        ? 'sign-in'
        : user.reason === 'needs_2fa_setup'
          ? 'security'
          : 'verify-2fa';
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: 'https://rutherford.fr/account/' + step + '?next=/account/crm' },
    });
  }
  const { data, error } = await createSupabaseAdminClient().rpc('team_crm_web', {
    ...crmArgs(user),
    request: { action: 'me' },
  });
  if (error) return deny(503);
  if (!teamRights.safeParse(data).success)
    return new Response(
      '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accès équipe</title><body style="font:16px/1.6 system-ui;margin:10vh auto;max-width:32em;padding:1em"><h1>CRM équipe</h1><p>Aucun accès actif pour ce compte. Adressez-vous à votre administrateur.</p><a href="/account">Retour au compte</a></body></html>',
      { headers, status: 403 }
    );
  return new Response(
    '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>CRM · Espace équipe</title><link rel="stylesheet" href="/internal-crm/team.css?v=1"></head><body><main id="root"></main><script defer src="/internal-crm/team.js?v=1"></script></body></html>',
    { headers }
  );
}

import type { AdminAccess } from '@/lib/admin-access';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { type Company, companies } from './model';

export type Manager = Extract<AdminAccess, { ok: true }>;
export const crmArgs = (a: Manager) => ({ actor_id: a.userId, session_id: a.sessionId });

export async function crmScopes(a: Manager): Promise<Company[]> {
  if (!a.canManage) return [];
  try {
    const { data, error } = await createSupabaseAdminClient().rpc('admin_crm_scope', crmArgs(a));
    if (error || !Array.isArray(data)) return [];
    return companies.filter((b) => data.includes(b));
  } catch {
    return [];
  }
}

export const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'",
  Vary: 'Cookie',
};
export function hosted(request: Request) {
  return (
    process.env.VERCEL_ENV === 'production' &&
    request.headers.get('host') === 'rutherford.fr' &&
    request.headers.get('x-forwarded-proto') === 'https'
  );
}
export function deny(status = 403) {
  return new Response(null, { status, headers: privateHeaders });
}

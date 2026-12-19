// Server only. No privileges derived from cookies alone or editable user metadata.
import { headers } from 'next/headers';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server';
import { accountTypeFromDomain } from '@/lib/account-type';
import { adminPolicy, sameSiteWrite } from './admin-policy';

const SUPER_ADMIN_EMAILS = (process.env.SUPER_ADMIN_EMAILS ?? 'fx@rutherford.fr')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email && SUPER_ADMIN_EMAILS.includes(email.toLowerCase()));
}

export type AdminAccess =
  | { ok: true; userId: string; email: string; sessionId: string; canManage: boolean; isSuperAdmin: boolean }
  | { ok: false; reason: 'unauthenticated' | 'forbidden' | 'needs_2fa_setup' | 'needs_2fa_challenge' };

export async function getAdminAccess(): Promise<AdminAccess> {
  const db = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user?.email) return { ok: false, reason: 'unauthenticated' };
  const [{ data: verified, error: tokenError }, { data: profile, error: profileError }] = await Promise.all([
    db.auth.getClaims(),
    db.from('profiles').select('account_type,is_admin').eq('id', user.id).maybeSingle(),
  ]);
  const claims = verified?.claims;
  if (
    tokenError ||
    !claims ||
    claims.sub !== user.id ||
    claims.role !== 'authenticated' ||
    claims.client_id ||
    typeof claims.session_id !== 'string' ||
    !claims.session_id
  ) {
    return { ok: false, reason: 'unauthenticated' };
  }
  if (profileError || !profile) return { ok: false, reason: 'forbidden' };
  const decision = adminPolicy({
    internal: accountTypeFromDomain(user.email) === 'team',
    confirmed: Boolean(user.email_confirmed_at),
    team: profile.account_type === 'team',
    admin: profile.is_admin === true,
    verifiedFactor: !!user.factors?.some((f) => f.status === 'verified'),
    aal2: claims.aal === 'aal2',
  });
  if (decision !== 'manage' && decision !== 'read') return { ok: false, reason: decision };
  // Token verification alone cannot detect every server-side session revocation.
  const { data: role, error: roleError } = await createSupabaseAdminClient().rpc('admin_session_role', {
    actor: user.id,
    sid: claims.session_id,
  });
  if (roleError || role !== decision) return { ok: false, reason: 'forbidden' };
  return {
    ok: true,
    userId: user.id,
    sessionId: claims.session_id,
    email: user.email,
    canManage: decision === 'manage',
    isSuperAdmin: decision === 'manage' && isSuperAdminEmail(user.email),
  };
}

export async function requireManager() {
  const access = await getAdminAccess();
  if (!access.ok) {
    const anonymous = access.reason === 'unauthenticated';
    const error = anonymous ? 'unauthorized' : access.reason === 'forbidden' ? 'forbidden' : 'mfa_required';
    return { ok: false, error, status: anonymous ? 401 : 403 } as const;
  }
  if (!access.canManage) {
    return { ok: false, error: 'forbidden', status: 403 } as const;
  }
  return access;
}

export async function requireAdminWrite() {
  const access = await requireManager();
  if (!access.ok) return access;
  if (!sameSiteWrite(await headers())) return { ok: false, error: 'forbidden', status: 403 } as const;
  return access;
}

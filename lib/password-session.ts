import type { AuthError, SupabaseClient } from '@supabase/supabase-js';

type Auth = Pick<SupabaseClient['auth'], 'getUser'> & {
  mfa: Pick<SupabaseClient['auth']['mfa'], 'getAuthenticatorAssuranceLevel'>;
};

export type PasswordSession =
  | { step: 'expired' | 'unavailable' }
  | { step: 'verify'; userId: string; factorId: string }
  | { step: 'password'; userId: string };

export function sessionExpired(error: AuthError) {
  return error.name === 'AuthSessionMissingError' || error.status === 401 ||
    error.code === 'session_expired' || error.code === 'session_not_found' ||
    error.code === 'refresh_token_not_found';
}

export function requiresMfa(error: AuthError) {
  return error.code === 'insufficient_aal' || /aal2 session is required/i.test(error.message);
}

// A recovery link creates a session, but does not prove possession of a second
// factor. Supabase still enforces the required level on the actual update.
export async function passwordSession(
  auth: Auth,
  expectedUserId?: string,
  requireChallenge = false,
): Promise<PasswordSession> {
  try {
    const { data: { user }, error } = await auth.getUser();
    if (error) return { step: sessionExpired(error) ? 'expired' : 'unavailable' };
    if (!user || (expectedUserId && user.id !== expectedUserId)) return { step: 'expired' };

    const { data: aal, error: levelError } = await auth.mfa.getAuthenticatorAssuranceLevel();
    if (levelError) return { step: sessionExpired(levelError) ? 'expired' : 'unavailable' };
    if (!aal.currentLevel) return { step: 'expired' };

    // getUser() has fresh factors even if the session's cached user is stale.
    const verified = user.factors?.filter(f => f.status === 'verified') ?? [];
    if (requireChallenge || (aal.currentLevel !== 'aal2' && (verified.length || aal.nextLevel === 'aal2'))) {
      const totp = verified.find(f => f.factor_type === 'totp');
      if (!totp) return { step: 'unavailable' };
      return { step: 'verify', userId: user.id, factorId: totp.id };
    }
    return { step: 'password', userId: user.id };
  } catch {
    return { step: 'unavailable' };
  }
}

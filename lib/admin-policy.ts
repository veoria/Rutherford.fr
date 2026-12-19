// Used only with the verified Supabase user and claims, never user_metadata.
export function adminPolicy(input: {
  internal: boolean;
  confirmed: boolean;
  team: boolean;
  admin: boolean;
  verifiedFactor: boolean;
  aal2: boolean;
}) {
  if (!input.internal || !input.confirmed || !input.team) return 'forbidden';
  if (!input.verifiedFactor) return 'needs_2fa_setup';
  if (!input.aal2) return 'needs_2fa_challenge';
  return input.admin ? 'manage' : 'read';
}

export function sameSiteWrite(h: Pick<Headers, 'get'>) {
  const origin = h.get('origin');
  const host = h.get('host');
  const site = h.get('sec-fetch-site');
  if (!host || !origin || (site && site !== 'same-origin')) return false;
  return (
    origin === 'https://' + host ||
    (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && origin === 'http://' + host)
  );
}

// The return URL is a navigation hint only. The session endpoint verifies both
// the mailbox and the rights for the selected company before we show a status.
export function mailboxReturn(scopes, preview, current = location) {
  if (preview || current.hash !== '#day') return null;
  const search = new URLSearchParams(current.search);
  const result = search.get('outlook');
  if (!['connected', 'denied', 'failed', 'mismatch'].includes(result)) return null;
  const company = search.get('company');
  if (company && (!scopes.includes(company) || !['R', 'V'].includes(company))) return null;
  const brand = company || scopes[0];
  return { brand, result };
}

export function mailboxScope(brand, preview) {
  return !preview && ['R', 'V'].includes(brand) ? brand : null;
}

export async function mailboxRequest(brand, action, signal) {
  if (!['R', 'V'].includes(brand) || !['status', 'start', 'disconnect'].includes(action)) throw 403;
  const response = await fetch('/account/crm/microsoft', {
    method: 'POST',
    headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    body: JSON.stringify({ brand, action }),
    signal,
  });
  if (!response.ok) throw response.status;
  const data = await response.json();
  if (action === 'start') {
    const url = new URL(data.url);
    if (url.origin !== 'https://login.microsoftonline.com' || url.username || url.password || url.hash ||
        !/^\/[a-z0-9.-]+\/oauth2\/v2\.0\/authorize$/i.test(url.pathname)) throw 500;
    return url.href;
  }
  const { configured, connected, email, checkedAt, needsReconnect, profileOnly } = data;
  if (typeof configured !== 'boolean' || typeof connected !== 'boolean' ||
      typeof profileOnly !== 'boolean' || typeof needsReconnect !== 'boolean' || typeof email !== 'string' ||
      (checkedAt !== null && (typeof checkedAt !== 'string' || !Number.isFinite(Date.parse(checkedAt))))) throw 500;
  return { configured, connected, email, checkedAt, needsReconnect, profileOnly };
}

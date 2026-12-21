// The return URL is a navigation hint only. The session endpoint verifies both
// the mailbox and the rights for the selected company before we show a status.
export function mailboxReturn(scopes, preview, current = location) {
  if (preview || !scopes.includes('R') || current.hash !== '#day') return null;
  const search = new URLSearchParams(current.search);
  if (search.getAll('company').length !== 1 || search.get('company') !== 'R' ||
      search.getAll('outlook').length !== 1) return null;
  const result = search.get('outlook');
  if (!['connected', 'denied', 'failed', 'mismatch'].includes(result)) return null;
  return { brand: 'R', result };
}

export function mailboxScope(brand, preview) {
  return !preview && brand === 'R' ? 'R' : null;
}

export async function mailboxRequest(brand, action, signal) {
  if (brand !== 'R' || !['status', 'start', 'startSend', 'disconnect'].includes(action)) throw 403;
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
  if (action === 'start' || action === 'startSend') {
    const url = new URL(data.url);
    if (url.origin !== 'https://login.microsoftonline.com' || url.username || url.password || url.hash ||
        !/^\/[a-z0-9.-]+\/oauth2\/v2\.0\/authorize$/i.test(url.pathname)) throw 500;
    if (url.searchParams.getAll('scope').length > 1 || url.searchParams.getAll('prompt').length > 1) throw 500;
    const scopes = url.searchParams.getAll('scope').flatMap(s => s.toLowerCase().split(/\s+/));
    const send = 'https://graph.microsoft.com/mail.send';
    const basic = ['https://graph.microsoft.com/user.read', 'https://graph.microsoft.com/mail.readbasic', 'offline_access'];
    if (scopes.some(scope => ![...basic, send].includes(scope)) ||
        (action === 'start' && scopes.includes(send)) ||
        (action === 'startSend' && (url.searchParams.get('prompt') !== 'consent' ||
          ![...basic, send].every(scope => scopes.includes(scope))))) throw 500;
    return url.href;
  }
  const { configured, connected, email, checkedAt, needsReconnect, profileOnly, sendAvailable, canSend } = data;
  if (typeof configured !== 'boolean' || typeof connected !== 'boolean' ||
      typeof profileOnly !== 'boolean' || typeof needsReconnect !== 'boolean' || typeof email !== 'string' ||
      (checkedAt !== null && (typeof checkedAt !== 'string' || !Number.isFinite(Date.parse(checkedAt))))) throw 500;
  const status = { configured, connected, email, checkedAt, needsReconnect, profileOnly };
  // An older server that does not return these flags never offers sending.
  if (sendAvailable === undefined && canSend === undefined) return status;
  if (typeof sendAvailable !== 'boolean' || typeof canSend !== 'boolean' ||
      (sendAvailable && (!configured || profileOnly)) ||
      (canSend && (!sendAvailable || !connected || needsReconnect))) throw 500;
  return { ...status, sendAvailable, canSend };
}

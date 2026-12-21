// The target user is selected only on the dedicated read-only preview route.
export async function ownerRequest(payload, signal) {
  const response = await fetch('/admin/crm/team', {
    method: 'POST',
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, revision: 0 }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000),
  });
  if (!response.ok) throw response.status;
  return response.json();
}

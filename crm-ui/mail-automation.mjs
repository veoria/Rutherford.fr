// The server recomputes eligibility and the fingerprint at approval time.
// Never submit addresses, body text or a client-selected mailbox to the sender.
const validEmail = value => typeof value === 'string' && /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(value);
const validMessage = (message, final) => {
  const { subject, body } = message || {};
  return typeof subject === 'string' && !!subject.trim() && subject.length <= 160 &&
    typeof body === 'string' && !!body.trim() && body.length <= 3000 &&
    !/[\r\n\t]/.test(subject) && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(subject + body) &&
    (!final || !/[{}]/.test(subject + body));
};
const identity = row => typeof row?.campaign === 'string' &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.campaign) &&
  Number.isSafeInteger(row.version) && row.version > 0 && row.version <= 2147483647 &&
  typeof row.fingerprint === 'string' && /^[0-9a-f]{64}$/.test(row.fingerprint);

export function approvedScope({ brand, preview, canProspect }, mailbox) {
  return brand === 'R' && !preview && canProspect === true && mailbox?.brand === 'R' &&
    mailbox.data?.profileOnly === false && mailbox.data.sendAvailable === true;
}

export function canApprove(row, sender) {
  if (!identity(row) || row.valid !== true || row.enabled !== false || row.warning !== false ||
      row.incidentPerson != null || !validEmail(sender) ||
      !Array.isArray(row.steps) || row.steps.length < 1 || row.steps.length > 8 ||
      !Array.isArray(row.recipients) || row.recipients.length < 1 || row.recipients.length > 30) return false;
  const seen = new Set([sender.toLowerCase()]);
  const people = new Set();
  return row.steps.every((step, i) => step && (!step.channel || step.channel === 'email') &&
    Number.isInteger(step.delay) && (i ? step.delay >= 1 && step.delay <= 90 : step.delay === 0) &&
    validMessage(step, false)) &&
    row.recipients.every(p => {
      if (!p || !validEmail(p.email) || seen.has(p.email.toLowerCase()) ||
          !Number.isSafeInteger(p.person) || p.person < 1 || people.has(p.person) ||
          !Array.isArray(p.messages) || p.messages.length !== row.steps.length) return false;
      seen.add(p.email.toLowerCase());
      people.add(p.person);
      return p.messages.every(m => validMessage(m, true));
    });
}

export async function automationRequest(action, row, signal) {
  const cmd = { action, brand: 'R' };
  if (action !== 'list') {
    if (!['approve', 'disable'].includes(action) || !identity(row) ||
        (action === 'approve' ? row.enabled !== false || row.warning !== false || row.valid !== true :
          row.enabled !== true && row.warning !== true)) throw 409;
    Object.assign(cmd, { campaign: row.campaign, version: row.version, fingerprint: row.fingerprint });
  }
  const r = await fetch('/account/crm/mail-automation', {
    method: 'POST',
    headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
    credentials: 'same-origin', mode: 'same-origin', cache: 'no-store', redirect: 'error',
    body: JSON.stringify(cmd), signal,
  });
  if (!r.ok) throw r.status;
  const value = await r.json();
  if (action === 'list') {
    if (typeof value?.connected !== 'boolean' || !Array.isArray(value.campaigns) ||
        !value.campaigns.every(c => identity(c) && typeof c.name === 'string' &&
          typeof c.warning === 'boolean' && typeof c.enabled === 'boolean' &&
          Array.isArray(c.steps) && Array.isArray(c.recipients))) throw 500;
  } else if (value?.ok !== true) throw 409;
  return value;
}

import { privateHeaders } from './access';

export const teamHeaders = {
  ...privateHeaders,
  'Referrer-Policy': 'same-origin',
  'Content-Type': 'text/html; charset=utf-8',
};

// No account data is embedded in the HTML. The same application renders
// the member's workspace and the administrator's read-only preview.
export function teamShell(mode: 'staff' | 'preview') {
  const title = mode === 'preview' ? 'Aperçu en lecture seule' : 'Équipe';
  return new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Rutherford CRM · ${title}</title><link rel="stylesheet" href="/internal-crm/team.css?v=10"></head><body data-crm-view="${mode}"><main id="root"></main><script defer src="/internal-crm/team.js?v=10"></script></body></html>`,
    { headers: teamHeaders }
  );
}

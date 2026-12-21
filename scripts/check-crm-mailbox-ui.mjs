import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { register } from 'tsx/cjs/api';
import { mailboxRequest, mailboxReturn, mailboxScope } from '../crm-ui/mailbox.mjs';

const page = new URL('https://rutherford.fr/account/crm?outlook=connected&company=V#day');
assert.deepEqual(mailboxReturn(['R', 'V'], false, page), { brand: 'V', result: 'connected' });
assert.equal(mailboxReturn(['R'], false, page), null);
assert.equal(mailboxReturn(['R', 'V'], true, page), null);
assert.equal(mailboxReturn(['V'], false, new URL('#home', page)), null);
assert.equal(mailboxScope('A', false), null);
assert.equal(mailboxScope('R', true), null);
assert.equal(mailboxScope('R', false), 'R');
assert.equal(mailboxScope('V', false), 'V');

// Render the actual shared day screen without a browser, external calls or a build.
const stop = register();
const req = createRequire(import.meta.url);
req.extensions['.css'] = () => {};
globalThis.React = React;
globalThis.location = page;
const { MailboxPanel } = req('../crm-ui/mailbox.jsx');
const { Day, TeamDay } = req('../crm-ui/day.jsx');
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));
const me = { brand: 'V', canProspect: true };
const preview = render(TeamDay, { ...me, preview: true });
assert.doesNotMatch(preview, /Microsoft 365|#academy/);
assert.match(render(TeamDay, { ...me, canProspect: false }), /Microsoft 365/);
assert.match(render(Day, { brand: 'A' }), /Choisis une société pour gérer ta boîte/);
for (const component of [Day, TeamDay]) {
  const day = render(component, me);
  assert.match(day, /Microsoft 365 · VEORIA/);
  assert.match(day, /href="#academy"/);
  // A return URL alone cannot establish a connection.
  assert.doesNotMatch(day, /Connecté|Déconnecter ma boîte/);
}
const status = { profileOnly: false, configured: true, connected: false, needsReconnect: false, email: 'member@example.org', checkedAt: null };
function panel(patch, notice) {
  const data = { ...status, ...patch };
  const active = data.configured && data.connected && !data.needsReconnect;
  return render(MailboxPanel, { mailbox: { ...me, active, data, notice } });
}
assert.doesNotMatch(panel({ configured: false }), /Continuer avec Microsoft|Connecter ma boîte/);
assert.match(panel({profileOnly:true}), /Associer mon compte/);
assert.doesNotMatch(panel({profileOnly:true}), /Connecter ma boîte|toutes les dix minutes/);
assert.match(panel({}, 'mismatch'), /correspond pas/);
assert.match(panel({}), /Continuer avec Microsoft/);
assert.match(panel({ connected: true, needsReconnect: true }), /Reconnecter/);
assert.match(panel({ connected: true, checkedAt: '2026-12-21T11:00:00Z' }), /Dernière vérification/);
assert.doesNotMatch(panel({ connected: true }), /Continuer avec Microsoft/);
const { Academy } = req('../crm-ui/academy.jsx');
assert.match(render(Academy, { brand: 'R' }), /Console Validation/);
assert.match(render(Academy, { brand: 'V' }), /imprimerie d’étiquettes/);
assert.doesNotMatch(render(Academy, { brand: 'V', pages: ['ideas','academy'] }), /Ma journée|Console Validation/);
stop();

let count = 0;
let reply = status;
let expected = 'status';
globalThis.fetch = async (endpoint, options) => {
  count++;
  assert.equal(endpoint, '/account/crm/microsoft');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['X-CRM-Request'], '1');
  assert.equal(options.credentials, 'same-origin');
  assert.equal(options.mode, 'same-origin');
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.deepEqual(JSON.parse(options.body), { action: expected, brand: 'V' });
  return Response.json(reply);
};
await assert.rejects(mailboxRequest('A', 'status'));
await assert.rejects(mailboxRequest('V', 'send'));
assert.equal(count, 0);
assert.deepEqual(await mailboxRequest('V', 'status'), status);
expected = 'disconnect';
assert.deepEqual(await mailboxRequest('V', expected), status);
expected = 'start';
const login = 'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize?response_type=code';
for (const url of [login.replace('https:', 'http:'), login.replace('.com/', '.com.example.org/'),
  login.replace('login.', 'user@login.'), login.replace('/authorize', '/other'), 'javascript:void(0)']) {
  reply = { url };
  await assert.rejects(mailboxRequest('V', expected));
}
reply = { url: login };
assert.equal(await mailboxRequest('V', expected), login);
console.log('Microsoft 365 · contrôles de la journée, des droits et du retour de connexion réussis');

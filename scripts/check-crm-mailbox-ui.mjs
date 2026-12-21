import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { register } from 'tsx/cjs/api';
import { mailboxRequest, mailboxReturn, mailboxScope } from '../crm-ui/mailbox.mjs';

const page = new URL('https://rutherford.fr/account/crm?outlook=connected&company=R#day');
assert.deepEqual(mailboxReturn(['R', 'V'], false, page), { brand: 'R', result: 'connected' });
assert.equal(mailboxReturn(['V'], false, page), null);
for (const suffix of ['', '&company=A', '&company=V', '&company=R&company=V', '&company=R&outlook=denied']) {
  const invalid = new URL('?outlook=connected' + suffix + '#day', page);
  assert.equal(mailboxReturn(['R', 'V'], false, invalid), null);
}
assert.equal(mailboxReturn(['R', 'V'], true, page), null);
assert.equal(mailboxReturn(['R'], false, new URL('#home', page)), null);
assert.equal(mailboxScope('A', false), null);
assert.equal(mailboxScope('R', true), null);
assert.equal(mailboxScope('R', false), 'R');
assert.equal(mailboxScope('V', false), null);

// Render the actual shared day screen without a browser, external calls or a build.
const stop = register();
const req = createRequire(import.meta.url);
req.extensions['.css'] = () => {};
globalThis.React = React;
globalThis.location = page;
const { MailboxPanel } = req('../crm-ui/mailbox.jsx');
const { Day, TeamDay } = req('../crm-ui/day.jsx');
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));
const me = { brand: 'R', canProspect: true };
const veoria = { ...me, brand: 'V' };
const preview = render(TeamDay, { ...me, preview: true });
assert.doesNotMatch(preview, /Microsoft 365|#academy/);
assert.match(render(TeamDay, { ...me, canProspect: false }), /Microsoft 365/);
assert.match(render(Day, { brand: 'A' }), /Choisis une société/);
assert.doesNotMatch(render(Day, { brand: 'A' }), /Microsoft|Outlook/i);
for (const component of [Day, TeamDay]) {
  const day = render(component, me);
  assert.match(day, /Microsoft 365 · Rutherford/);
  const other = render(component, veoria);
  assert.match(other, /Google Workspace est prévue/);
  assert.doesNotMatch(other, /Microsoft|Outlook|https:\/\/[^"]*google/i);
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
assert.equal(render(MailboxPanel, { mailbox: { ...veoria, active: true, data: status } }), '');
assert.match(panel({profileOnly:true}), /Associer mon compte/);
assert.doesNotMatch(panel({profileOnly:true}), /Connecter ma boîte|toutes les dix minutes/);
assert.match(panel({}, 'mismatch'), /correspond pas/);
assert.match(panel({}), /Continuer avec Microsoft/);
assert.match(panel({ connected: true, needsReconnect: true }), /Reconnecter/);
assert.match(panel({ connected: true, checkedAt: '2026-12-21T11:00:00Z' }), /Dernière vérification/);
assert.doesNotMatch(panel({ connected: true }), /Continuer avec Microsoft/);
const { ManualStep } = req('../crm-ui/acquisition-card.jsx');
const prepare = (brand, outlook = true, locked = false) => render(ManualStep, {
  item: { brand, channel: 'email', destination: 'client@example.org', subject: 'Demo', body: 'Hello' },
  sender: status.email, outlook, locked,
});
assert.match(prepare('R'), /https:\/\/outlook.office.com\/mail\//);
for (const markup of [prepare('V'), prepare('A'), prepare('R', false), prepare('R', true, true)]) {
  assert.doesNotMatch(markup, /outlook|microsoft|member@example.org|deux heures/i);
}
const { Academy, lessons } = req('../crm-ui/academy.jsx');
const { ChatGuide } = req('../crm-ui/academy-chat.jsx');
const { PathExample } = req('../crm-ui/academy-path.jsx');
const { models } = req('../crm-ui/campaign-models.mjs');
const guide = { brand: 'R', pages: ['day','pipeline','contacts','academy'], chat: true };
const paths = render(Academy, guide);
assert.match(paths, /J \+ 3/);
assert.match(paths, /Invitation en attente/);
assert.match(paths, /ChatGPT et agents/);
assert.doesNotMatch(paths, /Créer les tâches sans envoyer/);
const autoExample = { model: models("R").find(m => m.title === "Relance par e-mail"), outlook: true };
assert.match(render(PathExample, autoExample), /Fil incertain.*J \+ 4.*30 tentatives/s);
assert.match(paths, /Mes séquences/);
assert.doesNotMatch(render(Academy, {brand:"V"}), /Mes séquences|Relance par e-mail/);
const emailExample = { model: models('R')[0], outlook: true };
assert.match(render(PathExample, emailExample), /J \+ 2.*J \+ 6.*sous deux heures/s);
assert.doesNotMatch(render(PathExample, { ...emailExample, outlook: false }), /Microsoft|Outlook/);
const help = render(ChatGuide, guide);
assert.match(help, /my_access.*search_crm.*create_marketing_draft/s);
assert.match(help, /href="\/account\/crm\/chatgpt"/);
assert.doesNotMatch(help, /Créer un brouillon dans le CRM/);
assert.doesNotMatch(render(ChatGuide, { ...guide, chat: false }), /href=|Copier/);
assert.doesNotMatch(render(ChatGuide, { ...guide, preview: true }), /href=|Copier/);
assert.match(render(ChatGuide, { ...guide, brand: 'V', pages: ['marketing'], drafts: true }), /Créer un brouillon dans le CRM/);
assert.doesNotMatch(render(ChatGuide, { ...guide, brand: 'V', pages: ['marketing'] }), /dossiers techniques|Créer un brouillon dans le CRM/);
assert.match(render(ChatGuide, { brand: 'R' }), /lecture seule/);
assert.match(render(Academy, { brand: 'R' }), /Console Validation/);
assert.match(render(Academy, { brand: 'V' }), /imprimerie d’étiquettes/);
assert.doesNotMatch(render(Academy, { brand: 'V', pages: ['ideas','academy'] }), /Ma journée|Console Validation/);
assert.match(JSON.stringify(lessons('R', true)), /Microsoft 365/);
assert.match(JSON.stringify(lessons('V', true)), /Google Workspace/);
for (const brand of ['V', 'A']) {
  assert.doesNotMatch(render(Academy, { brand }), /Microsoft|Outlook/i);
  assert.doesNotMatch(JSON.stringify(lessons(brand, true)), /Microsoft|Outlook/i);
}
assert.doesNotMatch(JSON.stringify(lessons('R', false)), /Microsoft|Outlook/i);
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
  assert.deepEqual(JSON.parse(options.body), { action: expected, brand: 'R' });
  return Response.json(reply);
};
for (const brand of ['V', 'A']) {
  for (const action of ['status', 'start', 'disconnect']) await assert.rejects(mailboxRequest(brand, action));
}
await assert.rejects(mailboxRequest('R', 'send'));
assert.equal(count, 0);
assert.deepEqual(await mailboxRequest('R', 'status'), status);
expected = 'disconnect';
assert.deepEqual(await mailboxRequest('R', expected), status);
expected = 'start';
const login = 'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize?response_type=code';
for (const url of [login.replace('https:', 'http:'), login.replace('.com/', '.com.example.org/'),
  login.replace('login.', 'user@login.'), login.replace('/authorize', '/other'), 'javascript:void(0)']) {
  reply = { url };
  await assert.rejects(mailboxRequest('R', expected));
}
reply = { url: login };
assert.equal(await mailboxRequest('R', expected), login);
console.log('Microsoft 365 · contrôles de la journée, des droits et du retour de connexion réussis');

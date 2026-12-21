import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { register } from 'tsx/cjs/api';
import { approvedScope, automationRequest, canApprove } from '../crm-ui/mail-automation.mjs';
import { models } from '../crm-ui/campaign-models.mjs';

const unregister = register();
const req = createRequire(import.meta.url);
req.extensions['.css'] = () => {};
globalThis.React = React;
const { AgentOption, ProspectPanel } = req('../crm-ui/prospect-panel.jsx');
const { workingCopy, suggestionFor, Proposal } = req('../crm-ui/prospect-copy.jsx');
const { AcquisitionCard, ManualStep, Review } = req('../crm-ui/acquisition-card.jsx');
const { MailReview } = req('../crm-ui/mail-automation.jsx');
const { Task } = req('../crm-ui/campaigns.jsx');
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));

const panel = (settings, props = {}) => render(AgentOption, {
  settings: { ready: 0, enabled: false, configured: true, ...settings },
  name: 'Pilote', brand: 'R', state: 'active', ...props,
});
assert.match(render(ProspectPanel, { model: { id: 'a', revision: 1 } }), /Vérification des agents/);
assert.match(panel({}), /Désactivée.*Activer les agents/);
assert.doesNotMatch(panel({}), /Confirmer l’activation payante/);
const configuration = panel({ configured: false }, { brand: 'V' });
assert.match(configuration, /configurer pour VEORIA/);
assert.doesNotMatch(configuration, /Activer les agents|Confirmer/);
const consent = panel({}, { confirm: true });
assert.match(panel({ gateway:true }, { confirm:true }), /Vercel AI Gateway.*GPT-4.1 mini.*Confirmer l’activation payante/);
assert.match(consent, /Pilote.*Rutherford.*30 tentatives.*OpenAI.*variables.*Aucun message.*Confirmer l’activation payante/);
assert.match(panel({ enabled: true, ready: 2 }), /Activée.*Désactiver les agents.*2 brouillons prêts/);
assert.match(panel({ enabled: true, configured: false }), /Désactiver les agents/);
assert.match(panel({ enabled: true }, { state: 'paused' }), /En attente.*suspendue/);
assert.match(panel({ enabled: true }, { confirm: true }), /supprimées.*Confirmer la désactivation/);

const suggestion = { body: 'Version proposée', advice: 'Vérifie le rôle.' };
const item = {
  brand: 'R', valid: true, destination: 'client@example.org', name: 'Camille', title: 'Pilote',
  due: '2026-01-01T10:00:00Z', channel: 'email', step: 0, length: 1, body: 'Texte initial',
  subject: 'Objet inchangé', approved: '', suggestion,
};
const invite = { ...item, channel: 'invite', destination: 'https://www.linkedin.com/in/exemple' };

// Separate edits survive switching drafts. No implicit application, even on a poll.
const edits = { source: suggestion.body, original: 'Ma saisie', alternative: 'Ma variante' };
const selected = { ...edits, choice: 'apply' };
assert.equal(workingCopy(item, false, {}).text, item.body);
assert.equal(workingCopy(item, false, edits).text, 'Ma saisie');
assert.equal(workingCopy(item, false, selected).text, 'Ma variante');
assert.equal(workingCopy(item, false, { ...edits, choice: 'dismiss' }).text, 'Ma saisie');
assert.equal(workingCopy({ ...item, suggestion: { ...suggestion, body: 'Nouveau' } }, false, selected).text, 'Ma saisie');
assert.equal(workingCopy(item, true, selected).text, 'Ma saisie');
assert.equal(workingCopy({ ...item, suggestion: null }, false, selected).text, 'Ma saisie');
assert.match(render(Proposal, { copy: workingCopy(item, false, selected) }), /Revenir à mon texte/);
assert.equal(suggestionFor({ ...invite, suggestion: { ...suggestion, body: 'X'.repeat(201) } }), null);
assert.equal(suggestionFor({ ...invite, valid: false }), null);
assert.equal(suggestionFor({ ...invite, suggestion: { ...suggestion, body: '{{nom}}' } }), null);

const mail = render(ManualStep, { item, outlook: true, sender: 'agent@example.org' });
assert.match(mail, /Objet inchangé.*Conseil de qualification.*Version proposée.*Utiliser cette proposition.*Écarter/);
assert.match(mail, /<textarea[^>]*>Texte initial<\/textarea>/);
assert.match(mail, /Copier l’objet.*Ouvrir Outlook/);
assert.doesNotMatch(render(ManualStep, { item: { ...item, brand: 'V' }, outlook: true }), /Outlook/);
const call = render(ManualStep, { item: { ...item, channel: 'call', destination: '123' } });
assert.match(call, /Version proposée.*Notes pour ton appel.*Confirmer l’appel/);
assert.doesNotMatch(call, /Objet inchangé|Outlook/);
assert.match(render(Review, { item: invite }), /Version proposée.*Valider l’invitation/);
assert.match(render(Review, { item: { ...invite, channel: 'linkedin' } }), /type="checkbox".*disabled="">Valider le message/);
assert.match(render(AcquisitionCard, { item }), /Proposition IA/);
for (const markup of [
  render(AcquisitionCard, { item, preview: true }),
  render(Review, { item: invite, preview: true, locked: true }),
  render(ManualStep, { item, preview: true, locked: true }),
  render(ManualStep, { item: { ...invite, approved: 'Validé' } }),
  render(ManualStep, { item: { ...item, suggestion: undefined } }),
]) assert.doesNotMatch(markup, /Version proposée|Proposition IA|Vérifie le rôle/);

const scope = { brand: 'R', canProspect: true, preview: false };
const mailbox = { brand: 'R', data: { profileOnly: false, sendAvailable: true } };
assert.equal(approvedScope(scope, mailbox), true);
for (const patch of [{ brand: 'A' }, { brand: 'V' }, { preview: true }, { canProspect: false }]) {
  assert.equal(approvedScope({ ...scope, ...patch }, mailbox), false);
}
for (const patch of [{ profileOnly: true }, { sendAvailable: false }, { sendAvailable: undefined }]) {
  assert.equal(approvedScope(scope, { ...mailbox, data: { ...mailbox.data, ...patch } }), false);
}
const preset = models('R').find(m => m.title === 'Relance par e-mail');
assert.equal(models('V').find(m => m.title === preset.title), undefined);
assert.deepEqual(preset.steps.map(s => [s.delay, s.channel]), [[0, 'email'], [4, 'email']]);
const sender = 'auteur@example.org';
const steps = preset.steps.map(({ subject, body, delay }) => ({ subject, body, delay }));
const messages = [{ subject: 'Atelier', body: 'Bonjour Camille' }, { subject: 'Relance', body: 'Rebonjour Camille' }];
const person = { name: 'Camille', firstName: 'Camille', orgName: 'Atelier test', email: 'camille@example.org', person: 12, messages };
const row = { campaign: 'd235df9b-ea7a-46d8-a157-62f367a1a1cb', version: 7, name: 'Pilote',
  valid: true, warning: false, enabled: false, incidentPerson: null, fingerprint: 'a'.repeat(64), steps, recipients: [person] };
const audience = n => Array.from({ length: n }, (_, i) => ({ ...person, person: i + 1, email: 'p' + i + '@example.org' }));
assert.equal(canApprove(row, sender), true);
assert.equal(canApprove({ ...row, recipients: audience(30) }, sender), true);
assert.equal(canApprove({ ...row, steps: [steps[0], { ...steps[1], delay: 90 }] }, sender), true);
assert.equal(canApprove(row, ''), false);
assert.equal(canApprove(row, person.email.toUpperCase()), false);
for (const patch of [
  { steps: [] }, { recipients: [] }, { recipients: audience(31) }, { warning: true }, { valid: false },
  { incidentPerson: 12 }, { enabled: true }, { version: 0 }, { fingerprint: 'a' }, { campaign: 'stale' },
  { steps: [{ ...steps[0], delay: 1 }, steps[1]] },
  { steps: [steps[0], { ...steps[1], delay: 0 }] },
  { steps: [steps[0], { ...steps[1], delay: 91 }] },
  { steps: [steps[0], { ...steps[1], channel: 'invite' }] },
  { steps: [steps[0], { ...steps[1], subject: 'x'.repeat(161) }] },
  { recipients: [person, { ...person, person: 13, email: person.email.toUpperCase() }] },
  { recipients: [person, { ...person, email: 'autre@example.org' }] },
  { recipients: [{ ...person, messages: [messages[0]] }] },
  { recipients: [{ ...person, messages: [messages[0], { subject: 'X', body: '{{prenom}}' }] }] },
  { recipients: [{ ...person, messages: [messages[0], { subject: 'X\nY', body: 'test' }] }] },
  { recipients: [{ ...person, messages: [messages[0], { subject: 'X', body: 'x'.repeat(3001) }] }] },
]) assert.equal(canApprove({ ...row, ...patch }, sender), false);
const block = render(MailReview, { row, sender });
assert.match(block, /auteur@example.org.*lundi au vendredi.*9 h à 17 h.*Paris.*IA ne remplace jamais/s);
assert.match(block, /4 jours après l’envoi précédent.*Atelier test.*camille@example.org.*Bonjour Camille.*Rebonjour Camille/s);
assert.equal((block.match(/type="checkbox"/g) || []).length, 2);
assert.doesNotMatch(block, /checked=/);
assert.match(block, /disabled="">Activer les envois pour 1 destinataire/);
assert.doesNotMatch(render(MailReview, { row }), /camille@example.org|Activer les envois/);
const incident = { ...row, valid: false, warning: true, incidentPerson: 12, recipients: [], steps: [] };
for (const current of [incident, { ...row, enabled: true }, { ...incident, incidentPerson: null }]) {
  const markup = render(MailReview, { row: current });
  assert.match(markup, /Désactiver les envois/);
  assert.doesNotMatch(markup, /Activer les envois|Réessayer/);
}
assert.match(render(MailReview, { row: incident }), /Contact #12.*Ne renvoie rien.*Outlook.*Arrêter le suivi/s);
const autoCard = render(AcquisitionCard, { item: { ...item, automated: true, person: 12 } });
assert.match(autoCard, /Suivi automatique.*Contact #12.*Gérer le suivi/s);
assert.doesNotMatch(autoCard, /Préparer l’e-mail|Proposition IA|Demain/);
const task = {
  model: { company: 'R', state: 'active', steps: preset.steps },
  row: { person: 12, contact: person, valid: true, status: 'pending', step: 0, due: '2021-01-01T10:00:00Z' },
  live: true, team: { label: () => 'Moi' },
};
assert.match(render(Task, task), /Copier l’adresse.*Marquer comme réalisée/s);
for (const key of ['row', 'model']) {
  const markup = render(Task, { ...task, [key]: { ...task[key], automated: true } });
  assert.match(markup, /Contact #12.*Réponse reçue.*Arrêter ce suivi/s);
  assert.doesNotMatch(markup, /Marquer comme réalisée|Copier l’adresse|mailto:|Passer l’étape/);
}

// Capture the request locally. No addresses, messages or client-selected sender travel back.
const calls = [];
const previous = globalThis.fetch;
globalThis.fetch = async (endpoint, options) => {
  assert.equal(endpoint, '/account/crm/mail-automation');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['X-CRM-Request'], '1');
  assert.equal(options.credentials, 'same-origin');
  const body = JSON.parse(options.body);
  calls.push(body);
  const reply = body.action === 'list' ? { connected: true, campaigns: [row] } : { ok: true };
  return { ok: true, json: async () => reply };
};
try {
  const { campaign, version, fingerprint } = row;
  assert.deepEqual((await automationRequest('list')).campaigns, [row]);
  await automationRequest('approve', row);
  await automationRequest('disable', incident);
  await assert.rejects(automationRequest('approve', incident), error => error === 409);
  await assert.rejects(automationRequest('disable', row), error => error === 409);
  await assert.rejects(automationRequest('approve', { ...row, version: null }), error => error === 409);
  assert.deepEqual(calls, [
    { action: 'list', brand: 'R' }, { action: 'approve', brand: 'R', campaign, version, fingerprint },
    { action: 'disable', brand: 'R', campaign, version, fingerprint },
  ]);
} finally {
  globalThis.fetch = previous;
}
unregister();
console.log('Préparation IA · activation par campagne, variantes, aperçu, contrôles LinkedIn et Outlook validés');
console.log('Automatisation · droits, séquence, destinataires, incidents et arrêt contrôlés hors ligne');

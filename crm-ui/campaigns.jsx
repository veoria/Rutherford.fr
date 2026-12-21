import { useState, useEffect, useRef } from 'react';
import { Sequence, personalize, linkedInStep, sharedField } from './sequence';
import { DealNumber, dealRoleChoices, partyOptions } from './contacts';
import './campaigns.css';

const brands = { R: 'Rutherford', V: 'VEORIA' };
const labels = {
  email: 'E-mail',
  invite: 'Invitation LinkedIn',
  linkedin: 'Message LinkedIn',
  call: 'Appel',
};
const states = { active: 'En suivi', paused: 'En pause', draft: 'Brouillon', archived: 'Archivée' };
const statuses = { pending: 'À faire', completed: 'Terminée', replied: 'Réponse reçue', stopped: 'Arrêtée' };
const errors = {
  conflict: 'La campagne a changé. Recharge-la avant de continuer.',
  assignee: 'Les droits d’un responsable ont changé. Vérifie les étapes concernées avant de continuer.',
  invalid: 'Vérifie le nom, les étapes, les responsables et les délais.',
  empty: 'Aucun contact éligible dans cette sélection.',
  refresh: 'La liste a changé. Vérifie le nouvel aperçu.',
  incomplete: 'Complète les textes et les objets des e-mails.',
  unavailable: 'Action indisponible. Vérifie la date, le contact et la dernière synchronisation.',
  denied: 'Vérifie ta session administrateur.',
  service: 'Le CRM ne répond pas. Réessaie dans un instant.',
};
const fields = {
  kind: 'Profil',
  role: 'Rôle Pipedrive',
  dealRole: 'Rôle dans l’affaire',
  viaParty: 'Partenaire de l’affaire',
  linkedDeal: 'Affaire',
  distributor: 'Distributeur Pipedrive',
  reseller: 'Revendeur Pipedrive',
  country: 'Pays',
  language: 'Langue',
  product: 'Produit',
  label: 'Étiquette',
  hasLinkedin: 'LinkedIn',
  q: 'Recherche',
  orgId: 'Organisation',
  marketing: 'Statut marketing',
  audience: 'Audience',
  assignment: 'Attribution',
};
const choices = {
  dealRole: dealRoleChoices,
  role: {
    end: 'Client final',
    distributor: 'Distributeur',
    reseller: 'Revendeur',
    other: 'Autre partenaire',
    review: 'À vérifier',
  },
  kind: { client: 'Client', prospect: 'Prospect', partner: 'Partenaire', unknown: 'À qualifier' },
  hasLinkedin: { 1: 'Avec profil', 0: 'Sans profil' },
  audience: { 1: 'E-mail' },
  assignment: { assigned: 'Attribuées' },
};
const quantity = (n, word) => format(n) + ' ' + word + (n > 1 ? 's' : '');
const format = (n) => (n == null ? '—' : Number(n).toLocaleString('fr-FR'));
const stamp = (t) =>
  new Date(t).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  });
const safeLink = (s) => /^https:\/\/www\.linkedin\.com\/in\/[a-z0-9][a-z0-9-]{0,99}$/i.test(s || '');
const profile = (p) => (safeLink(p?.linkedin) ? p.linkedin : null);
const emptyStep = { channel: 'email', delay: 0, subject: '', body: '' };
function models(b) {
  const topic = b === 'R' ? 'le suivi de la couleur sur presse' : 'vos projets d’impression';
  const intro = {
    channel: 'email',
    delay: 0,
    subject: 'Un échange avec {{organisation}}',
    body:
      'Bonjour {{prenom}},\n\nQui s’occupe de ' +
      topic +
      ' chez {{organisation}} ? J’aimerais comprendre vos priorités et les points qui vous font perdre du temps.\n\nAuriez-vous un créneau pour en parler cette semaine ?\n\nL’équipe {{societe}}',
  };
  const invite = {
    channel: 'invite',
    delay: 2,
    subject: '',
    body:
      'Bonjour {{prenom}}, je travaille chez {{societe}}. J’aimerais échanger avec vous sur ' +
      topic +
      ' chez {{organisation}}.',
  };
  const message = {
    channel: 'linkedin',
    delay: 3,
    subject: '',
    body: 'Bonjour {{prenom}}, merci pour la mise en relation. Sur quel sujet votre équipe souhaite-t-elle progresser en priorité cette année ?',
  };
  const follow = {
    channel: 'email',
    delay: 4,
    subject: 'Reprendre contact avec {{organisation}}',
    body:
      'Bonjour {{prenom}},\n\nJe reviens vers vous au sujet de ' +
      topic +
      '. Est-ce le bon moment pour en discuter ou préférez-vous que je vous recontacte plus tard ?\n\nL’équipe {{societe}}',
  };
  return [
    {
      title: 'Prise de contact',
      info: 'Un e-mail, une invitation, puis une relance.',
      steps: [intro, invite, follow],
    },
    {
      title: 'Conversation LinkedIn',
      info: 'Inviter puis écrire après acceptation.',
      steps: [{ ...invite, delay: 0 }, message],
    },
    {
      title: 'Suivi client',
      info: 'Faire un point par e-mail puis appeler.',
      steps: [
        {
          ...intro,
          subject: 'Un point avec votre équipe',
          body: 'Bonjour {{prenom}},\n\nComment se passe la production chez {{organisation}} ? Avez-vous rencontré un point sur lequel nous pourrions vous aider ?\n\nL’équipe {{societe}}',
        },
        {
          channel: 'call',
          delay: 5,
          subject: '',
          body: 'Demander à {{prenom}} ce qui pourrait être amélioré et convenir de la prochaine étape.',
        },
      ],
    },
  ];
}
async function request(data, path = 'campaigns', signal) {
  const r = await fetch('/admin/crm/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CRM-Request': '1' },
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    body: JSON.stringify(data),
    signal: signal || AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error([401, 403].includes(r.status) ? 'denied' : r.status === 400 ? 'invalid' : 'service');
  const x = await r.json();
  if (x.error) throw Error(x.error);
  return x;
}
function useQuery(args, path, version = 0) {
  const key = JSON.stringify(args);
  const [result, set] = useState(null);
  useEffect(() => {
    if (!args) return;
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), 18000);
    let live = true;
    request(args, path, control.signal)
      .then((data) => {
        if (live) set({ key, version, data });
      })
      .catch((e) => {
        if (live) set({ key, version, error: errors[e.message] || errors.service });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      control.abort();
      clearTimeout(timer);
    };
  }, [key, path, version]);
  return result?.key === key && result.version === version ? result : {};
}
function useStepTeam(brand, steps, version, editing = false) {
  const [tick, reload] = useState(0);
  const needed = editing || steps.some((s) => s.assignee);
  const { data, error } = useQuery(needed ? { action: 'list' } : null, 'team', [brand, version, tick].join('/'));
  const loading = needed && !error && !data;
  const failed = needed && !loading && !Array.isArray(data?.members);
  const members = (needed && !loading && !failed ? data.members : []).filter((m) => {
    const rights = m?.[brand]?.permissions;
    return (
      m?.eligible && m.confirmed && m.mfa && m.revision > 0 &&
      Array.isArray(rights) && rights.includes('sales') && rights.includes('contacts')
    );
  });
  const canAssign = (id) => !id || members.some((m) => m.id === id);
  const label = (id) => {
    if (!id) return 'Moi (admin)';
    if (loading) return 'Vérification en cours…';
    return members.find((m) => m.id === id)?.email || 'Responsable indisponible';
  };
  const unavailable = steps.flatMap((s, i) => (canAssign(s.assignee) ? [] : [i + 1]));
  const mixedLinkedIn = new Set(steps.filter(linkedInStep).map((s) => s.assignee)).size > 1;
  return { members, loading, failed, canAssign, label, unavailable, mixedLinkedIn, reload: () => reload((n) => n + 1) };
}

function Responsibilities({ steps, team }) {
  return (
    <ol className="cp-owners" aria-label="Responsables des étapes">
      {steps.map((step, index) => (
        <li key={index}>
          <span>{index + 1}</span>
          <Chip channel={step.channel} />
          <div>
            <strong>{team.label(step.assignee)}</strong>
            {step.assignee && <small>Voit le texte et {sharedField(step)} à l’échéance.</small>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Chip({ channel }) {
  return (
    <span className="cp-chip" data-channel={channel}>
      <i />
      {labels[channel]}
    </span>
  );
}
function Stats({ values }) {
  return (
    <div className="cp-stats">
      {values.map(([k, n]) => (
        <div key={k}>
          <span>{k}</span>
          <b>{format(n)}</b>
        </div>
      ))}
    </div>
  );
}
function Pages({ page, total, set }) {
  return total > 20 ? (
    <div className="cp-actions">
      <button className="secondary" disabled={page <= 1} onClick={() => set(page - 1)}>
        Précédent
      </button>
      <span>
        {page} / {Math.ceil(total / 20)}
      </span>
      <button className="secondary" disabled={page * 20 >= total} onClick={() => set(page + 1)}>
        Suivant
      </button>
    </div>
  ) : null;
}
function Tags({ filters, remove, partners }) {
  return (
    <div className="cp-tags">
      {Object.entries(filters)
        .filter(([, v]) => v)
        .map(([k, v]) => {
          const label =
            k === 'linkedDeal'
              ? 'Affaire #' + v
              : fields[k] + ' · ' + (k === 'viaParty' ? partners[v] : choices[k]?.[v] || v);
          return remove ? (
            <button key={k} type="button" aria-label={'Retirer ' + label} onClick={() => remove(k)}>
              {label} ×
            </button>
          ) : (
            <span key={k}>{label}</span>
          );
        })}
    </div>
  );
}
function Target({ brand, filters, update, preview, page, setPage, index, setIndex, version }) {
  const { data: source } = useQuery({ brand }, 'contacts', version);
  const options = source?.facets || {};
  const partners = partyOptions(options.viaParty, brand === 'A', filters.viaParty);
  const { data: p, error } = preview;
  function change(k, v) {
    const next = { ...filters, [k]: v };
    if (!v) delete next[k];
    if (k === 'distributor' && v) delete next.reseller;
    update(next);
  }
  return (
    <section className="panel cp-box">
      <div className="cp-between">
        <h2>Audience</h2>
        <small>Abonnés Pipedrive · Adresses uniques</small>
      </div>
      <div className="cp-fields">
        <label>
          Numéro d’affaire
          <DealNumber value={filters.linkedDeal} change={change} />
        </label>
        {[
          'dealRole',
          'viaParty',
          'kind',
          'role',
          'distributor',
          'reseller',
          'country',
          'language',
          'label',
          'product',
          'hasLinkedin',
        ].map((k) => {
          const list =
            k === 'viaParty'
              ? Object.entries(partners)
              : choices[k]
                ? Object.entries(choices[k])
                : (options[k] || []).filter(Boolean).map((v) => [v, v]);
          return (
            <label key={k}>
              {fields[k]}
              <select value={filters[k] || ''} onChange={(e) => change(k, e.target.value)}>
                <option value="">Tous</option>
                {filters[k] && !list.some(([v]) => v === filters[k]) && (
                  <option value={filters[k]}>{filters[k]}</option>
                )}
                {list.map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      <Tags filters={filters} partners={partners} remove={(k) => change(k, '')} />
      <Stats
        values={[
          ['Sélection', p?.total],
          ['Adresses retenues', p?.eligible],
          ['Avec LinkedIn', p?.linkedin],
          ['Avec téléphone', p?.phone],
        ]}
      />
      <p className="cp-muted">
        La liste de travail reste limitée aux abonnés avec une adresse valide, pour tous les canaux. Vérifie
        l’accord pour {brands[brand]} et le canal choisi avant tout contact.
      </p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !p ? (
        <p role="status">Calcul de l’audience…</p>
      ) : !p.fresh ? (
        <p role="alert">Synchronisation à renouveler avant de préparer les actions.</p>
      ) : !p.eligible ? (
        <p>Aucun abonné éligible. Tu peux conserver le brouillon.</p>
      ) : (
        <div className="cp-between">
          <label className="cp-person-picker">
            Aperçu avec
            <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
              {p.rows.map((v, i) => (
                <option key={v.id} value={i}>
                  {v.name} · {v.orgName || 'Sans organisation'}
                </option>
              ))}
            </select>
          </label>
          <Pages page={page} total={p.eligible} set={setPage} />
        </div>
      )}
    </section>
  );
}
function Plan({ model, brand, save, prepare, busy, version, dirty, mark }) {
  const { steps, filters, name } = model;
  const team = useStepTeam(brand, steps, version, true);
  const [page, P] = useState(1),
    [index, S] = useState(0),
    [confirm, C] = useState(false);
  const preview = useQuery({ brand, action: 'preview', filters, page }, 'campaigns', version);
  const p = preview.data;
  const previewKey = p && JSON.stringify([p.asOf, p.audienceRevision, version]);
  const pageTo = (n) => {
    P(n);
    S(0);
  };
  const incomplete = steps.some((s) => !s.body.trim() || (s.channel === 'email' && !s.subject.trim()));
  const withLI = steps.some(linkedInStep);
  function edit(patch) {
    mark({ ...model, ...patch });
    C(false);
  }
  const canSave = !team.mixedLinkedIn && !team.unavailable.length && name.trim();
  const ready = canSave && model.id && !dirty && p?.fresh && p.eligible > 0 && !incomplete;
  return (
    <>
      <section className="panel cp-box cp-name">
        <label>
          Nom de la campagne
          <input
            value={name}
            onChange={(e) => edit({ name: e.target.value })}
            placeholder="Ex. Suivi après installation"
            maxLength={120}
            autoComplete="off"
          />
        </label>
        <button className="primary" disabled={busy || !canSave} onClick={save}>
          Enregistrer le brouillon
        </button>
      </section>
      <Target
        brand={brand}
        filters={filters}
        update={(filters) => {
          edit({ filters });
          pageTo(1);
        }}
        preview={preview}
        page={page}
        setPage={pageTo}
        index={index}
        setIndex={S}
        version={version}
      />
      <section className="panel cp-box">
        <h2>Séquence</h2>
        <Sequence
          brand={brand}
          steps={steps}
          team={team}
          onChange={(steps) => edit({ steps })}
          sample={p?.rows[index] || null}
        />
        {team.mixedLinkedIn && (
          <p role="alert" className="cp-note">
            Sélectionne le même responsable pour toutes les étapes LinkedIn afin de poursuivre la conversation avec le même compte.
          </p>
        )}
        {!team.loading && team.unavailable.length > 0 && (
          <p role="alert" className="cp-note">
            Vérifie le responsable de chaque étape signalée avant d’enregistrer le brouillon.
            {' '}Étapes concernées · {team.unavailable.join(', ')}
          </p>
        )}
        {withLI && p && p.linkedin < p.eligible && (
          <p className="cp-note">
            {quantity(p.eligible - p.linkedin, 'contact')} sans profil LinkedIn. Tu peux filtrer sur « Avec
            profil » ou passer cette étape pour ces personnes.
          </p>
        )}
      </section>
      <section className="panel cp-box">
        <div className="cp-between">
          <div>
            <h2>Suivi manuel</h2>
            <p className="cp-muted">
              Chaque action apparaît à son échéance dans « Ma journée » du responsable. Chaque envoi reste manuel.
              Le délai suivant démarre une fois l’étape terminée. Une réponse enregistrée arrête les relances.
            </p>
          </div>
          <div className="cp-actions">
            <button className="secondary" disabled={busy || !canSave} onClick={save}>
              Enregistrer
            </button>
            <button className="primary" disabled={!ready || busy} onClick={() => C(previewKey)}>
              Préparer les actions
            </button>
          </div>
        </div>
        {(!model.id || dirty || incomplete) && (
          <small>
            {incomplete
              ? 'Complète les étapes avant la mise en suivi.'
              : 'Enregistre le brouillon pour pouvoir préparer les actions.'}
          </small>
        )}
        {confirm && confirm === previewKey && ready && (
          <div className="cp-note">
            <b>
              Créer le suivi de {quantity(p.eligible, 'contact')} chez {brands[brand]} ?
            </b>
            <p>
              La sélection, les étapes et les responsables seront figés. Tu pourras mettre le suivi en pause
              ou dupliquer la campagne.
            </p>
            <Responsibilities steps={steps} team={team} />
            {steps.some((s) => s.assignee) && (
              <p>
                Tu autorises chaque responsable à voir le nom et l’organisation du contact, le texte et la
                coordonnée indiquée pour son étape. Aucun envoi automatique.
              </p>
            )}
            <div className="cp-actions">
              <button className="secondary" onClick={() => C(false)}>
                Annuler
              </button>
              <button disabled={busy} className="primary" onClick={() => prepare(p.asOf, p.audienceRevision)}>
                Créer les tâches sans envoyer
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
function Review({ body, channel, busy, validate }) {
  const [text, change] = useState(body),
    [connected, confirm] = useState(false);
  const invite = channel === 'invite',
    limit = invite ? 200 : 3000;
  return (
    <div className="cp-review">
      <label>
        {invite ? 'Note d’invitation' : 'Message LinkedIn'}
        <textarea value={text} onChange={(e) => change(e.target.value)} rows={5} />
      </label>
      <small>
        {text.length} / {limit} · Vérifie la personnalisation et l’accord du contact.
      </small>
      {!invite && (
        <label className="cp-check">
          <input type="checkbox" checked={connected} onChange={(e) => confirm(e.target.checked)} /> Je
          confirme que nous sommes en relation sur LinkedIn.
        </label>
      )}
      <button
        className="primary"
        disabled={
          busy || !text.trim() || text.length > limit || /[{}]{2}/.test(text) || (!invite && !connected)
        }
        onClick={() => validate(text, connected)}
      >
        {invite ? 'Valider l’invitation' : 'Valider le message'}
      </button>
      <small>La validation enregistre ce texte. Tu restes responsable de l’envoi dans LinkedIn.</small>
    </div>
  );
}
function Task({ row, model, operate, busy, live, team }) {
  const [notice, setNotice] = useState('');
  const p = row.contact,
    step = model.steps[row.step],
    pending = row.status === 'pending',
    active = model.state === 'active';
  const due = Date.parse(row.due) <= Date.now();
  const channel = step?.channel;
  const subject = personalize(step?.subject, p, model.company),
    body = row.approved || personalize(step?.body, p, model.company);
  const linked = channel === 'invite' || channel === 'linkedin';
  const mailto =
    channel === 'email' && /^[^\s@?&,;:#<>]+@[^\s@?&,;:#<>]+$/.test(p.email || '') && !/[\r\n]/.test(subject)
      ? 'mailto:' +
        encodeURIComponent(p.email).replace('%40', '@') +
        '?subject=' +
        encodeURIComponent(subject) +
        '&body=' +
        encodeURIComponent(body)
      : null;
  const missing = channel === 'email' ? !p?.email : channel === 'call' ? !p?.phone : !profile(p);
  const invalid = /[{}]{2}/.test(subject + body) || (channel === 'invite' && body.length > 200);
  const ready = active && live && row.valid && pending && due && !step?.assignee;
  const copy = async (s) => {
    try {
      await navigator.clipboard.writeText(s);
      setNotice('Copié.');
    } catch {
      setNotice('Copie impossible. Sélectionne le texte directement.');
    }
  };
  const act = (action) => operate(action, { person: row.person });
  return (
    <section className="cp-task">
      <h3>{p.name || 'Contact indisponible'}</h3>
      <span>{p.orgName}</span>
      {pending && (
        <>
          <div className="cp-between">
            <Chip channel={channel} />
            <small>
              Étape {row.step + 1} · {stamp(row.due)}
            </small>
          </div>
          <div className="cp-owner">
            <strong>Responsable · {team.label(step.assignee)}</strong>
            {step.assignee && model.state !== 'archived' && (
              <small>
                Seul le responsable valide et réalise cette action dans « Ma journée ». Tu peux enregistrer une
                réponse, arrêter le suivi ou passer l’étape à son échéance.
              </small>
            )}
          </div>
          {!live || !row.valid ? (
            <p className="cp-note">
              Contact à vérifier. Les coordonnées, les critères ou le statut ont changé, ou la synchronisation
              est trop ancienne.
            </p>
          ) : (
            <>
              {missing ? (
                <p className="cp-note">
                  Coordonnée manquante pour cette étape. Vérifie la fiche dans Pipedrive ou passe l’étape.
                </p>
              ) : (
                <>
                  {channel === 'email' ? (
                    <strong>{p.email}</strong>
                  ) : channel === 'call' ? (
                    <strong>{p.phone}</strong>
                  ) : (
                    <>
                      {!step.assignee && (
                        <span>
                          {channel === 'linkedin'
                            ? 'Vérifie que l’invitation a été acceptée.'
                            : 'Vérifie le profil avant de l’inviter.'}
                        </span>
                      )}
                      {ready && (
                        <a
                          href={profile(p)}
                          target="_blank"
                          rel="noopener noreferrer"
                          referrerPolicy="no-referrer"
                        >
                          Ouvrir le profil LinkedIn ↗
                        </a>
                      )}
                    </>
                  )}
                  {ready && linked && !row.approved ? (
                    <Review
                      body={body}
                      channel={channel}
                      busy={busy}
                      validate={(text, connected) =>
                        operate('approve', { person: row.person, text, connected })
                      }
                    />
                  ) : (
                    <>
                      {linked && row.approved && (
                        <span className="cp-ok">
                          {step.assignee
                            ? 'Texte validé par le responsable. En attente de confirmation de l’envoi.'
                            : 'Texte validé. Copie-le dans LinkedIn, puis confirme l’envoi effectué.'}
                        </span>
                      )}
                      {subject && <b>{subject}</b>}
                      <p className="cp-message">{body}</p>
                      {invalid && (
                        <p className="cp-note">
                          Personnalisation incomplète ou texte trop long. Vérifie le message.
                        </p>
                      )}
                      {ready && !invalid && (
                        <div className="cp-actions">
                          {channel === 'email' && (
                            <>
                              {mailto && mailto.length < 1900 && (
                                <a href={mailto} rel="noreferrer">
                                  Ouvrir dans ma messagerie ↗
                                </a>
                              )}
                              <button className="secondary" onClick={() => copy(p.email)}>
                                Copier l’adresse
                              </button>
                              <button className="secondary" onClick={() => copy(subject)}>
                                Copier l’objet
                              </button>
                            </>
                          )}
                          <button className="secondary" onClick={() => copy(body)}>
                            Copier le texte
                          </button>
                          <span role="status">{notice}</span>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {ready && (!linked || row.approved) && (
        <div className="cp-actions">
          <button className="primary" disabled={busy || missing || invalid} onClick={() => act('done')}>
            {linked ? 'Confirmer l’envoi effectué' : 'Marquer comme réalisée'}
          </button>
        </div>
      )}
      {model.state !== 'archived' && (pending || row.status === 'completed') && (
        <div className="cp-actions">
          <button className="secondary" disabled={busy} onClick={() => act('replied')}>
            Réponse reçue
          </button>
          {active && pending && due && (
            <button className="secondary" disabled={busy} onClick={() => act('skip')}>
              Passer l’étape
            </button>
          )}
          {pending && (
            <button className="secondary" disabled={busy} onClick={() => act('stop')}>
              Arrêter ce suivi
            </button>
          )}
        </div>
      )}
      {row.history?.length > 0 && (
        <div className="cp-log">
          {row.history.map((h, i) => (
            <p key={i}>
              {stamp(h.at)} · Étape {Math.min(model.steps.length, h.step + 1)} ·{' '}
              {
                {
                  approve: 'Texte validé',
                  later: 'Reportée à demain',
                  done: 'Réalisée',
                  replied: 'Réponse reçue',
                  stop: 'Arrêt du suivi',
                  skip: 'Passée',
                }[h.action]
              }
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
function Follow({ detail: d, page, setPage, operate, busy }) {
  const { company, filters } = d.campaign;
  const team = useStepTeam(company, d.campaign.steps, d.campaign.id);
  const { data: source } = useQuery(filters.viaParty ? { brand: company } : null, 'contacts');
  const partners = partyOptions(source?.facets?.viaParty, company === 'A', filters.viaParty);
  const [chosen, select] = useState(null);
  const row = d.rows.find((x) => x.person === chosen) || d.rows[0];
  const live = d.fresh && Date.now() - Date.parse(d.asOf) < 75 * 60000;
  return (
    <>
      <section className="panel cp-box">
        <Tags filters={filters} partners={partners} />
        <Stats
          values={[
            ['Contacts', d.total],
            ['Actions à échéance', d.due],
            ['Contactés', d.reached],
            ['Réponses', d.replies],
          ]}
        />
        <p className="cp-muted">Suivi manuel · Heures de Paris. Vérifie les réponses avant toute relance.</p>
        {!team.loading && team.unavailable.length > 0 && (
          <div className="cp-note" role="alert">
            Vérifie les droits des responsables pour les étapes {team.unavailable.join(', ')}.
            <button className="all" type="button" onClick={team.reload}>Actualiser les droits</button>
          </div>
        )}
      </section>
      <section className="panel cp-box">
        <div className="cp-between">
          <h2>Actions par contact</h2>
          <Pages page={page} total={d.total} set={setPage} />
        </div>
        <div className="cp-queue">
          <div className="cp-roster">
            {d.rows.map((m) => (
              <button key={m.person} aria-pressed={row === m} onClick={() => select(m.person)}>
                <strong>{m.contact?.name || 'Contact indisponible'}</strong>
                <small>
                  {m.status === 'pending'
                    ? (!m.valid ? 'À vérifier' : labels[d.campaign.steps[m.step]?.channel]) +
                      ' · ' +
                      stamp(m.due)
                    : statuses[m.status]}
                </small>
              </button>
            ))}
          </div>
          {row && (
            <Task
              key={row.person + '-' + row.step + '-' + row.status}
              row={row}
              busy={busy}
              model={d.campaign}
              team={team}
              live={live}
              operate={operate}
            />
          )}
        </div>
      </section>
      <section className="panel cp-box">
        <details>
          <summary>Revoir la séquence</summary>
          <Sequence
            brand={d.campaign.company}
            steps={d.campaign.steps}
            team={team}
            sample={row?.valid ? row.contact : null}
            readOnly
          />
        </details>
      </section>
    </>
  );
}
export function Campaigns({ b, seed, chooseBrand, dirtyRef }) {
  const [model, M] = useState(null),
    [detail, D] = useState(null),
    [page, P] = useState(1),
    [version, V] = useState(0),
    [busy, B] = useState(false),
    [error, E] = useState(''),
    [note, N] = useState(''),
    [dirty, F] = useState(false),
    [archiving, A] = useState(false);
  useEffect(() => {
    const refresh = () => V((n) => n + 1);
    window.addEventListener('crm-parties-updated', refresh);
    return () => window.removeEventListener('crm-parties-updated', refresh);
  }, []);
  const lock = useRef(false);
  const { data: list, error: loadError } = useQuery(
    b !== 'A' && !model ? { brand: b, action: 'list' } : null,
    'campaigns',
    version,
  );
  const mark = (x) => {
    M(x);
    F(true);
    N('');
    dirtyRef.current = true;
  };
  function newDraft(base, filters, copy) {
    mark({
      name: base ? base.title + (copy ? ' · copie' : '') : '',
      filters:
        filters ||
        (base?.steps?.every((s) => ['invite', 'linkedin'].includes(s.channel)) ? { hasLinkedin: '1' } : {}),
      steps: base?.steps?.map(({ assignee, ...step }) => step) || [{ ...emptyStep }],
    });
    if (copy && base.steps.some((s) => s.assignee))
      N('Tu es responsable de toutes les étapes de cette copie. Tu peux les déléguer dans la séquence.');
    E('');
    D(null);
    P(1);
    A(false);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (seed && b !== 'A') {
      if (seed.dayDraft) {
        const { subject, body, linkedin } = seed.dayDraft;
        newDraft(
          {
            title: 'Suivi · Affaire #' + seed.filters.linkedDeal,
            steps: [
              { channel: 'email', delay: 0, subject, body },
              ...(linkedin?.trim() ? [{ channel: 'invite', delay: 5, body: linkedin, subject: '' }] : []),
            ],
          },
          seed.filters,
        );
      } else newDraft(models(b)[0], seed);
    }
    return () => {
      dirtyRef.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function back() {
    if (dirty && !window.confirm('Quitter ce brouillon sans enregistrer les changements ?')) return;
    M(null);
    D(null);
    F(false);
    dirtyRef.current = false;
    E('');
    N('');
    V((v) => v + 1);
    P(1);
    A(false);
    window.scrollTo(0, 0);
  }
  async function operate(action, extra = {}, targetPage = 1, quiet = false) {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E('');
    if (!quiet) N('');
    try {
      const body = {
        brand: b,
        action,
        page: targetPage,
        ...(model?.id ? { id: model.id, revision: model.revision } : {}),
        ...extra,
      };
      const data = await request(body);
      M(data.campaign);
      D(data);
      P(targetPage);
      F(false);
      dirtyRef.current = false;
      A(false);
      if (action === 'save') N('Brouillon enregistré.');
      if (action === 'prepare') N('Tâches créées. Aucun message envoyé.');
      if ((action === 'get' && !quiet) || action === 'prepare') window.scrollTo(0, 0);
    } catch (e) {
      E(errors[e.message] || errors.service);
      if (['refresh', 'assignee'].includes(e.message)) V((v) => v + 1);
    } finally {
      B(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (!model?.id || model.state === 'draft' || model.state === 'archived') return;
    const tick = () => {
      if (!document.hidden) operate('get', {}, page, true);
    };
    const id = setInterval(tick, 60000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', tick);
    };
  }, [model?.id, model?.state, page, model?.revision]);
  if (b === 'A')
    return (
      <section className="panel cp-box">
        <h1>Campagnes</h1>
        <p>Choisis la société au nom de laquelle tu prépares la campagne.</p>
        <div className="cp-actions">
          {['R', 'V'].map((k) => (
            <button className="secondary" key={k} onClick={() => chooseBrand(k)}>
              {brands[k]}
            </button>
          ))}
        </div>
      </section>
    );
  const editing = model && (!model.id || model.state === 'draft');
  const items = list?.items || [],
    open = items.filter((t) => t.state !== 'archived');
  const total = (k) => open.reduce((n, x) => n + x[k], 0);
  return (
    <div className="cp-root">
      <div className="heading">
        <div>
          {model && (
            <button className="cp-back" disabled={busy} onClick={back}>
              ← Campagnes
            </button>
          )}
          <h1>{model ? (editing ? 'Éditeur de campagne' : model.name) : 'Campagnes'}</h1>
          <p>
            {brands[b]} ·{' '}
            {model
              ? states[model.state || 'draft'] + (dirty ? ' · Modifications en attente' : '')
              : 'E-mail, LinkedIn et téléphone · Suivi manuel'}
          </p>
        </div>
        {!model ? (
          <button className="primary" onClick={() => newDraft(null)}>
            ＋ Nouvelle campagne
          </button>
        ) : (
          <div className="cp-actions">
            {model.id && (
              <>
                {['active', 'paused'].includes(model.state) && (
                  <button
                    disabled={busy}
                    className="secondary"
                    onClick={() => operate(model.state === 'active' ? 'pause' : 'resume')}
                  >
                    {model.state === 'active' ? 'Mettre en pause' : 'Reprendre'}
                  </button>
                )}
                {model.state !== 'archived' && (
                  <button disabled={busy || dirty} className="secondary" onClick={() => A(true)}>
                    Archiver
                  </button>
                )}
                <button
                  disabled={busy || dirty}
                  className="secondary"
                  onClick={() => newDraft({ title: model.name, steps: model.steps }, model.filters, true)}
                >
                  Dupliquer
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {(error || loadError) && (
        <div className="cp-note" role="alert">
          {error || loadError}{' '}
          <button
            className="all"
            disabled={busy}
            onClick={() => {
              E('');
              V((v) => v + 1);
              if (model?.id && !dirty) operate('get', {}, page);
            }}
          >
            Actualiser
          </button>
        </div>
      )}
      {note && (
        <div role="status" className="cp-ok">
          {note}
        </div>
      )}
      {archiving && (
        <div className="cp-note">
          Archiver cette campagne et arrêter le suivi ?{' '}
          <div className="cp-actions">
            <button className="secondary" onClick={() => A(false)}>
              Annuler
            </button>
            <button className="primary" disabled={busy} onClick={() => operate('archive')}>
              Confirmer l’archivage
            </button>
          </div>
        </div>
      )}
      {!model ? (
        <>
          <section className="cp-presets">
            <h2>Partir d’un modèle</h2>
            <div className="cp-grid">
              {models(b).map((t, i) => (
                <button key={i} className="panel cp-preset" onClick={() => newDraft(t)}>
                  <span className="cp-tags">
                    {t.steps.map((s, k) => (
                      <Chip key={k} channel={s.channel} />
                    ))}
                  </span>
                  <strong>{t.title} ↗</strong>
                  <small>{t.info}</small>
                </button>
              ))}
            </div>
          </section>
          <section className="panel cp-box">
            <div className="cp-between">
              <h2>Mes campagnes</h2>
              <button className="all" onClick={() => V((v) => v + 1)}>
                Actualiser
              </button>
            </div>
            {!list && !loadError ? (
              <p>Chargement…</p>
            ) : (
              list && (
                <>
                  <Stats
                    values={[
                      ['En suivi', open.filter((c) => c.state === 'active').length],
                      ['À faire', total('due')],
                      ['Contactés', total('reached')],
                      ['Réponses', total('replies')],
                    ]}
                  />
                  {!items.length ? (
                    <p className="cp-muted">
                      Commence avec un modèle ou prépare une campagne depuis une sélection dans Contacts.
                      Aucun message ne part du CRM.
                    </p>
                  ) : (
                    <div className="cp-list">
                      {items.map((c) => (
                        <button disabled={busy} key={c.id} onClick={() => operate('get', { id: c.id })}>
                          <span>
                            <strong>{c.name}</strong>
                            <small>
                              {stamp(c.updated)} · {quantity(c.length, 'étape')}
                            </small>
                          </span>
                          <span className="cp-state" data-state={c.state}>
                            {states[c.state]}
                          </span>
                          <span>{quantity(c.total, 'contact')}</span>
                          <span>{format(c.due)} à faire</span>
                          <span>{quantity(c.replies, 'réponse')} ↗</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )
            )}
          </section>
        </>
      ) : editing ? (
        <fieldset disabled={busy} className="cp-form">
          <Plan
            key={model.id || 'new'}
            model={model}
            dirty={dirty}
            mark={mark}
            version={version}
            brand={b}
            busy={busy}
            save={() => operate('save', { name: model.name, steps: model.steps, filters: model.filters })}
            prepare={(asOf, audienceRevision) => operate('prepare', { asOf, audienceRevision })}
          />
        </fieldset>
      ) : (
        <Follow
          detail={detail}
          page={page}
          setPage={(n) => operate('get', {}, n)}
          busy={busy}
          operate={(action, params) => operate(action, params, page)}
        />
      )}
    </div>
  );
}

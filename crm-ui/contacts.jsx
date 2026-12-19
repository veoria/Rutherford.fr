import { useEffect, useId, useRef, useState } from 'react';
import { Icon, ViewSwitch } from '../components/reseller-print';
import './contacts.css';

const kinds = { client: 'Client', prospect: 'Prospect', partner: 'Partenaire', unknown: 'À qualifier' };
const roles = {
  end: 'Client final',
  reseller: 'Revendeur',
  distributor: 'Distributeur',
  other: 'Autre partenaire',
  review: 'À vérifier',
};
const dealRoleLabels = {
  distributor: 'Distributeur',
  reseller: 'Revendeur',
  referrer: 'Apporteur d’affaires',
  direct: 'Client direct',
  end: 'Client final',
};
export const dealRoleChoices = { ...dealRoleLabels, end: 'Client final (direct inclus)' };
const assignments = { unassigned: 'À attribuer', assigned: 'Déjà attribuées' };
const linkedinChoices = { 1: 'Avec profil LinkedIn', 0: 'Sans profil LinkedIn' };
const brands = { R: 'Rutherford', V: 'VEORIA' };
// Resolve deal partners locally. Only the opaque key belongs in filters and campaign drafts.
export function partyOptions(parties = [], dual = false, selected) {
  const options = {};
  const names = new Map();
  const normalized = (p) => p.name?.trim().toLocaleLowerCase('fr');
  for (const p of parties) {
    const name = normalized(p);
    names.set(name, (names.get(name) || 0) + 1);
  }
  function label({ name, role, entity, id, brand }) {
    const identify = !name?.trim() || names.get(normalized({ name })) > 1;
    return [
      name?.trim(),
      dealRoleLabels[role],
      identify && (entity === 'person' ? 'Personne' : 'Organisation') + ' #' + id,
      dual && brands[brand],
    ]
      .filter(Boolean)
      .join(' · ');
  }
  for (const party of parties) options[party.key] = label(party);
  if (selected && !Object.hasOwn(options, selected)) {
    const [brand, role, entity, id] = selected.split(':');
    options[selected] = label({ brand, role, entity, id });
  }
  return options;
}
const fields = {
  assignment: ['Attribution à une société', 'Toutes les fiches'],
  kind: ['Profil', 'Tous les profils'],
  role: ['Rôle Pipedrive', 'Rôle Pipedrive'],
  dealRole: ['Rôle dans l’affaire', 'Rôle dans l’affaire'],
  viaParty: ['Partenaire de l’affaire', 'Partenaire de l’affaire'],
  distributor: ['Distributeur', 'Tous les distributeurs'],
  reseller: ['Revendeur', 'Tous les revendeurs'],
  country: ['Pays', 'Tous les pays'],
  language: ['Langue', 'Toutes les langues'],
  label: ['Étiquette', 'Toutes les étiquettes'],
  product: ['Produit', 'Tous les produits'],
  marketing: ['Statut marketing', 'Tous les statuts'],
  hasLinkedin: ['Profil LinkedIn', 'Profil LinkedIn'],
};
const advanced = ['language', 'label', 'product', 'marketing', 'hasLinkedin'];
const count = (n) => (n == null ? '—' : n.toLocaleString('fr-FR'));
const pageSize = 30;
const stamp = new Intl.DateTimeFormat('fr-FR', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

// Keep search terms out of URLs. Never show a previous query's rows under new filters.
function useContacts(params) {
  const [result, setResult] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const refresh = () => retry((n) => n + 1);
    window.addEventListener('crm-parties-updated', refresh);
    return () => window.removeEventListener('crm-parties-updated', refresh);
  }, []);
  const body = JSON.stringify(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null)),
  );
  const key = attempt + '|' + body;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let active = true;
    async function read() {
      try {
        const response = await fetch('/admin/crm/contacts', {
          method: 'POST',
          headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          mode: 'same-origin',
          cache: 'no-store',
          redirect: 'error',
          signal: controller.signal,
          body,
        });
        if (!response.ok) throw response.status;
        const data = await response.json();
        if (!Array.isArray(data?.rows) || !Number.isFinite(Date.parse(data.asOf))) throw 500;
        if (active) setResult({ key, data });
      } catch (error) {
        if (active) setResult({ key, error: typeof error === 'number' ? error : 500 });
      } finally {
        clearTimeout(timer);
      }
    }
    read();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, key]);
  const current = result?.key === key ? result : null;
  return {
    data: current?.data,
    error: current?.error,
    facets: result?.data?.facets || {},
    retry: () => retry((v) => v + 1),
  };
}

function Feedback({ error, retry }) {
  if (!error)
    return (
      <div className="people-state" role="status">
        Chargement des contacts…
      </div>
    );
  const expired = error === 401 || error === 403;
  return (
    <div className="people-state" role="alert">
      {expired
        ? 'Accès aux contacts refusé ou session expirée.'
        : error === 503
          ? 'Le relevé des contacts n’est pas encore disponible.'
          : 'Impossible de charger les contacts.'}
      <button className="all" onClick={expired ? () => window.location.reload() : retry}>
        {expired ? 'Vérifier mon accès' : 'Réessayer'}
      </button>
    </div>
  );
}

function Filter({ field, value = '', choices = [], change }) {
  const [title, empty] = fields[field];
  const labels = {
    kind: kinds,
    assignment: assignments,
    role: roles,
    dealRole: dealRoleChoices,
    viaParty: choices,
    hasLinkedin: linkedinChoices,
  }[field];
  const options = labels ? Object.keys(labels) : choices.filter(Boolean);
  const display = (v) => (labels ? labels[v] : v);
  return (
    <label
      className="select"
      data-active={!!value}
      data-filter={field}
      title={field === 'viaParty' && value ? display(value) : undefined}
    >
      <span className="cut">
        {value && field === 'role' && 'Pipedrive · '}
        {value ? display(value) : empty}
      </span>
      <Icon name="down" />
      <select aria-label={title} value={value} onChange={(event) => change(field, event.target.value)}>
        <option value="">{empty}</option>
        {value && !options.includes(value) && <option value={value}>{display(value)}</option>}
        {options.map((v) => (
          <option key={v} value={v}>
            {display(v)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DealNumber({ value, change }) {
  return (
    <input
      className="people-deal-number"
      type="text"
      inputMode="numeric"
      aria-label="Numéro d’affaire"
      autoComplete="off"
      placeholder="N° d’affaire"
      value={value || ''}
      onChange={(event) => {
        const input = event.currentTarget;
        const next = input.value.trim();
        if (next && (!/^[1-9]\d{0,15}$/.test(next) || !Number.isSafeInteger(Number(next)))) {
          input.setCustomValidity('Indique le numéro de l’affaire en chiffres, sans préfixe.');
          input.reportValidity();
          input.setCustomValidity('');
          return;
        }
        change('linkedDeal', next);
      }}
    />
  );
}

function Role({ role }) {
  if (!Object.hasOwn(roles, role)) return null;
  return (
    <span className="person-role" data-role={role} title={'Rôle Pipedrive · ' + roles[role]}>
      {roles[role]}
    </span>
  );
}

function ConfirmedRoles({ links, b, openDeal }) {
  if (!Array.isArray(links)) return null;
  const deals = new Map();
  for (const link of links) {
    const { brand, deal, role, entity } = link || {};
    if (
      !Object.hasOwn(brands, brand) ||
      (b !== 'A' && b !== brand) ||
      !Number.isSafeInteger(deal) ||
      deal < 1 ||
      !Object.hasOwn(dealRoleLabels, role) ||
      !['person', 'org'].includes(entity)
    )
      continue;
    const key = brand + '-' + deal;
    if (!deals.has(key)) deals.set(key, { brand, deal, person: new Set(), org: new Set() });
    deals.get(key)[entity].add(role);
  }
  if (!deals.size) return null;
  return (
    <section className="person-deals" aria-label="Rôles confirmés par affaire">
      <strong>Rôles confirmés par affaire</strong>
      <ul>
        {[...deals.values()]
          .sort((a, b) => b.deal - a.deal)
          .map((entry) => (
            <li key={entry.brand + '-' + entry.deal}>
              <div className="person-deal-heading">
                <span>{brands[entry.brand]}</span>
                {typeof openDeal === 'function' ? (
                  <button
                    type="button"
                    className="all"
                    aria-label={'Ouvrir l’affaire #' + entry.deal + ' · ' + brands[entry.brand]}
                    onClick={() => openDeal(entry.deal)}
                  >
                    Affaire #{entry.deal} <Icon name="next" size={14} />
                  </button>
                ) : (
                  <b>Affaire #{entry.deal}</b>
                )}
              </div>
              {['person', 'org'].map((entity) =>
                entry[entity].size ? (
                  <div key={entity} className="person-deal-roles">
                    <small>{entity === 'person' ? 'Contact' : 'Organisation'}</small>
                    {Object.entries(dealRoleLabels)
                      .filter(([role]) => entry[entity].has(role))
                      .map(([role, title]) => (
                        <span key={role}>{title}</span>
                      ))}
                  </div>
                ) : null,
              )}
            </li>
          ))}
      </ul>
    </section>
  );
}

function Channel({ person, organization = false, showNetwork }) {
  const { role, distributor, distributorOffice, reseller, endCustomer, channelNote } = person;
  if (!role && !distributor && !distributorOffice && !reseller && !endCustomer && !channelNote) return null;
  const network = role === 'distributor' ? distributor : role === 'reseller' ? reseller : null;
  const brand = organization && brands[person.brand];
  const steps = [
    [
      'distributor',
      distributor,
      distributorOffice && distributorOffice !== distributor ? distributorOffice : null,
    ],
    ['reseller', reseller],
    ['end', endCustomer],
  ];
  return (
    <section className="person-channel" aria-label="Circuit commercial">
      <div className="line">
        <strong>Circuit commercial{brand && ' · ' + brand}</strong>
        {organization && <Role role={role} />}
        <small>D’après Pipedrive</small>
      </div>
      <ol>
        {steps.map(([key, name, office]) => (
          <li key={key} aria-current={role === key ? 'step' : undefined}>
            <small>{roles[key]}</small>
            <b>{name || <span>Non renseigné</span>}</b>
            {office && <small>Entité · {office}</small>}
          </li>
        ))}
      </ol>
      {(channelNote || role === 'review') && (
        <p data-warning={role === 'review'}>
          {role === 'review' && <b>À vérifier · </b>}
          {channelNote || 'Le rôle reste à confirmer.'}
        </p>
      )}
      {showNetwork && brand && network?.trim() && (
        <button
          type="button"
          className="all"
          onClick={() => showNetwork(person.brand, { role: 'end', [role]: network })}
        >
          Voir les clients finaux <Icon name="next" />
        </button>
      )}
    </section>
  );
}

function CopyEmail({ email }) {
  const [notice, setNotice] = useState('');
  async function copy() {
    setNotice('');
    try {
      await navigator.clipboard.writeText(email);
      setNotice('Adresse copiée.');
    } catch {
      setNotice('Copie indisponible. Sélectionne l’adresse dans la fiche.');
    }
  }
  return (
    <div className="person-copy">
      <button className="secondary" type="button" onClick={copy}>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="8" y="8" width="13" height="13" rx="3" />
          <path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
        </svg>
        Copier l’adresse e-mail
      </button>
      <small role="status">{notice}</small>
    </div>
  );
}

function Detail({ person, b, openOrg, openDeal }) {
  const profile =
    typeof person.linkedin === 'string' &&
    /^https:\/\/www\.linkedin\.com\/in\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,98}[a-zA-Z0-9])?$/.test(person.linkedin);
  const fields = [
    ['E-mail', person.email || 'Non renseigné'],
    ['Téléphone', person.phone],
    [
      'LinkedIn',
      profile && (
        <a
          href={person.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
          className="person-linkedin"
        >
          Voir le profil LinkedIn <span aria-hidden="true">↗</span>
        </a>
      ),
    ],
    ['Organisation', person.orgName],
    ['Fonction', person.job],
    ['Pays', person.country],
    ['Langue', person.language],
    ['Profil', kinds[person.kind]],
    ['Statut marketing', person.marketing],
    ['Étiquettes', person.labels?.join(' · ')],
    ['Produits', person.products?.join(' · ')],
    ['Société', person.brands?.map((b) => brands[b]).join(' · ') || 'À attribuer'],
  ];
  return (
    <div className="person-info">
      <div className="person-title">
        <strong>{person.name || 'Contact sans nom'}</strong>
        {Object.hasOwn(roles, person.role) && (
          <span className="person-inferred">
            Rôle Pipedrive <Role role={person.role} />
          </span>
        )}
      </div>
      <ConfirmedRoles links={person.dealRoles} b={b} openDeal={openDeal} />
      <Channel person={person} />
      <dl>
        {fields
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <div className="person-note" data-eligible={person.eligible}>
        <b>{person.eligible ? 'Dans l’audience potentielle' : 'Hors audience'}</b>
        {person.reason && <span>{person.reason}</span>}
      </div>
      {person.role === 'end' && person.eligible === true && person.email?.trim() && (
        <CopyEmail key={person.email} email={person.email.trim()} />
      )}
      {person.linked && person.orgId && openOrg && (
        <button className="all" onClick={() => openOrg(person.orgId)}>
          Voir la fiche de l’organisation <Icon name="next" />
        </button>
      )}
    </div>
  );
}

function People({ rows, b, openOrg, openDeal, compact = false, dual = false }) {
  const [selected, select] = useState(null);
  const prefix = useId();
  const hasRoles = rows.some((person) => Object.hasOwn(roles, person.role));
  return (
    <div className={'people-list' + (compact ? ' compact' : dual ? ' dual' : '')}>
      {!compact && (
        <div className="person-row thead" aria-hidden="true">
          <span>Contact</span>
          <span>Organisation</span>
          {dual && <span>Société</span>}
          <span className="person-locale">Pays et langue</span>
          <span className="person-type">{hasRoles ? 'Profil Pipedrive' : 'Profil'}</span>
          <span>Statut marketing</span>
          <span />
        </div>
      )}
      {rows.map((person, i) => {
        const expanded = selected === i;
        const name = person.name || 'Contact sans nom';
        const code = name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p.charAt(0))
          .join('')
          .toUpperCase();
        const id = prefix + '-' + i;
        return (
          <div className="person" key={person.id + '-' + i}>
            <button
              className="person-row"
              aria-expanded={expanded}
              aria-controls={expanded ? id : undefined}
              onClick={() => select(expanded ? null : i)}
            >
              <span className="identity">
                <span className={'avatar a' + (person.id % 6)} aria-hidden="true">
                  {code}
                </span>
                <span>
                  <b className="cut">{name}</b>
                  <small className="cut">{person.email || 'Sans adresse e-mail'}</small>
                  <Role role={person.role} />
                </span>
              </span>
              {!compact && (
                <>
                  <span className="person-org">
                    <b className="cut">{person.orgName || 'Sans organisation'}</b>
                    <small className="cut">{person.job}</small>
                  </span>
                  {dual && (
                    <span className="person-company">
                      {person.brands?.length ? (
                        person.brands.map((b) => (
                          <span className={'brand tag ' + b} title={brands[b]} aria-label={brands[b]} key={b}>
                            <i>{b}</i>
                          </span>
                        ))
                      ) : (
                        <small>À attribuer</small>
                      )}
                    </span>
                  )}
                  <span className="person-locale">
                    <span className="cut">{person.country || '—'}</span>
                    <small className="cut">{person.language}</small>
                  </span>
                  <span className="person-type">
                    {kinds[person.kind]}
                    <Role role={person.role} />
                  </span>
                </>
              )}
              <span className="person-status">
                <span
                  className={
                    'badge ' +
                    (person.eligible
                      ? 'eligible'
                      : /désabonn|rebond/i.test(person.marketing)
                        ? 'rejected'
                        : 's1')
                  }
                >
                  <i />
                  <span className="cut">{person.marketing || 'Inconnu'}</span>
                </span>
              </span>
              <Icon name="down" />
            </button>
            {expanded && (
              <div id={id}>
                <Detail person={person} b={b} openOrg={openOrg} openDeal={openDeal} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ContactList({ b, orgId, openOrg, openDeal, dual, initialFilters, onCampaign }) {
  const [filters, setFilters] = useState(() => {
    const { brand, page, audience, ...selection } = initialFilters || {};
    return { ...selection, orgId: orgId ?? selection.orgId };
  });
  const [text, setText] = useState(initialFilters?.q || '');
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [audience, setAudience] = useState(String(initialFilters?.audience) === '1');
  const list = useRef(null);
  const suffix = useId();
  const search = text.trim();
  const busy = (filters.q || '') !== search;
  // The campaign uses exactly the active filters across all pages, never just the visible rows.
  const selection = Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => value != null && String(value).trim())
      .map(([key, value]) => [key, String(value).trim()]),
  );
  if (audience) selection.audience = '1';
  const result = useContacts({ ...selection, brand: b, page });
  const data = busy ? null : result.data;
  const stale = data && Date.now() - Date.parse(data.asOf) >= 75 * 60000;
  const campaignReady =
    typeof onCampaign === 'function' &&
    (b === 'R' || b === 'V') &&
    !stale &&
    data?.total > 0 &&
    data.rows.length > 0;
  // A previous API version has no channel facets and rejects unknown filters.
  const channels =
    Array.isArray(result.facets.distributor) ||
    Array.isArray(result.facets.reseller) ||
    filters.role ||
    filters.distributor ||
    filters.reseller;
  const selected = advanced.filter((k) => filters[k]);
  const partners = partyOptions(result.facets.viaParty, b === 'A', filters.viaParty);
  const selectedDeals = ['dealRole', 'viaParty', 'linkedDeal'].filter((k) => filters[k]);
  const selectedCount = selected.length + selectedDeals.length;
  const hasFilters = Object.values(filters).some(Boolean) || !!text;
  function change(field, value) {
    setFilters((prev) => ({
      ...prev,
      ...(field === 'distributor' && value ? { reseller: '' } : {}),
      [field]: value,
    }));
    setPage(1);
  }
  useEffect(() => {
    if (!busy) return;
    const timeout = setTimeout(() => change('q', search), 250);
    return () => clearTimeout(timeout);
  }, [search, busy]);
  function reset() {
    setFilters({});
    setText('');
    setPage(1);
  }
  function navigate(to) {
    setPage(to);
    list.current?.scrollIntoView({ block: 'start' });
  }
  const filter = (k) => (
    <Filter
      key={k}
      field={k}
      change={change}
      choices={k === 'viaParty' ? partners : result.facets[k]}
      value={filters[k]}
    />
  );
  const audienceHint =
    'L’audience regroupe les adresses uniques des abonnés Pipedrive après contrôle des e-mails. Vérifie l’accord pour chaque société avant tout envoi.';
  return (
    <div className="people">
      <div className="heading">
        <div>
          <h1>Contacts</h1>
          <p>Pipedrive{data && ' · ' + stamp.format(new Date(data.asOf)) + ' · Paris'}</p>
        </div>
        <ViewSwitch
          labels={['Tous', 'Audience e-mail']}
          active={+audience}
          onChange={(n) => {
            setPage(1);
            setAudience(!!n);
          }}
        />
      </div>
      <div className="panel people-totals">
        {[
          ['clients', 'Clients'],
          ['prospects', 'Prospects'],
          ['subscribed', 'Abonnés'],
          ['audience', 'Audience potentielle'],
        ].map(([key, title]) => (
          <div key={key}>
            <span>{title}</span>
            <b>{count(data?.[key])}</b>
          </div>
        ))}
      </div>
      <p className="people-hint">
        {audienceHint}
        {dual && b !== 'A' && ' Choisis « Toutes les entreprises » pour voir les fiches à attribuer.'}
      </p>
      {stale && (
        <div role="status" className="people-stale">
          Le relevé date de plus de 75 minutes. L’audience est suspendue jusqu’au prochain relevé.
          <button className="all" onClick={result.retry}>
            Vérifier à nouveau
          </button>
        </div>
      )}
      {b === 'A' && (
        <div className="people-assign">
          {filter('assignment')}
          <p>
            {data &&
              count(data.unassigned) +
                ' ' +
                (data.unassigned === 1 ? 'fiche' : 'fiches') +
                ' à attribuer au total. '}
            Les fiches sans société sont exclues de l’audience.
          </p>
        </div>
      )}
      <div className="people-filters">
        <label className="field">
          <Icon name="search" size={18} />
          <input
            aria-label="Rechercher un contact"
            type="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            placeholder="Nom, e-mail ou organisation…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {filter('kind')}
        {filter('country')}
        <button
          className="secondary"
          aria-expanded={more}
          aria-controls={suffix}
          onClick={() => setMore(!more)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 7h3m5 0h10M3 17h10m5 0h3" />
            <circle cx="8.5" cy="7" r="2.5" />
            <circle cx="15.5" cy="17" r="2.5" />
          </svg>
          Filtres {selectedCount > 0 && <b>{selectedCount}</b>}
        </button>
      </div>
      {channels && (
        <div className="people-channel" role="group" aria-label="Circuit commercial Pipedrive">
          <small>Pipedrive</small>
          {filter('distributor')}
          <Icon name="next" />
          {filter('reseller')}
          {filter('role')}
          <button
            type="button"
            className="secondary"
            aria-pressed={filters.role === 'end'}
            onClick={() => change('role', filters.role === 'end' ? '' : 'end')}
          >
            {filters.role === 'end' ? (
              <Icon name="check" />
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="5" />
                <path d="M12 12h.2" />
              </svg>
            )}
            Clients finaux
          </button>
        </div>
      )}
      <div className="people-more" id={suffix} hidden={!more}>
        <div className="people-deal-filters" role="group" aria-label="Rôles confirmés par affaire">
          <strong>Affaires</strong>
          {filter('dealRole')}
          {filter('viaParty')}
          <DealNumber value={filters.linkedDeal} change={change} />
        </div>
        {advanced.map(filter)}
      </div>
      <div className="people-summary">
        <b role="status">
          {data ? count(data.total) + ' ' + (data.total === 1 ? 'contact' : 'contacts') : 'Contacts'}
        </b>
        {filters.orgId && (
          <button onClick={() => change('orgId', null)}>
            <span className="cut">{data?.rows[0]?.orgName || 'Organisation #' + filters.orgId}</span>
            <Icon name="close" size={14} />
          </button>
        )}
        {selectedDeals.map((key) => {
          const label =
            key === 'linkedDeal'
              ? 'Affaire #' + filters.linkedDeal
              : key === 'viaParty'
                ? 'Affaire · ' + partners[filters.viaParty]
                : 'Rôle confirmé · ' + dealRoleChoices[filters.dealRole];
          return (
            <button
              type="button"
              key={key}
              data-filter={key}
              title={label}
              aria-label={'Retirer ' + label}
              onClick={() => change(key, '')}
            >
              <span className="cut">{label}</span>
              <Icon name="close" size={14} />
            </button>
          );
        })}
        {!more &&
          selected.map((k) => (
            <button key={k} onClick={() => change(k, '')}>
              <span className="cut">{k === 'hasLinkedin' ? linkedinChoices[filters[k]] : filters[k]}</span>
              <Icon name="close" size={14} />
            </button>
          ))}
        {hasFilters && (
          <button className="all" onClick={reset}>
            Réinitialiser
          </button>
        )}
        {typeof onCampaign === 'function' && b === 'A' && (
          <span className="people-campaign-hint">Choisis une société pour préparer une campagne.</span>
        )}
        {campaignReady && (
          <button type="button" className="primary" onClick={() => onCampaign(selection)}>
            Préparer une campagne <Icon name="next" size={16} />
          </button>
        )}
      </div>
      <section
        className="panel people-results"
        aria-label="Contacts"
        ref={list}
        aria-busy={!data && !result.error}
      >
        {!data ? (
          <Feedback error={busy ? null : result.error} retry={result.retry} />
        ) : data.rows.length ? (
          <People rows={data.rows} b={b} openOrg={openOrg} openDeal={openDeal} dual={b === 'A'} />
        ) : (
          <div className="people-state">
            {audience ? 'Aucun contact dans cette audience.' : 'Aucun contact pour cette sélection.'}
            {audience && (
              <button className="all" onClick={() => setAudience(false)}>
                Voir les contacts
              </button>
            )}
          </div>
        )}
        {data && (page > 1 || data.total > pageSize) && (
          <div className="pager">
            <span>
              {data.rows.length
                ? count((page - 1) * pageSize + 1) +
                  '–' +
                  count((page - 1) * pageSize + data.rows.length) +
                  ' sur '
                : ''}
              {count(data.total)}
            </span>
            <button
              className="ib"
              aria-label="Page précédente"
              disabled={page === 1}
              onClick={() => navigate(page - 1)}
            >
              <Icon name="next" />
            </button>
            <button
              className="ib"
              aria-label="Page suivante"
              disabled={page * pageSize >= data.total}
              onClick={() => navigate(page + 1)}
            >
              <Icon name="next" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export function Contacts(props) {
  return <ContactList key={JSON.stringify([props.b, props.orgId, props.initialFilters])} {...props} />;
}

export function OrgContacts({ b, orgId, showAll, showNetwork, openDeal }) {
  const { data, error, retry } = useContacts({ brand: b, orgId, page: 1 });
  return (
    <section className="people-org">
      <div className="line">
        <h2>Contacts de l’organisation {data && '· ' + count(data.total)}</h2>
        <button className="all" onClick={showAll}>
          Tous les contacts <Icon name="next" />
        </button>
      </div>
      {data?.channels?.map((channel) => (
        <Channel key={channel.brand} person={channel} organization showNetwork={showNetwork} />
      ))}
      {!data ? (
        <Feedback error={error} retry={retry} />
      ) : data.rows.length ? (
        <People key={b + '-' + orgId} b={b} compact rows={data.rows.slice(0, 3)} openDeal={openDeal} />
      ) : (
        <p>Aucun contact rattaché à cette organisation.</p>
      )}
    </section>
  );
}

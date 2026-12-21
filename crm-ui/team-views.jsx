import { useState } from 'react';
import { ViewSwitch } from '../components/reseller-print';
import { PressSketch } from '../components/reseller-press';
import { networkNames } from '../lib/crm/marketing-content';
import { states, languages, Channel, Status } from './marketing-common';
import { relationship } from './team-model.mjs';
import {
  useApp,
  brands,
  stages,
  status,
  titles,
  I,
  fmt,
  date,
  norm,
  hit,
  monthNames,
  months,
  Avatar,
  B,
  Select,
  Empty,
  Badge,
  BoxTitle,
  Field,
  Pager,
  Spark,
  Ink,
  Plot,
  Head,
  Pairs,
  SheetFrame,
} from './workspace';
import './contacts.css';

const numberLabel = (n, s, p = s + 's') => fmt(n) + ' ' + (n === 1 ? s : p);
const byYear = (rows, key, y) => rows.filter((r) => r[key].startsWith(y));
const heading = (item) =>
  item.d?.t ||
  item.o?.name ||
  item.contact?.name ||
  item.order?.name ||
  item.event?.company ||
  item.post?.title ||
  'Sans nom';
const reference = (x) => (x ? '#' + x : '');
const shortLabel = ({ o, d, contact, order, event, post, infoPage, search, collection, title }) =>
  o
    ? 'Organisation'
    : d
      ? 'Affaire #' + d.id
      : contact
        ? 'Contact'
        : order
          ? 'Commande · Affaire #' + order.id
          : event
            ? [event.state === 'Support' ? 'Support' : 'Console Validation', reference(event.ref)]
                .filter(Boolean)
                .join(' ')
            : post
              ? 'Publication'
              : infoPage
                ? 'Mes accès'
                : search
                  ? 'Recherche'
                  : collection
                    ? title
                    : 'Détail';

function OverviewCards({ cards }) {
  return (
    <div className={'metrics team-metrics count-' + cards.length}>
      {cards.map(({ label, rows, subtitle, icon, action, field }, i) => (
        <button type="button" className={'panel metric metric' + i} key={label} onClick={action}>
          <span className="ml">
            <I n={icon} z={17} />
            {label}
          </span>
          <b className="num">{fmt(rows.length)}</b>
          <small>{subtitle}</small>
          {!i ? (
            <Ink />
          ) : (
            field && <Spark vs={months(rows, field)} color={['', '#335fff', '#00ae77', '#8751e9'][i]} />
          )}
        </button>
      ))}
    </div>
  );
}

export function Dashboard({ model: m }) {
  const { b, go, open, pages } = useApp();
  const [year, Y] = useState(String(m.current)),
    [mode, M] = useState(0);
  const { Year, DealTable } = m;
  const has = (k) => pages.includes(k);
  const deals = has('pipeline');
  const primary = deals
    ? 'pipeline'
    : has('orders')
      ? 'orders'
      : has('val')
        ? 'val'
        : has('contacts')
          ? 'contacts'
          : 'marketing';
  const recent = byYear(m.ds, 'a', year).filter((x) => !mode || x.s === (mode === 1 ? 'open' : 'won'));
  const cards = [];
  const series = [];
  function dated(label, icon, source, kind, field, subtitle) {
    const rows = byYear(source, field, year);
    const group = {
      label,
      icon,
      source,
      kind,
      rows,
      subtitle,
      field,
      action: () => open({ collection: rows, kind, title: label + ' · ' + year }),
    };
    cards.push(group);
    series.push(group);
  }
  if (deals) dated('Affaires créées', 'pipeline', m.ds, 'd', 'a', 'Année ' + year);
  if (has('orders')) dated('Affaires gagnées', 'win', m.orders, 'order', 'w', 'Date de gain');
  if (has('val')) {
    dated('Console Validations', 'val', m.val, 'event', 'date', 'Date de demande');
    dated('Support', 'support', m.support, 'event', 'date', 'Date du ticket');
  }
  if (deals)
    for (const [state, label, icon] of [
      ['open', 'Encore ouvertes', 'time'],
      ['won', 'Gagnées', 'win'],
      ['lost', 'Perdues', 'minus'],
    ]) {
      if (state === 'won' && has('orders')) continue;
      const rows = byYear(m.ds, 'a', year).filter((d) => d.s === state);
      cards.push({
        label,
        icon,
        rows,
        field: 'a',
        subtitle: 'Créées en ' + year,
        action: () => open({ collection: rows, kind: 'd', title: label + ' · Créées en ' + year }),
      });
    }
  if (has('contacts'))
    cards.push({
      label: 'Contacts',
      rows: m.contacts,
      subtitle: 'Répertoire',
      icon: 'contacts',
      action: () => go('contacts'),
    });
  if (has('org'))
    cards.push({
      label: 'Organisations',
      rows: m.organizations,
      subtitle: 'Tous les dossiers',
      icon: 'org',
      action: () => go('org'),
    });
  if (has('marketing')) {
    cards.push({
      label: 'Publications',
      icon: 'marketing',
      rows: m.marketing,
      subtitle: 'Tous les statuts',
      action: () => go('marketing'),
    });
    dated('Au calendrier', 'cal', m.marketing, 'post', 'date', 'Année ' + year);
  }
  const main = series[0];
  const bucket = (y) => ({ sold: byYear(main.source, main.field, y).map((x) => ({ w: x[main.field] })) });
  const onPoint = (i, cumulative) => {
    const rows = main.rows.filter((x) =>
      cumulative ? +x[main.field].slice(5, 7) <= i + 1 : +x[main.field].slice(5, 7) === i + 1
    );
    open({
      collection: rows,
      kind: main.kind,
      title: main.label + ' · ' + (cumulative ? 'Cumul · ' : '') + monthNames[i] + ' ' + year,
    });
  };
  return (
    <>
      <Head
        sub={brands[b]}
        actions={
          <div className="tools">
            {main && <Year v={year} set={Y} />}
            <button className="primary" onClick={() => go(primary)}>
              {deals ? 'Voir le pipeline' : titles[primary]}
              <I n="arrow" z={16} />
            </button>
          </div>
        }
      />
      <OverviewCards cards={cards.slice(0, 4)} />
      {main && (
        <div className="middle solo">
          <Plot
            a={bucket(year)}
            p={bucket(String(+year - 1))}
            year={year}
            countLabel={main.label}
            onPoint={onPoint}
            c=""
          />
        </div>
      )}
      {deals ? (
        <section className="panel recent">
          <BoxTitle
            extra={
              <div className="tools">
                <ViewSwitch active={mode} labels={['Toutes', 'Ouvertes', 'Gagnées']} onChange={M} />
                <button
                  className="ib"
                  aria-label="Voir les affaires de la sélection"
                  onClick={() => open({ collection: recent, kind: 'd', title: 'Affaires · ' + year })}
                >
                  <I n="up" z={16} />
                </button>
              </div>
            }
          >
            Dernières affaires
          </BoxTitle>
          <DealTable arr={recent.slice(0, 6)} />
        </section>
      ) : (
        <section className="panel recent">
          <BoxTitle nav={primary}>{titles[primary]}</BoxTitle>
          {primary === 'contacts' ? (
            <People rows={m.contacts.slice(0, 8)} />
          ) : (
            <div className="team-preview">
              <BriefList rows={main.rows.slice(0, 8)} kind={main.kind} />
            </div>
          )}
        </section>
      )}
    </>
  );
}

function People({ rows }) {
  const { open, b } = useApp();
  return (
    <div className="people-list">
      <div className="person-row thead" aria-hidden="true">
        <span>Contact</span>
        <span>Organisation</span>
        <span className="person-locale">Pays</span>
        <span className="person-type">Société</span>
        <span>Profil</span>
        <span />
      </div>
      {rows.map((person, i) => (
        <div className="person" key={i}>
          <button className="person-row" onClick={() => open({ contact: person })}>
            <span className="identity">
              <Avatar name={person.name} />
              <span>
                <b className="cut">{person.name || 'Contact sans nom'}</b>
                <small className="cut">{person.job}</small>
              </span>
            </span>
            <span className="person-org">
              <b className="cut">{person.orgName || 'Sans organisation'}</b>
            </span>
            <span className="person-locale cut">{person.country || '—'}</span>
            <span className="person-type">
              <B b={b} tag />
            </span>
            <span className="person-status">
              <span className={'badge ' + (person.kind === 'client' ? 'eligible' : 's1')}>
                <i />
                {relationship[person.kind]}
              </span>
            </span>
            <I n="right" z={15} />
          </button>
        </div>
      ))}
      {!rows.length && <Empty />}
    </div>
  );
}

function EventStatus({ row }) {
  return (
    <span
      className={
        'badge ' +
        ({ Éligible: 'eligible', 'Non éligible': 'rejected', Support: 's2' }[row.state] || 'review')
      }
    >
      <i />
      {row.state}
    </span>
  );
}
function Gallery({ rows }) {
  const { open } = useApp();
  return rows.length ? (
    <div className="media-grid">
      {rows.map((row, i) => (
        <button className="panel machine" key={i} onClick={() => open({ event: row })}>
          <div className="visual">
            {row.units ? (
              <PressSketch mini press={{ model: row.machine, units: row.units, format: row.format }} />
            ) : (
              <div className="nopic">
                <I n="press" z={36} />
                <small>Configuration à compléter</small>
              </div>
            )}
            {row.ref && <span className="labelid">#{row.ref}</span>}
          </div>
          <div className="mcbody">
            <div className="line">
              <EventStatus row={row} />
              <small>{date(row.date)}</small>
            </div>
            <h3 className="cut">{row.company || 'Société à préciser'}</h3>
            <span className="cut">{row.machine || 'Presse à préciser'}</span>
            <div className="machine-foot">
              <small className="cut">
                {[row.country, row.units && numberLabel(row.units, 'groupe'), row.format]
                  .filter(Boolean)
                  .join(' · ') || 'Informations partielles'}
              </small>
              <I n="up" z={15} />
            </div>
          </div>
        </button>
      ))}
    </div>
  ) : (
    <Empty />
  );
}
function RecordsTable({ rows, orders }) {
  const { b, open } = useApp();
  return (
    <div className="panel table team-table">
      <div className="drow thead">
        <span>Organisation</span>
        <span>{orders ? 'Entreprise' : 'Presse'}</span>
        <span>{orders ? 'N° de commande' : 'Statut'}</span>
        <span>{orders ? 'Pays' : 'Groupes'}</span>
        <span>{orders ? 'Gain' : 'Demande'}</span>
        <span />
      </div>
      {rows.map((row, i) => {
        const name = (orders ? row.name : row.company) || 'Sans organisation';
        return (
          <button className="drow" key={i} onClick={() => open(orders ? { order: row } : { event: row })}>
            <span className="identity">
              <Avatar name={name} />
              <span>
                <b className="cut">{name}</b>
                <small className="cut">
                  {[reference(orders ? row.id : row.ref), orders ? row.country : row.machine]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
            </span>
            <span className="dbrand cut">{orders ? <B b={b} tag /> : row.machine || '—'}</span>
            <span className="dbadge">
              {orders ? <b className="cut">{row.po || 'À compléter'}</b> : <EventStatus row={row} />}
            </span>
            <span className="amt cut">{orders ? row.country || '—' : row.units || '—'}</span>
            <span className="when">{date(orders ? row.w : row.date)}</span>
            <I n="right" z={15} />
          </button>
        );
      })}
      {!rows.length && <Empty />}
    </div>
  );
}

export function TeamRecords({ model: m }) {
  const { b, page } = useApp(),
    { Year } = m;
  const [q, Q] = useState(''),
    [year, Y] = useState(''),
    [filter, F] = useState(''),
    [n, N] = useState(0),
    [view, V] = useState(0);
  const contacts = page === 'contacts',
    orders = page === 'orders',
    machines = ['val', 'press'].includes(page);
  const gallery = machines && !view;
  const size = gallery ? 12 : 20;
  const field = orders ? 'w' : 'date';
  const all = m[page];
  const rows = all.filter(
    (row) =>
      hit(row.key, q) &&
      (contacts || row[field].startsWith(year)) &&
      (!filter ||
        (contacts
          ? row.kind === filter
          : orders
            ? filter === 'known'
              ? !!row.po
              : !row.po
            : row.state === filter))
  );
  const change = (f) => (value) => {
    N(0);
    f(value);
  };
  const hints = {
    contacts: 'Nom, organisation, fonction, pays…',
    orders: 'Organisation, commande, affaire…',
  };
  const subtitles = {
    contacts: 'Annuaire des contacts',
    orders: 'Une ligne par affaire gagnée. Une commande peut regrouper plusieurs affaires.',
    val: 'Validations reliées par référence d’affaire.',
    press: 'Une fiche par validation avec une presse renseignée.',
    support: 'Demandes de support',
  };
  return (
    <div className={contacts ? 'people' : ''}>
      <Head
        sub={brands[b] + ' · ' + subtitles[page]}
        actions={
          machines ? <ViewSwitch labels={['Galerie', 'Liste']} active={view} onChange={change(V)} /> : null
        }
      />
      <div className="filters">
        <Field q={q} set={change(Q)} hint={hints[page] || 'Client, presse, référence…'} />
        {!contacts && <Year v={year} set={change(Y)} all />}
        {page !== 'support' && (
          <Select
            label={contacts ? 'Profil' : orders ? 'Référence' : 'Éligibilité'}
            v={filter}
            set={change(F)}
            items={
              contacts
                ? [['', 'Tous les profils'], ...Object.entries(relationship)]
                : orders
                  ? [
                      ['', 'Toutes les références'],
                      ['known', 'Renseignées'],
                      ['missing', 'À compléter'],
                    ]
                  : [['', 'Tous les avis'], ...['Éligible', 'Non éligible', 'À vérifier'].map((k) => [k, k])]
            }
          />
        )}
        <strong>{numberLabel(rows.length, contacts ? 'contact' : orders ? 'affaire' : 'dossier')}</strong>
      </div>
      {contacts ? (
        <section className="panel">
          <People rows={rows.slice(n * size, (n + 1) * size)} />
        </section>
      ) : gallery ? (
        <Gallery rows={rows.slice(n * size, (n + 1) * size)} />
      ) : (
        <RecordsTable orders={orders} rows={rows.slice(n * size, (n + 1) * size)} />
      )}
      <Pager n={n} set={N} total={rows.length} size={size} />
    </div>
  );
}

function BriefList({ rows, kind }) {
  const { open } = useApp();
  if (!rows.length) return <Empty />;
  return rows.map((row, i) => {
    const item = { [kind]: row };
    const detail = {
      o: row.country,
      d: reference(row.id),
      order: row.po || reference(row.id),
      contact: row.job || row.orgName,
      event: row.machine || reference(row.ref),
      post: networkNames[row.channel],
    }[kind];
    return (
      <button className="result team-result" key={i} onClick={() => open(item)}>
        {kind === 'post' ? <Channel channel={row.channel} compact /> : <Avatar name={heading(item)} />}
        <span className="cut">
          <b className="cut">{heading(item)}</b>
          <small className="cut">{detail}</small>
        </span>
        {kind === 'd' ? <Badge d={row} /> : kind === 'event' ? <EventStatus row={row} /> : null}
        <I n="right" z={15} />
      </button>
    );
  });
}
function FullList({ rows, kind }) {
  const [n, N] = useState(0);
  return (
    <>
      <BriefList rows={rows.slice(n * 20, n * 20 + 20)} kind={kind} />
      <Pager n={n} set={N} total={rows.length} />
    </>
  );
}
function Search({ model: m }) {
  const { b, open } = useApp();
  const [q, Q] = useState('');
  const groups = [
    ['Organisations', 'o', m.organizations],
    ['Affaires', 'd', m.ds],
    ['Contacts', 'contact', m.contacts],
    ['Commandes', 'order', m.orders],
    ['Validations et support', 'event', m.events],
    ['Marketing', 'post', m.marketing],
  ]
    .map(([label, kind, rows]) => ({
      label,
      kind,
      rows: rows.filter((r) =>
        hit(r.key ?? norm([r.title, networkNames[r.channel], states[r.status]].join(' ')), q)
      ),
    }))
    .filter((g) => g.rows.length);
  return (
    <div className="detail find">
      <input
        autoFocus
        type="search"
        aria-label="Recherche globale"
        placeholder="Rechercher dans le CRM…"
        value={q}
        onChange={(e) => Q(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && q.trim() && groups.length) open({ [groups[0].kind]: groups[0].rows[0] });
        }}
      />
      <small>{brands[b]} · Tout l’historique</small>
      {groups.map(({ label, kind, rows }) => (
        <section key={kind}>
          <h3>
            {label} · {fmt(rows.length)}
          </h3>
          <BriefList rows={rows.slice(0, 5)} kind={kind} />
          {rows.length > 5 && (
            <button className="all" onClick={() => open({ collection: rows, kind, title: label })}>
              Tout voir <I n="arrow" z={15} />
            </button>
          )}
        </section>
      ))}
      {!groups.length && <Empty />}
    </div>
  );
}
function CompanyLink({ org }) {
  const { open } = useApp();
  if (!org) return null;
  return (
    <button className="orglink" onClick={() => open({ o: org })}>
      <Avatar name={org.name} />
      <span>
        <small>Organisation Pipedrive</small>
        <b>{org.name}</b>
      </span>
      <I n="right" />
    </button>
  );
}
function Related({ label, kind, rows }) {
  const { open } = useApp();
  if (!rows?.length) return null;
  return (
    <>
      <h2 className="sec">
        {label} · {fmt(rows.length)}
      </h2>
      <BriefList rows={rows.slice(0, 5)} kind={kind} />
      {rows.length > 5 && (
        <button className="all" onClick={() => open({ collection: rows, kind, title: label })}>
          Tout voir <I n="arrow" z={15} />
        </button>
      )}
    </>
  );
}
function TechnicalDetail({ row }) {
  return (
    <section className="technical">
      <div className="line">
        <EventStatus row={row} />
        <small>{date(row.date)}</small>
      </div>
      <h3>{row.machine || 'Modèle à préciser'}</h3>
      {row.units && (
        <>
          <PressSketch press={{ model: row.machine, units: row.units, format: row.format }} />
          <small>Réception ← Schéma indicatif ← Margeur</small>
        </>
      )}
      <Pairs
        items={[
          [row.state === 'Support' ? 'Référence' : 'Affaire', reference(row.ref)],
          ['Pays', row.country],
          ['Groupes', row.units],
          ['Format', row.format],
        ]}
      />
    </section>
  );
}

function Details({ item, model: m }) {
  const { b, me, chat, pages, update, preview } = useApp();
  const { o, d, order, event, contact, post, infoPage, collection, kind } = item;
  if (infoPage)
    return (
      <div className="detail">
        <B b={b} tag />
        <h1 className="sec">{me.email}</h1>
        <Pairs
          items={[
            ['Société', brands[b]],
            [
              preview ? 'Droits du collaborateur' : 'Accès',
              me[b].permissions.includes('drafts') ? 'Lecture et création de brouillons' : 'Lecture seule',
            ],
          ]}
        />
        <h2 className="sec">Rubriques accessibles</h2>
        <p>{pages.map((k) => titles[k]).join(' · ')}</p>
        <div className="team-actions">
          <button className="primary" onClick={update}>
            Actualiser les dossiers
          </button>
          {chat && !preview && (
            <a href="/account/crm/chatgpt" className="secondary">
              Mes accès ChatGPT <I n="arrow" z={15} />
            </a>
          )}
        </div>
      </div>
    );
  if (collection)
    return (
      <div className="detail">
        <FullList rows={collection} kind={kind} />
      </div>
    );
  if (o)
    return (
      <div className="detail">
        <div className="dtop">
          <Avatar big name={o.name} />
          <div>
            <h1>{o.name}</h1>
            <p>{[o.country, 'Organisation #' + o.id].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <Related label="Contacts de l’organisation" kind="contact" rows={o.contacts} />
        <Related label="Affaires" kind="d" rows={o.deals} />
        <Related label="Commandes" kind="order" rows={o.orders} />
      </div>
    );
  if (contact)
    return (
      <div className="detail">
        <div className="dtop">
          <Avatar big name={contact.name} />
          <div>
            <h1>{contact.name || 'Contact sans nom'}</h1>
            <p>{contact.job}</p>
          </div>
        </div>
        <CompanyLink org={m.orgs[contact.orgId]} />
        <Pairs
          items={[
            ['Organisation', contact.orgName],
            ['Pays', contact.country],
            ['Profil', relationship[contact.kind]],
            ['Société', brands[b]],
          ]}
        />
      </div>
    );
  if (post)
    return (
      <div className="detail deal">
        <div className="line">
          <Channel channel={post.channel} />
          <Status status={post.status} />
        </div>
        <h1>{post.title}</h1>
        <Pairs
          items={[
            ['Société', brands[b]],
            ['Date', post.date ? date(post.date) : 'Non programmée'],
            ['Langue', languages[post.language]],
          ]}
        />
      </div>
    );
  const ref = d?.id ?? order?.id ?? (event?.state !== 'Support' && event?.ref ? Number(event.ref) : null);
  const relatedDeal = m.byId.get(ref),
    won = m.orderById.get(ref),
    cv = m.validationsByDeal.get(ref);
  const org = m.orgs[d?.o ?? order?.o];
  return (
    <div className="detail deal">
      <div className="line">
        <B b={b} tag />
        {d ? (
          <Badge d={d} />
        ) : order ? (
          <span className="badge won">
            <i />
            Gagnée
          </span>
        ) : null}
      </div>
      <h1>{heading(item)}</h1>
      {d && (
        <p>
          Affaire #{d.id} · Créée le {date(d.a)}
        </p>
      )}
      {order && <p>{order.po ? 'Commande ' + order.po : 'Référence à compléter'}</p>}
      {event && <TechnicalDetail row={event} />}
      <CompanyLink org={org} />
      <Related label="Contacts de l’organisation" kind="contact" rows={org?.contacts} />
      {!event && cv && (
        <>
          <h2 className="sec">Console Validation</h2>
          <TechnicalDetail row={cv} />
        </>
      )}
      {d && (
        <>
          <h2 className="sec">Suivi commercial</h2>
          <Pairs
            items={[
              ['Référence', reference(d.id)],
              ['Étape Pipedrive', stages[d.g]],
              ['Statut', status[d.s]],
              ['Pays', d.country],
              ['Mise à jour', date(d.u)],
            ]}
          />
        </>
      )}
      {order && (
        <Pairs
          items={[
            ['N° de commande', order.po || 'À compléter'],
            ['Affaire', reference(order.id)],
            ['Gain', date(order.w)],
            ['Pays', order.country],
          ]}
        />
      )}
      {!d && relatedDeal && <Related label="Affaire" rows={[relatedDeal]} kind="d" />}
      {!order && won && <Related label="Commande" rows={[won]} kind="order" />}
      {order?.po && !order.po.includes('…') && (
        <Related
          label="Autres affaires gagnées avec cette référence"
          kind="order"
          rows={m.orders.filter((r) => r.id !== order.id && r.po === order.po)}
        />
      )}
    </div>
  );
}

export function TeamSheet({ stack, close, back, model }) {
  const item = stack.at(-1);
  return (
    <SheetFrame {...{ stack, close, back }} label={shortLabel(item)}>
      {item.search ? <Search model={model} /> : <Details item={item} model={model} />}
    </SheetFrame>
  );
}

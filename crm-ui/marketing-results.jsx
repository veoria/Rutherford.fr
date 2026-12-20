import { useState } from 'react';
import { networkNames as networks, permalinkAllowed } from '../lib/crm/marketing-content';
import { Channel, Status } from './marketing-common';
import { reportPosts, resultSum, resultValue } from './marketing-results.mjs';
import './marketing-results.css';

const labels = {
  posts: 'Publications',
  views: 'Vues',
  impressions: 'Impressions',
  clicks: 'Clics',
  likes: 'Réactions',
  comments: 'Commentaires',
  shares: 'Partages',
};
const commerce = { conversions: 'Console Validation', orders: 'Commandes', revenue: 'CA HT' };
const fmt = new Intl.NumberFormat('fr-FR');
const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const display = (value, key) =>
  value === null ? '—' : key === 'revenue' ? eur.format(value / 100) : fmt.format(value);
const stamp = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});
const date = (value) => (Number.isFinite(Date.parse(value)) ? stamp.format(new Date(value)) : 'Date inconnue');
const title = (p) => p.title || p.text || 'Publication sans titre';
const size = 10;

function PostRow({ post, pending, fields, busy, onEdit, onRefresh }) {
  const manual = post.source === 'manual';
  return (
    <div className="mr-post">
      <div className="mr-line">
        <button type="button" className="mr-link" disabled={busy} onClick={() => onEdit(post)}>
          <Channel channel={post.channel} compact />
          <span>
            <b className="cut">{title(post)}</b>
            <small>
              {networks[post.channel]} · {date(post.scheduledAt)}
            </small>
          </span>
        </button>
        <div className="mr-actions">
          {pending ? (
            <Status status={post.status} />
          ) : post.source === 'buffer' ? (
            <small>{post.syncedAt ? 'Buffer · ' + date(post.syncedAt) : 'Buffer'}</small>
          ) : (
            manual && <small>Saisie manuelle</small>
          )}
          {post.source === 'buffer' && (
            <button
              type="button"
              disabled={busy}
              aria-label={'Actualiser sur Buffer · ' + title(post)}
              onClick={() => onRefresh(post)}
            >
              {pending ? 'Vérifier sur Buffer' : 'Actualiser'}
            </button>
          )}
          {manual && (
            <button
              type="button"
              disabled={busy}
              aria-label={'Compléter les chiffres · ' + title(post)}
              onClick={() => onEdit(post)}
            >
              Compléter
            </button>
          )}
          {!pending && post.permalink && permalinkAllowed(post.channel, post.permalink) && (
            <a
              href={post.permalink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'Voir sur ' + networks[post.channel] + ' · ' + title(post)}
            >
              Voir ↗
            </a>
          )}
        </div>
      </div>
      {!pending && (
        <div className={'mr-facts' + (fields.revenue ? ' mr-nine' : '')}>
          {Object.entries(fields)
            .filter(([key]) => key !== 'posts')
            .map(([key, label]) => (
              <span key={key}>
                <small>{label}</small>
                <b>{display(resultValue(post, key), key)}</b>
              </span>
            ))}
        </div>
      )}
    </div>
  );
}

export function MarketingResults({ brand, posts, onEdit, onRefresh, onCreate, busy }) {
  const [period, setPeriod] = useState('');
  const [channel, setChannel] = useState('');
  const [selected, setMetric] = useState('posts');
  const [limit, setLimit] = useState(size);
  const rutherford = brand === 'R';
  const fields = rutherford ? { ...labels, ...commerce } : labels;
  const metric = fields[selected] ? selected : 'posts';
  const keys = rutherford
    ? ['posts', 'views', 'clicks', 'conversions', 'orders', 'revenue']
    : ['posts', 'views', 'impressions', 'clicks'];
  const results = reportPosts(posts, period, channel);
  const pending = posts.filter(
    (p) =>
      p.source === 'buffer' &&
      p.status === 'scheduled' &&
      Date.parse(p.scheduledAt) <= Date.now() &&
      (!channel || p.channel === channel)
  );
  const ranking = Object.keys(networks)
    .flatMap((name) => {
      const list = results.filter((p) => p.channel === name);
      return list.length ? [{ name, total: list.length, ...resultSum(list, metric) }] : [];
    })
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const maximum = Math.max(1, ...ranking.map((row) => Math.abs(row.value ?? 0)));
  const filtered = !!(period || channel);
  const actions = { onEdit, onRefresh, busy };
  const reset = () => {
    setPeriod('');
    setChannel('');
    setLimit(size);
  };
  return (
    <div className="mr-root">
      <div className="mr-line">
        <h2>Résultats des publications</h2>
        <div className="mr-filters">
          <select
            aria-label="Période de publication"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setLimit(size);
            }}
          >
            <option value="">Toutes les dates</option>
            <option value="30">30 derniers jours</option>
            <option value="90">90 derniers jours</option>
            <option value="month">Ce mois-ci</option>
            <option value="year">Cette année</option>
          </select>
          <select
            aria-label="Réseau des publications"
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setLimit(size);
            }}
          >
            <option value="">Tous les réseaux</option>
            {Object.entries(networks).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          {filtered && (
            <button type="button" onClick={reset}>
              Réinitialiser
            </button>
          )}
        </div>
      </div>
      {results.length ? (
        <>
          <section className="panel mr-summary" aria-label="Totaux des publications diffusées">
            <div className={'mr-totals' + (rutherford ? ' mr-six' : '')}>
              {keys.map((key) => {
                const { value, count } = resultSum(results, key);
                return (
                  <button type="button" key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
                    <span>{fields[key]}</span>
                    <strong>{display(value, key)}</strong>
                    <small>
                      {key === 'posts'
                        ? ranking.length === 1
                          ? networks[ranking[0].name]
                          : ranking.length + ' réseaux'
                        : count === 0
                          ? 'Indisponible'
                          : count === results.length
                            ? 'Toutes les publications'
                            : 'Partiel · ' + count + ' sur ' + results.length}
                    </small>
                  </button>
                );
              })}
            </div>
            <div className="mr-chart">
              <div className="mr-line">
                <h3>Par réseau</h3>
                <select
                  aria-label="Indicateur à comparer"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value)}
                >
                  {Object.entries(fields).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {ranking.map(({ name, total, value, count }) => (
                <div className="mr-bar" key={name}>
                  <Channel channel={name} />
                  <span className="mr-track" aria-hidden="true">
                    {value !== null && (
                      <i
                        style={{ width: (100 * Math.abs(value)) / maximum + '%' }}
                        className={value < 0 ? 'mr-negative' : ''}
                      />
                    )}
                  </span>
                  <span>
                    <b>{display(value, metric)}</b>
                    {count < total && <small>{count ? count + ' sur ' + total : 'Indisponible'}</small>}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="panel mr-list">
            <h3>
              Par publication <small>· {fmt.format(results.length)}</small>
            </h3>
            {results.slice(0, limit).map((post) => (
              <PostRow key={post.id} post={post} fields={fields} {...actions} />
            ))}
            {results.length > limit && (
              <button type="button" className="mr-more" onClick={() => setLimit((n) => n + size)}>
                Voir plus de publications
              </button>
            )}
          </section>
        </>
      ) : (
        <section className="panel mr-empty">
          <div role="status">
            <h3>{filtered ? 'Aucune publication pour cette sélection' : 'Premiers résultats après diffusion'}</h3>
            <p>
              {filtered
                ? 'Élargis la période ou choisis un autre réseau.'
                : 'Depuis le Studio, ajoute une publication déjà diffusée et saisis ses chiffres. Tu pourras les compléter ici à tout moment.'}
            </p>
          </div>
          {!filtered && onCreate && (
            <button type="button" className="secondary" disabled={busy} onClick={() => onCreate()}>
              Ouvrir le Studio
            </button>
          )}
        </section>
      )}
      {pending.length > 0 && (
        <section className="panel mr-list">
          <h3>
            Diffusion à vérifier <small>· hors bilan, toutes dates</small>
          </h3>
          {pending.map((post) => (
            <PostRow key={post.id} post={post} pending {...actions} />
          ))}
        </section>
      )}
      <details className="panel mr-method">
        <summary>Comment lire ces résultats ?</summary>
        <p>
          La période suit la date de publication, à l’heure de Paris. Les chiffres sont les derniers cumuls connus
          pour chaque publication. Un tiret indique une valeur indisponible. Les totaux partiels couvrent
          uniquement les publications renseignées. Les vues et les impressions restent distinctes. Les chiffres de
          Buffer peuvent arriver avec un décalage. Les réactions incluent les mentions « J’aime ».
        </p>
        {rutherford && (
          <p>
            Une Console Validation terminée est rattachée au lien de la publication si ses paramètres UTM ont été
            conservés au premier contact de la session. Le CA HT est compté une seule fois, uniquement si tous les
            identifiants de la facture renvoient à la même publication. Une commande partagée entre plusieurs
            publications est exclue du décompte. Sans lien suivi, les conversions restent inconnues.
          </p>
        )}
      </details>
    </div>
  );
}

import { orderLinks } from './order-links.mjs';
import './order-links.css';

export function OrderLinks({ deal, deals, notes, guide, open, date, name, status }) {
  const { matches, evidence, byId } = orderLinks(deal, deals, notes);
  if (!deal.po && !evidence.length) return null;
  function reference(id, detail) {
    const row = byId.get(id);
    const label = (
      <>
        <b>#{id}</b>
        <span>{row ? name(row) : 'Hors du relevé'}</span>
        <small>{detail}</small>
      </>
    );
    if (!row || id === deal.id)
      return (
        <div key={id} className="po-row" aria-current={row ? 'true' : undefined}>
          {label}
        </div>
      );
    return (
      <button type="button" className="po-row" key={id} onClick={() => open(id)}>
        {label}
      </button>
    );
  }
  return (
    <section className="po-history" aria-label="Commande et facturation">
      <h2>Commande et facturation</h2>
      {notes === null && (
        <p role="status">Notes de facturation indisponibles. Vérifie la facture dans Pennylane.</p>
      )}
      {evidence.map((n) => {
        const replaced = n.replaced.includes(deal.id);
        return (
          <article className="po-card" key={JSON.stringify([n.issuer, n.invoice])}>
            <strong className={replaced ? 'po-replaced' : 'po-billed'}>
              {replaced ? 'Affaire remplacée sur ce bon' : 'Affaire incluse sur cette facture'}
            </strong>
            <h3>
              Bon {n.po} · {n.invoice}
            </h3>
            <small>
              {n.issuer} · {date(n.invoiced_on)}
            </small>
            <p>{n.note}</p>
            <div className="po-list">
              {n.included.map((id) => reference(id, 'Facturée'))}
              {n.replaced.map((id) => reference(id, 'Remplacée'))}
            </div>
            <small>Note interne · Vérification du {date(n.checked_on)}</small>
          </article>
        );
      })}
      {(!!deal.po || matches.length > 1) && (
        <details open={!evidence.length && matches.length > 1}>
          <summary>
            Bon {deal.po} dans Pipedrive{matches.length > 1 && ' · ' + matches.length + ' affaires'}
          </summary>
          <p>
            Un même numéro peut figurer sur plusieurs fiches. Vérifie les ID sur la facture avant de conclure
            une vente.
          </p>
          {matches.length > 1 && (
            <div className="po-list">{matches.map((d) => reference(d.id, status[d.s]))}</div>
          )}
        </details>
      )}
      {guide && (
        <details>
          <summary>Où chercher la facture dans Pennylane ?</summary>
          <p>{guide}</p>
        </details>
      )}
    </section>
  );
}

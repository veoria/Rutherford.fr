import { useCallback, useEffect, useRef, useState } from 'react';
import { AcquisitionCard } from './acquisition-card';
import { mailboxScope } from './mailbox.mjs';
import { MailboxPanel, useMailbox } from './mailbox.jsx';
import { MailAutomation } from './mail-automation';
import { approvedScope, automationRequest, canApprove } from './mail-automation.mjs';

const pageSize = 30;
const companies = { R: 'Rutherford', V: 'VEORIA' };
const messages = {
  approve: 'Texte validé. Effectue l’envoi dans LinkedIn, puis confirme-le ici.',
  done: 'Action enregistrée. Le parcours a été mis à jour.',
  later: 'Action reportée à demain.',
  replied: 'Réponse enregistrée. Le parcours s’arrête pour ce contact.',
  stop: 'Suivi arrêté pour ce contact.',
};

function Queue({ brand, request, preview, showCampaigns, canProspect, sender, outlook, mailbox }) {
  const [offset, page] = useState(0);
  const scope = { brand, preview, canProspect };
  const allowed = approvedScope(scope, mailbox);
  const from = allowed && mailbox.data.canSend && mailbox.active ? sender : '';
  const [transition, setTransition] = useState('');
  const [approvalRevision, refreshApproval] = useState(0);
  const [data, set] = useState(null);
  const [loading, load] = useState(true);
  const [error, fail] = useState('');
  const [message, notify] = useState('');
  const read = useRef(null);
  const write = useRef(null);
  const reload = useCallback(async (background = false) => {
    if (write.current || (background && read.current)) return;
    read.current?.abort();
    const ctrl = new AbortController();
    read.current = ctrl;
    if (!background) load(true);
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const result = await request({ action: 'acquisition', brand, offset }, ctrl.signal);
      if (read.current !== ctrl) return;
      if (!Array.isArray(result.items) || !Number.isInteger(result.total)) throw 500;
      if (offset && result.total <= offset) {
        page(Math.floor(Math.max(0, result.total - 1) / pageSize) * pageSize);
        set(null);
      } else set(result);
      fail('');
    } catch (code) {
      if (read.current === ctrl) {
        set(null);
        fail([401, 403].includes(code) ? 'Accès refusé ou session expirée.' : 'Impossible de charger tes actions.');
      }
    } finally {
      clearTimeout(timer);
      if (read.current === ctrl) {
        read.current = null;
        load(false);
      }
    }
  }, [brand, offset, request]);
  useEffect(() => {
    reload();
    const check = () => { if (!document.hidden) reload(true); };
    const timer = setInterval(check, 60000);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
      read.current?.abort();
      write.current?.abort();
      read.current = write.current = null;
    };
  }, [reload]);

  // Share the write lock with individual task updates. Re-read the queue
  // even when an approval response is lost, before exposing manual actions.
  async function changeAutomation(action, row) {
    if (!mailbox || preview || brand !== 'R' || !canProspect || write.current || loading ||
        (action === 'approve' && !canApprove(row, from))) throw 409;
    const ctrl = new AbortController();
    write.current = ctrl;
    read.current?.abort();
    read.current = null;
    setTransition(row.campaign);
    load(true);
    fail('');
    notify('');
    const timeout = setTimeout(() => ctrl.abort(), 25000);
    try {
      await automationRequest(action, row, ctrl.signal);
    } finally {
      clearTimeout(timeout);
      if (write.current === ctrl) {
        write.current = null;
        await reload();
        setTransition('');
      }
    }
  }

  async function onAction(item, state, extra = {}) {
    if (preview || write.current || loading ||
        (item.automated && !['replied', 'stop'].includes(state))) return;
    const ctrl = new AbortController();
    write.current = ctrl;
    read.current?.abort();
    read.current = null;
    load(true);
    notify('');
    fail('');
    const { campaign, version, person, step } = item;
    const timeout = setTimeout(() => ctrl.abort(), 25000);
    let issue = '';
    try {
      const result = await request({
        action: 'acquisitionStatus', brand, campaign, version, person, step, state, ...extra,
      }, ctrl.signal);
      if (result?.ok !== true) throw 500;
      if (write.current === ctrl) {
        notify(messages[state]);
        // A stop or reply can clear an incident and changes the campaign revision.
        if (item.automated) refreshApproval(value => value + 1);
      }
    } catch (code) {
      issue = code === 409
        ? 'Cette étape a changé. Vérifie sa situation avant de poursuivre.'
        : 'Enregistrement non confirmé. Vérifie le suivi avant de réessayer.';
    } finally {
      clearTimeout(timeout);
      if (write.current === ctrl) {
        write.current = null;
        await reload();
        if (issue) fail(issue);
      }
    }
  }
  function move(next) {
    notify('');
    set(null);
    page(next);
  }
  return (
    <>
    {mailbox && !preview && brand === 'R' && canProspect && (
      <MailAutomation key={JSON.stringify([allowed, from, approvalRevision])} sender={from} allowed={allowed}
        locked={loading || !!mailbox.busy} change={changeAutomation} />
    )}
    <section className="acq-list" aria-label={'Actions de campagne · ' + companies[brand]} aria-busy={loading}>
      <div className="day-line acq-heading">
        <h2>{companies[brand]} · {data ? data.total.toLocaleString('fr-FR') + ' à traiter' : 'Mes actions'}</h2>
        <button type="button" className="day-link" disabled={loading} onClick={() => reload()}>Actualiser</button>
      </div>
      {message && <p className="acq-notice" role="status">{message}</p>}
      {error && <div className="day-alert" role="alert">{error}</div>}
      {preview && <p className="day-sources">Aperçu en lecture seule. Seul le responsable peut confirmer son action.</p>}
      <div className="day-list">
        {!data && loading && <div className="day-empty" role="status">Chargement des actions…</div>}
        {data?.total === 0 && (
          <div className="day-empty">
            <strong>Aucune action à échéance</strong>
            <p>{!canProspect
              ? 'Les étapes de prospection nécessitent aussi le droit Contacts pour cette société. Tes pistes de suivi commercial restent dans Suggestions.'
              : showCampaigns
              ? 'Choisis le responsable de chaque étape dans Campagnes. Les étapes que tu gardes apparaîtront ici le jour prévu.'
              : 'Tes invitations LinkedIn, messages, appels et e-mails apparaîtront ici à la date prévue, si tu es responsable de l’étape.'}</p>
            {showCampaigns && <button className="day-btn" type="button" onClick={showCampaigns}>Ouvrir les campagnes</button>}
          </div>
        )}
        {data?.items.map((item) => (
          <AcquisitionCard key={[brand, item.campaign, item.person, item.step].join('/')}
            item={{ ...item, brand, ...(item.campaign === transition && { automated: true }) }} preview={preview} busy={loading} onAction={onAction} sender={sender} outlook={outlook} />
        ))}
        {data?.total > pageSize && (
          <div className="day-line day-pager">
            <button type="button" className="day-btn" disabled={loading || offset===0} onClick={() => move(offset-pageSize)}>Précédent</button>
            <span>{1 + offset / pageSize} / {Math.ceil(data.total / pageSize)}</span>
            <button type="button" className="day-btn" disabled={loading || offset+pageSize>=data.total} onClick={() => move(offset+pageSize)}>Suivant</button>
          </div>
        )}
      </div>
    </section>
    </>
  );
}

export function PersonalTasks({ brand, ...props }) {
  const scope = mailboxScope(brand, props.preview);
  const mailbox = useMailbox(scope);
  const outlook = scope === 'R' && props.canProspect && mailbox.data?.profileOnly === false;
  const sender = outlook && mailbox.active ? mailbox.data.email : '';
  return (
    <>
      {scope && <MailboxPanel mailbox={mailbox} />}
      {brand === 'V' && !props.preview && (
        <p className="day-sources">VEORIA · La connexion à Google Workspace est prévue. Pour l’instant, envoie tes e-mails et signale les réponses manuellement.</p>
      )}
      {brand === 'A' && !props.preview && (
        <p className="day-sources">Choisis une société pour consulter les options de messagerie. Chez VEORIA, l’envoi et le suivi restent manuels en attendant Google Workspace.</p>
      )}
      {(brand === 'A' ? ['R', 'V'] : [brand]).map((b) => <Queue key={b} brand={b} sender={sender} outlook={outlook}
        mailbox={scope && (mailbox.data || mailbox.error) ? mailbox : null} {...props} />)}
      <div className="day-foot"><small>Les actions LinkedIn et les appels restent manuels. Vérifie les derniers échanges avant de relancer.</small></div>
    </>
  );
}

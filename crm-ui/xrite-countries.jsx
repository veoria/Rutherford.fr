import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryTable, countryCsv } from './xrite-countries.mjs';
import { xriteEmail } from './xrite-email.mjs';
import './xrite-countries.css';

// Keep the CRM table styles out of the email without opening a frame or
// changing the admin content security policy. The template is generated here.
function EmailPreview({html}) {
  const host = useRef(null);
  useLayoutEffect(() => {
    const root = host.current.shadowRoot || host.current.attachShadow({mode:'open'});
    const doc = new DOMParser().parseFromString(html, 'text/html');
    root.replaceChildren(doc.querySelector('style'), doc.body.firstElementChild);
  }, [html]);
  return <div ref={host} className="xr-preview" />;
}

export function XriteCountries({groups, period, asOf, filtered, close}) {
  const [language, setLanguage] = useState('fr');
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState('');
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const en = language === 'en';
  const {headers, rows} = countryTable(groups, language);
  const total = rows.reduce((sum, [,n]) => sum+n, 0);
  const mail = preview && total ? xriteEmail({groups,period,asOf,filtered,language}) : null;
  async function copyEmail() {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([mail.body], {type:'text/html'}),
        'text/plain': new Blob([mail.plain], {type:'text/plain'}),
      })]);
      setNotice(en?'Email copied. Paste it into your draft.':'E-mail copié. Colle-le dans ton brouillon.');
    } catch {
      setNotice(en?'Copy unavailable. Download the HTML instead.':'Copie indisponible. Télécharge le fichier HTML.');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([mail ? mail.html : countryCsv(groups,language)],
      {type:mail?'text/html;charset=utf-8':'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = ['X-Rite',en?'Systems':'Systemes',period.replace(/\s*–\s*/g,'-'),
      filtered && (en?'Filtered':'Selection'),language.toUpperCase()].filter(Boolean).join('-')+(mail?'.html':'.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return createPortal(<dialog ref={dialog} className="xr-summary" lang={language}
    aria-labelledby="xr-heading" onCancel={close}>
    <div className="xr-paper">
      <div className="xr-actions">
        <button type="button" onClick={close}>{en?'← Back to sales':'← Retour aux ventes'}</button>
        <button type="button" onClick={()=>{setLanguage(en?'fr':'en');setNotice('');}}>{en?'Français':'English'}</button>
        <button type="button" disabled={!total} onClick={download}>{mail?(en?'Download HTML':'Télécharger HTML'):(en?'Export CSV':'Exporter en CSV')}</button>
        <button type="button" disabled={!total} onClick={()=>{setPreview(!preview);setNotice('');}}>
          {mail?(en?'Table':'Tableau'):(en?'HTML email':'E-mail HTML')}
        </button>
        {mail && <button type="button" onClick={copyEmail}>{en?'Copy email':'Copier l’e-mail'}</button>}
      </div>
      {mail ? <div className="xr-mail">
        <h1 id="xr-heading">{en?'Subject':'Objet'} · {mail.subject}</h1>
        <div role="status">{notice}</div>
        <EmailPreview html={mail.html} />
      </div> : <>
      <header>
        <p>X-Rite · {period}{filtered && (en?' · Filtered':' · Sélection filtrée')}</p>
        <h1 id="xr-heading">{en?'Systems by country':'Systèmes par pays'}</h1>
      </header>
      {!total ? <p>{en?'No identified systems for this selection.':'Aucun système identifié pour cette sélection.'}</p> :
        <table>
          <thead><tr>{headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map(([country,n])=><tr key={country}><th scope="row">{country}</th><td>{n}</td></tr>)}</tbody>
          <tfoot><tr><th scope="row">Total</th><td>{total}</td></tr></tfoot>
        </table>}
      </>}
    </div>
  </dialog>,document.body);
}

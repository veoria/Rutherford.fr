import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryTable, countryCsv } from './xrite-countries.mjs';
import './xrite-countries.css';

export function XriteCountries({groups, period, filtered, close}) {
  const [language, setLanguage] = useState('fr');
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const en = language === 'en';
  const {headers, rows} = countryTable(groups, language);
  const total = rows.reduce((sum, [,n]) => sum+n, 0);
  function download() {
    const url = URL.createObjectURL(new Blob([countryCsv(groups,language)], {type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = ['X-Rite',en?'Systems':'Systemes',period.replace(/\s*–\s*/g,'-'),
      filtered && (en?'Filtered':'Selection'),language.toUpperCase()].filter(Boolean).join('-')+'.csv';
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
        <button type="button" onClick={()=>setLanguage(en?'fr':'en')}>{en?'Français':'English'}</button>
        <button type="button" disabled={!total} onClick={download}>{en?'Export CSV':'Exporter en CSV'}</button>
      </div>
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
    </div>
  </dialog>,document.body);
}

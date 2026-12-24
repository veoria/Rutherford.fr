import { useState } from 'react';
import { foldSales, overall, salesChannels } from './sales.mjs';

const key = 'rutherford.crm.sales.filters.v1';
function readFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    return saved.filter(({name, filters:f}) => typeof name === 'string' && name.trim() &&
      Object.keys(overall).every(k => Array.isArray(overall[k])
        ? Array.isArray(f[k]) && f[k].every(x => typeof x === 'string')
        : typeof f[k] === 'string') && salesChannels.some(([k]) => k === f.channel));
  } catch { return []; }
}

function Choices({title, values, active, change, search}) {
  const options = [...new Set([...values, ...active])].sort((a,b) => a.localeCompare(b,'fr'));
  const visible = options.filter(v => foldSales(v).includes(foldSales(search)));
  return <fieldset><legend>{title} · {active.length || 'Tous'}</legend>
    {visible.map(value => <label key={value}>
      <input type="checkbox" checked={active.includes(value)} onChange={e =>
        change(e.target.checked ? [...active, value] : active.filter(v => v !== value))} />
      {value}{!values.has(value) && ' (indisponible)'}
    </label>)}
    {!visible.length && <small>Aucun résultat</small>}
  </fieldset>;
}

export function SalesFilters({sales, filters, update, ready}) {
  const [panel, show] = useState('');
  const [search, find] = useState('');
  const [saved, setSaved] = useState(readFilters);
  const [name, rename] = useState('');
  const [message, notify] = useState('');
  const products = new Set(), kinds = new Set();
  for (const row of sales) if (!row.gap) {
    if (row.kind) kinds.add(row.kind);
    for (const names of row.dealProducts) for (const label of names) products.add(label);
  }
  const picked = [...filters.products,...filters.kinds];
  function toggle(which) {
    show(which === panel ? '' : which);
    find(''); notify('');
  }
  function save(list, feedback) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      setSaved(list); rename(''); notify(feedback);
    } catch { notify('Enregistrement impossible sur ce navigateur.'); }
  }
  return <div className="sa-presets">
    <div className="sa-tools">
      <button type="button" className="sa-toggle" aria-expanded={panel==='products'}
        onClick={() => toggle('products')}>{picked.length ? 'Produits et types · '+picked.length : 'Tous les produits'} ▾</button>
      {picked.map((label,i) => {
        const field = i < filters.products.length ? 'products' : 'kinds';
        return <button type="button" className="sa-chip" key={field+label} aria-label={'Retirer '+label}
          onClick={() => update({[field]:filters[field].filter(v=>v!==label)})}>{label} ×</button>;
      })}
      <button type="button" className="sa-toggle sa-save" aria-expanded={panel==='save'}
        onClick={() => toggle('save')}>Mes filtres{saved.length ? ' · '+saved.length : ''}</button>
    </div>
    {panel==='products' && <div className="sa-box">
      <div className="sa-tools">
        <input aria-label="Rechercher un produit ou un type" type="search" placeholder="Produit ou type de ligne…" value={search} onChange={e=>find(e.target.value)} />
        <button type="button" className="all" onClick={()=>update({products:[],kinds:[]})}>Tout désélectionner</button>
        <button type="button" className="sa-toggle" onClick={()=>toggle('')}>Terminé</button>
      </div>
      <div className="sa-choices">
        <Choices title="Produits des deals" values={products} active={filters.products} search={search} change={products=>update({products})} />
        <Choices title="Types de lignes facturées" values={kinds} active={filters.kinds} search={search} change={kinds=>update({kinds})} />
      </div>
      {!ready && <p role="status">Produits des deals indisponibles. Actualise les données depuis Pipedrive.</p>}
      <small>Coche plusieurs références pour inclure l’une ou l’autre. Un type de ligne limite ensuite la sélection.</small>
    </div>}
    {!!filters.products.length && <small>Ventes des deals associés aux produits cochés, prestations comprises selon les types choisis.
      Les lignes sans ID ou dont les deals ne correspondent pas tous sont exclues.</small>}
    {panel==='save' && <div className="sa-box">
      <form className="sa-tools" onSubmit={e=>{
        e.preventDefault();
        const label = name.trim();
        if (!label) return;
        if (saved.some(s=>foldSales(s.name)===foldSales(label))) return notify('Choisis un autre nom pour ce filtre.');
        save([...saved,{name:label,filters}], 'Filtre enregistré.');
      }}>
        <input aria-label="Nom du filtre" maxLength={60} value={name} onChange={e=>rename(e.target.value)} placeholder="Nom du filtre" />
        <button className="sa-toggle" type="submit" disabled={!name.trim()}>Enregistrer la sélection</button>
      </form>
      <small>Les critères actifs, y compris la recherche, sont enregistrés dans ce navigateur.</small>
      {message && <p role="status">{message}</p>}
      {saved.map((s,i)=><div className="sa-tools sa-saved" key={s.name}>
        <button type="button" className="all" onClick={()=>{update(s.filters,'country');toggle('');}}>{s.name}</button>
        <button type="button" aria-label={'Supprimer le filtre '+s.name} onClick={()=>{
          if (window.confirm('Supprimer le filtre « '+s.name+' » ?')) save(saved.filter((_,j)=>i!==j),'Filtre supprimé.');
        }}>Supprimer</button>
      </div>)}
    </div>}
  </div>;
}

import { useState, type CSSProperties } from 'react';
import { processInk, type Press } from '@/lib/reseller-activity';
import type { Locale } from '@/lib/site-locales';

const copy = {
  fr: [
    'Groupes',
    'Vernis',
    'Format indicatif',
    'Année',
    'N° de série',
    'Console',
    'Clés / groupe',
    'Plaque constructeur',
    'Plaque transcrite au dossier',
    'Fiche technique',
    'Photo',
    'Modèle',
    'Déclaré',
    'Sources contradictoires',
    'À confirmer',
    'Schéma de principe',
    'Réception',
    'Margeur',
  ],
  en: [
    'Print units',
    'Coater',
    'Est. format',
    'Year',
    'Serial no.',
    'Console',
    'Keys / unit',
    'Nameplate',
    'Plate transcription',
    'Record',
    'Photo',
    'Model',
    'Declared',
    'Conflicting sources',
    'Unconfirmed',
    'Schematic',
    'Delivery',
    'Feeder',
  ],
  it: [
    'Gruppi',
    'Vernice',
    'Formato indicativo',
    'Anno',
    'Matricola',
    'Console',
    'Zone / gruppo',
    'Targhetta',
    'Trascrizione targhetta',
    'Scheda',
    'Foto',
    'Modello',
    'Dichiarato',
    'Dati discordanti',
    'Da confermare',
    'Schema',
    'Uscita',
    'Mettifoglio',
  ],
  es: [
    'Cuerpos',
    'Barniz',
    'Formato orientativo',
    'Año',
    'N.º de serie',
    'Consola',
    'Zonas / cuerpo',
    'Placa',
    'Transcripción',
    'Ficha',
    'Foto',
    'Modelo',
    'Declarado',
    'Datos contradictorios',
    'Por confirmar',
    'Esquema',
    'Salida',
    'Entrada',
  ],
  pt: [
    'Unidades',
    'Verniz',
    'Formato estimado',
    'Ano',
    'N.º de série',
    'Consola',
    'Zonas / unidade',
    'Placa',
    'Transcrição',
    'Ficha',
    'Foto',
    'Modelo',
    'Declarado',
    'Dados contraditórios',
    'A confirmar',
    'Esquema',
    'Saída',
    'Entrada',
  ],
  de: [
    'Druckwerke',
    'Lack',
    'Format ca.',
    'Baujahr',
    'Seriennr.',
    'Leitstand',
    'Zonen / Werk',
    'Typenschild',
    'Abschrift',
    'Akte',
    'Foto',
    'Modell',
    'Angegeben',
    'Widerspruch',
    'Zu prüfen',
    'Schema',
    'Auslage',
    'Anleger',
  ],
};

// Family references, never exact sheet dimensions or installation footprints.
function formatSource(p: Press) {
  if (!p.format) return;
  if (p.model.startsWith('KBA'))
    return 'https://www.koenig-bauer.com/assets/site/koenig-bauer/products/rapida-106/rapida-106-brochure-en.pdf#page=10';
  if (p.model.startsWith('MAN')) return 'https://www.polimk.ru/characteristics/ofset/MAN_ROLAND/';
  if (p.model.includes('Spica'))
    return 'https://www.pressxchange.com/en/4-color-komori-spica-429p-year-2005/machine-id/256309/';
  if (p.model.includes('GL-540'))
    return 'https://www.komori.com/ja/jp/product/assets/pdf/gl40_40p_advance_ex_ja_16p_Jun2025_a3.pdf';
  if (p.model.includes('Lithrone') && p.format === 'B2')
    return 'https://jay.co.jp/ckfinder/userfiles/files/ENG_Jayenterprises_Komori_L-628P_Used%20Printing%20Press.pdf';
  if (p.model.startsWith('Heidelberg'))
    return 'https://www.heidelberg.com/global/media/en/global_media/investor_relations/ir_reports_and_presentations/2011_12/110616_apc_presentation.pdf#page=34';
}

function coatingStations(p: Press) {
  return {
    before: p.coater && p.model.includes('-LY-') ? 1 : 0,
    after: p.coater ? (p.model.includes('+LYYL') ? 2 : 1) : 0,
  };
}
export function PressSketch({
  press: p,
  mini = false,
  pass = 0,
}: {
  press: Press;
  mini?: boolean;
  pass?: number;
}) {
  if (!p.units) return null;
  const { before, after } = coatingStations(p);
  const n = p.units + before + after;
  const scale = p.format === 'B2' ? 0.83 : p.format === 'B0' ? 1.13 : 1;
  const end = 130 + n * 56;
  const width = end + 115;
  const viewWidth = Math.max(width, (mini ? 644 : 558) / scale);
  const viewHeight = 170 / scale;
  return (
    <svg
      className={mini ? 'rr-mini' : 'rr-sketch'}
      aria-hidden="true"
      viewBox={[(width - viewWidth) / 2, 155 - viewHeight, viewWidth, viewHeight].join(' ')}
      fill="#fafcfb"
      stroke="#181c27"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={'M9 141H' + (width - 6)} strokeWidth="2.5" />
      <path d={'M36 143H' + (width - 26)} strokeWidth="5" stroke="#172639" opacity=".14" />
      <path d={'M27 109H' + (width - 23) + 'v24H27z'} fill="#293448" />
      <path d={'M35 119H' + (end + 86)} stroke="#7b869a" strokeWidth="3" strokeDasharray="9 6" />
      <path d="M25 62h113v71H25z" fill="#b9c9d1" />
      <path d="M17 56h90l24 17v38H17z" />
      <path d="M17 63h93l13 9H17z" fill="var(--ecg-C)" />
      <path d="M37 81h55v50H37z" fill="#293448" />
      <path d="M42 96h45v32H42z" />
      <path d="M42 101h43m-43 5h43m-43 6h43m-43 6h43" stroke="#a3aeba" />
      <path d="M40 89h43" stroke="var(--ecg-M)" strokeWidth="3" />
      <path d="M24 111h11v28H24zm71 0h9v28h-9zM50 54V38h5v16" fill="#3a4251" />
      <rect x="30" y="21" width="47" height="27" rx="3" fill="#252c38" />
      <path d="M36 27h35v14H36z" fill="#bdf1fa" />
      <path d="M41 36h5m5 0h3m5 0h7" strokeWidth="4" stroke="#1296c8" />
      <g transform={'translate(' + end + ' 0)'}>
        <path d="M-5 72h29l8-10h63v71H-5z" fill="#c1ced4" />
        <path d="M8 75h91v15H8zM28 66h66v10H28z" />
        <path d="M34 59V42h49v17M28 52h63" fill="none" strokeWidth="3" />
        <path d="M16 93h68v39H16z" fill="#30394c" />
        <path d="M22 96h56v32H22z" />
        <path d="M23 102h54m-54 5h54m-54 5h54m-54 5h54m-54 5h54" stroke="#a3aeba" />
        <path d="M10 133v6h12v-6m56 0v6h12v-6M29 70h56" strokeWidth="3" />
      </g>
      {Array.from({ length: n }, (_, i) => {
        const num = n - i - before,
          coat = i < after || i >= n - before;
        const ink = coat ? null : processInk(num, p.units!);
        const fill = ink ? 'var(--ecg-' + ink + ')' : coat ? '#c2afee' : '#a9b5c3';
        return (
          <g key={i} transform={'translate(' + (130 + 56 * i) + ' 0)'}>
            <g className="rr-unit" style={{ animationDelay: (n - i - 1) * 35 + 'ms' }}>
              <path d="M-4 108V28L3 17h42l7 10v75l-7 8Z" fill="#8294a8" />
              <path d="M-3 27h44v83H-3z" fill={coat ? '#fff5b9' : '#fdfdfa'} />
              <path d="M-3 27 3 17h43l-5 10z" fill="#dbe4e6" />
              <path d="M-3 28h44v11H-3z" fill={fill} />
              {coat ? <path d="M0 37l7-7m4 7 7-7m4 7 7-7m4 7 7-7" /> : <path d="M6 22h28" strokeWidth="3" />}
              {!coat && ink && (
                <text
                  x="19"
                  y="37"
                  fontSize="10"
                  fontWeight="bold"
                  stroke="none"
                  textAnchor="middle"
                  fill={ink === 'Y' || ink === 'C' || ink === 'O' ? '#111' : 'white'}
                >
                  {ink}
                </text>
              )}
              <text
                x="19"
                y="62"
                fill="#121726"
                stroke="none"
                fontSize="22"
                fontWeight="bold"
                textAnchor="middle"
              >
                {coat ? 'L' : num}
              </text>
              <path d="M3 69h32v35H3z" fill="#343f52" />
              <circle cx="15" cy="79" r="8" fill="#f3f6fa" />
              <circle cx="23" cy="93" r="9" fill={fill} />
              <path d="M14 79h2m5 14h4" strokeWidth="3" />
              <path d="M5 111h37v6H5zm4 20v8h24v-8" fill="#697990" />
              {pass > 0 && (
                <rect
                  key={pass}
                  className="rr-impression"
                  x="-4"
                  y="14"
                  width="56"
                  height="96"
                  rx="4"
                  fill="none"
                  stroke={fill}
                  strokeWidth="5"
                  style={{ animationDelay: (n - i - 0.3) * 230 + 'ms' }}
                />
              )}
            </g>
          </g>
        );
      })}
      {pass > 0 && (
        <g
          key={'sheet' + pass}
          className="rr-sheet"
          style={
            {
              '--travel': end - 18 + 'px',
              animationDuration: ((end - 18) * 230) / 56 + 'ms',
            } as CSSProperties
          }
        >
          <path d="M48 107h39l5 4H53Z" fill="white" strokeWidth="1.5" />
          <path d="M45 109h-7l5-4m-5 4 5 4" strokeWidth="2" fill="none" />
        </g>
      )}
    </svg>
  );
}

export function PressDetail({ press: p, locale }: { press: Press; locale: Locale }) {
  const [
    groups,
    coating,
    format,
    year,
    serial,
    consoleLabel,
    keys,
    plate,
    transcription,
    crm,
    photo,
    model,
    declared,
    conflict,
    unknown,
    schematic,
    delivery,
    feeder,
  ] = copy[locale];
  const [pass, setPass] = useState(0);
  const { before, after } = coatingStations(p);
  const [convention, run] = {
    fr: ['Encrage indicatif', 'Passage de feuille'],
    en: ['Illustrative ink order', 'Sheet travel'],
    de: ['Farbfolge (Beispiel)', 'Bogenlauf'],
    es: ['Orden orientativo', 'Paso de hoja'],
    pt: ['Ordem indicativa', 'Passagem da folha'],
    it: ['Ordine indicativo', 'Passaggio foglio'],
  }[locale];
  const proof = p.identification && { plate, transcription, crm }[p.identification];
  const unitsSource = p.configuration && { crm, model, photo, declared, conflict }[p.configuration];
  const link = formatSource(p);
  const values = [
    [year, p.year, proof],
    [serial, p.serial, proof],
    [format, p.format, model],
    [groups, p.units, unitsSource],
    [keys, p.keys, crm],
    [consoleLabel, p.console, crm],
  ] as const;
  return (
    <div className="rr-machine">
      <div className="rr-machine-title">
        <strong>{p.model}</strong>
        <span>
          {p.units ? groups + ' · ' + p.units : ''}
          {p.coater ? ' + ' + (before + after > 1 ? '2 × ' : '') + coating : ''}
        </span>
      </div>
      {p.units ? (
        <figure>
          <PressSketch press={p} pass={pass} />
          <figcaption>
            <span>{delivery}</span>
            <span>← {schematic}</span>
            <span>{feeder}</span>
          </figcaption>
          <div className="rr-ink-key">
            <span>
              <a
                href="https://www.heidelberg.com/global/media/en/global_media/products___prinect/products___prinect_topics/pdf_1/color_quality.pdf#page=23"
                target="_blank"
                rel="noopener noreferrer"
              >
                {convention}
              </a>
              {Array.from({ length: p.units }, (_, i) => processInk(i + 1, p.units!)).map((ink, i) => (
                <span key={i}>
                  <i style={{ background: ink ? 'var(--ecg-' + ink + ')' : '#a9b5c3' }} />
                  {ink || '?'}
                </span>
              ))}
              {p.coater && <span>· L = {coating.toLowerCase()}</span>}
            </span>
            <button type="button" onClick={() => setPass((n) => n + 1)}>
              ← {run}
            </button>
          </div>
        </figure>
      ) : (
        <p>
          {groups} · {unitsSource || unknown}
        </p>
      )}
      <dl>
        {values.map(([k, v, src]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v || '—'}</dd>
            <em>
              {v ? (
                k === format && link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer">
                    {src} ↗
                  </a>
                ) : (
                  src
                )
              ) : k === groups && p.configuration === 'conflict' ? (
                conflict
              ) : (
                unknown
              )}
            </em>
          </div>
        ))}
      </dl>
    </div>
  );
}

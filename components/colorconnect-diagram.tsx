// How ColorConnect works. In the middle, a shop-floor display showing the live press floor. Prepress files come in,
// presets go out to an offset press with ColorLoop and a flexo press with DeltaOne, live data comes back,
// and the team and customers follow it. Presses are side-view line drawings, people and files are Phosphor
// icons. Data is drawn as moving dots: blue goes out, green comes back. Wide layout from 900 px, vertical below.

import { FlexoSchematic, OffsetSchematic } from './colorconnect-presses';
import { PH } from './colorconnect-phosphor';

const IMG = '/images/colorconnect';
const LOGO_RATIO = 1394 / 163;

function Icon({ name, cx, cy, r, size }: { name: string; cx: number; cy: number; r: number; size: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className="ccd-ico-bg" />
      <g transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 256})`} className="ccd-ico" dangerouslySetInnerHTML={{ __html: PH[name] }} />
    </g>
  );
}

function Caption({ cx, y, title, lines }: { cx: number; y: number; title: string; lines: string[] }) {
  return (
    <g>
      <text x={cx} y={y} textAnchor="middle" className="ccd-title">
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={l} x={cx} y={y + 24 + i * 21} textAnchor="middle" className="ccd-line">
          {l}
        </text>
      ))}
    </g>
  );
}

function Tag({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" className="ccd-tag">
      {text}
    </text>
  );
}

// The live press floor on a shop-floor display (FX, 30 Nov 2026: the TV view belongs on a display screen,
// not on a computer). A slim black bezel, a thin edge and a low shadow, no stand: it hangs on the wall.
function Display({ cx, top, w, logoY, lineY, lines, id }: { cx: number; top: number; w: number; logoY: number; lineY: number; lines: string[]; id: string }) {
  const bz = Math.round(w * 0.022);
  const sw = w - 2 * bz;
  const sh = (sw * 9) / 16;
  const h = sh + 2 * bz;
  const x = cx - w / 2;
  const logoW = Math.min(220, w * 0.56);
  return (
    <g>
      <defs>
        <filter id={`${id}-sh`} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#000" floodOpacity="0.22" />
        </filter>
        <clipPath id={`${id}-clip`}>
          <rect x={x + bz} y={top + bz} width={sw} height={sh} rx={2} />
        </clipPath>
      </defs>
      <rect x={x} y={top} width={w} height={h} rx={6} fill="#141416" stroke="#3a3a3d" strokeWidth={1} filter={`url(#${id}-sh)`} />
      <image href={`${IMG}/screen-floor.webp`} x={x + bz} y={top + bz} width={sw} height={sh} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}-clip)`} />
      <image href={`${IMG}/colorconnect.png`} x={cx - logoW / 2} y={logoY} width={logoW} height={logoW / LOGO_RATIO} />
      {lines.map((l, i) => (
        <text key={l} x={cx} y={lineY + i * 21} textAnchor="middle" className="ccd-hub-line">
          {l}
        </text>
      ))}
    </g>
  );
}

function Flow({ d, id, back, dur = 2.8 }: { d: string; id: string; back?: boolean; dur?: number }) {
  return (
    <g>
      <path id={id} d={d} className="ccd-line-path" />
      {[0, 1, 2].map((k) => (
        <circle key={k} r={4.5} className="ccd-dot">
          <animateMotion dur={`${dur}s`} begin={`-${(k * dur) / 3}s`} repeatCount="indefinite">
            <mpath href={`#${id}`} />
          </animateMotion>
        </circle>
      ))}
      {back &&
        [0, 1].map((k) => (
          <circle key={`b${k}`} r={4.5} className="ccd-dot ccd-dot-back">
            <animateMotion dur={`${dur}s`} begin={`-${(k * dur) / 2 + dur / 4}s`} repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
              <mpath href={`#${id}`} />
            </animateMotion>
          </circle>
        ))}
    </g>
  );
}

// A link that does not exist yet: dashed, grey, nothing travels on it.
function SoonLink({ d }: { d: string }) {
  return <path d={d} className="ccd-line-soon" />;
}

function Label({ x, y, text, back, anchor = 'middle' }: { x: number; y: number; text: string; back?: boolean; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} textAnchor={anchor} className={back ? 'ccd-flow-label ccd-flow-back' : 'ccd-flow-label'}>
      {text}
    </text>
  );
}

const T = {
  pre: { title: 'Prepress', lines: ['PDF and CIP3 files dropped in a', 'folder become jobs, with their inks.'] },
  off: { title: 'Offset presses', lines: ['ColorLoop at the console measures', 'the sheets and corrects the ink keys.'] },
  flx: { title: 'Flexo and label presses', lines: ['DeltaOne measures every ink', 'inline, without stopping the press.'] },
  ppl: { title: 'Your team and customers', lines: ['Every job live on any screen,', 'with PPWR evidence per job.'] },
};

// ERP, ink kitchen and stock above the display (FX, 30 Nov 2026). These links do not work yet (Hugues, 1 Dec 2026):
// the block is shown greyed out as "Coming soon", on a dashed link with nothing moving on it.
const ERP_H = 170;

const TITLE_WIDE =
  'How ColorConnect works: ColorConnect runs on your own server and shows the live press floor. Prepress files become jobs, presets go to offset presses with ColorLoop and to flexo presses with DeltaOne, live data comes back, and your team and customers follow every job.';
const TITLE_ERP = ' Coming soon: links to your ERP, ink kitchen and stock.';

const diagrams = {
  en: {
    ...T, wide: TITLE_WIDE,
    tall: 'How ColorConnect works, from prepress to the presses and back to your people.',
    future: TITLE_ERP, erp: 'ERP, ink kitchen and stock', soon: 'Coming soon',
    jobs: 'jobs', presets: 'presets', data: 'live data',
    server: ['Runs on your own server, in your print shop.'],
    serverTall: ['Runs on your own server,', 'in your print shop.'],
  },
  fr: {
    pre: { title: 'Prépresse', lines: ['Les PDF et CIP3 déposés créent', 'les dossiers avec leurs encres.'] },
    off: { title: 'Presses offset', lines: ['ColorLoop mesure les feuilles et', 'corrige les vis au pupitre.'] },
    flx: { title: 'Flexo et étiquettes', lines: ['DeltaOne mesure chaque encre', 'en ligne, sans arrêter la presse.'] },
    ppl: { title: 'Équipes et clients', lines: ['Suivi du tirage et justificatifs', 'PPWR par dossier.'] },
    wide: 'ColorConnect prépare les dossiers au prépresse et centralise les données des presses offset avec ColorLoop et flexo avec DeltaOne.',
    tall: 'Du prépresse aux équipes, ColorConnect rassemble les données des presses.',
    future: ' Les liens avec l’ERP, la cuisine des encres et les stocks sont prévus.', erp: 'ERP, encres et stocks', soon: 'À venir',
    jobs: 'dossiers', presets: 'réglages', data: 'en direct',
    server: ['Sur votre serveur, dans votre imprimerie.'], serverTall: ['Sur votre serveur,', 'dans votre imprimerie.'],
  },
  de: {
    pre: { title: 'Druckvorstufe', lines: ['PDF und CIP3 liefern die Aufträge', 'mit den zugehörigen Farben.'] },
    off: { title: 'Offsetdruck', lines: ['ColorLoop misst die Bogen und', 'korrigiert die Farbzonen.'] },
    flx: { title: 'Flexo- und Etikettendruck', lines: ['DeltaOne misst jede Druckfarbe', 'bei laufender Maschine.'] },
    ppl: { title: 'Team und Kunden', lines: ['Aufträge live verfolgen und', 'PPWR-Nachweise einsehen.'] },
    wide: 'ColorConnect bereitet die Aufträge in der Druckvorstufe vor und bündelt die Daten von ColorLoop im Offsetdruck und DeltaOne im Flexodruck.',
    tall: 'ColorConnect verbindet die Druckvorstufe, die Druckmaschinen und das Team.',
    future: ' Die Anbindung von ERP, Farbküche und Lager ist geplant.', erp: 'ERP, Farbküche und Lager', soon: 'Geplant',
    jobs: 'Aufträge', presets: 'Vorgaben', data: 'Live-Daten',
    server: ['Auf Ihrem Server in der Druckerei.'], serverTall: ['Auf Ihrem Server', 'in der Druckerei.'],
  },
  it: {
    pre: { title: 'Prestampa', lines: ['Dai file PDF e CIP3 alle commesse', 'con i relativi inchiostri.'] },
    off: { title: 'Macchine offset', lines: ['ColorLoop misura i fogli e regola', 'l’inchiostrazione al pulpito.'] },
    flx: { title: 'Flexo ed etichette', lines: ['DeltaOne misura ogni inchiostro', 'in linea, senza fermare la macchina.'] },
    ppl: { title: 'Team e clienti', lines: ['Produzione in tempo reale e', 'documenti PPWR per commessa.'] },
    wide: 'ColorConnect prepara le commesse in prestampa e riunisce i dati delle macchine offset con ColorLoop e flexo con DeltaOne.',
    tall: 'ColorConnect collega la prestampa, le macchine e il team.',
    future: ' Sono previsti i collegamenti con ERP, sala inchiostri e magazzino.', erp: 'ERP, inchiostri e scorte', soon: 'In arrivo',
    jobs: 'commesse', presets: 'preset', data: 'dati live',
    server: ['Sul tuo server, nella tua tipografia.'], serverTall: ['Sul tuo server,', 'nella tua tipografia.'],
  },
  es: {
    pre: { title: 'Preimpresión', lines: ['Los archivos PDF y CIP3 generan', 'los trabajos con sus tintas.'] },
    off: { title: 'Máquinas offset', lines: ['ColorLoop mide los pliegos y', 'corrige las llaves de tinta.'] },
    flx: { title: 'Flexografía y etiquetas', lines: ['DeltaOne mide cada tinta en línea', 'sin detener la máquina.'] },
    ppl: { title: 'Equipo y clientes', lines: ['Producción en directo y documentos', 'del PPWR por trabajo.'] },
    wide: 'ColorConnect prepara los trabajos en preimpresión y reúne los datos de las máquinas offset con ColorLoop y flexográficas con DeltaOne.',
    tall: 'ColorConnect conecta la preimpresión, las máquinas y tu equipo.',
    future: ' Está prevista la conexión con el ERP, la sala de tintas y el almacén.', erp: 'ERP, tintas y almacén', soon: 'Próximamente',
    jobs: 'trabajos', presets: 'ajustes', data: 'en directo',
    server: ['En tu servidor, en tu imprenta.'], serverTall: ['En tu servidor,', 'en tu imprenta.'],
  },
  pt: {
    pre: { title: 'Pré-impressão', lines: ['Os ficheiros PDF e CIP3 geram', 'os trabalhos com as suas tintas.'] },
    off: { title: 'Máquinas offset', lines: ['O ColorLoop mede as folhas e', 'corrige as zonas de tinta.'] },
    flx: { title: 'Flexografia e rótulos', lines: ['O DeltaOne mede cada tinta em', 'linha sem parar a máquina.'] },
    ppl: { title: 'Equipa e clientes', lines: ['Produção em direto e documentos', 'do PPWR por trabalho.'] },
    wide: 'O ColorConnect prepara os trabalhos na pré-impressão e reúne os dados das máquinas offset com ColorLoop e flexográficas com DeltaOne.',
    tall: 'O ColorConnect liga a pré-impressão, as máquinas e as equipas.',
    future: ' Está prevista a ligação ao ERP, à sala de tintas e ao armazém.', erp: 'ERP, tintas e armazém', soon: 'Brevemente',
    jobs: 'trabalhos', presets: 'ajustes', data: 'em direto',
    server: ['No seu servidor, na sua gráfica.'], serverTall: ['No seu servidor,', 'na sua gráfica.'],
  },
  zh: {
    pre: { title: '印前', lines: ['将 PDF 和 CIP3 文件放入文件夹，', '系统自动生成工单和油墨清单。'] },
    off: { title: '胶印机', lines: ['ColorLoop 在控制台测量印张，', '根据结果调整墨键开度。'] },
    flx: { title: '柔印机和标签印刷机', lines: ['DeltaOne 在线测量每种油墨，', '无需停机。'] },
    ppl: { title: '团队和客户', lines: ['在任意屏幕上实时跟踪各个工单，', '查看相应的 PPWR 证明材料。'] },
    wide: 'ColorConnect 运行在印厂自己的服务器上，实时显示车间状态。系统将印前文件转换为工单，向配备 ColorLoop 的胶印机和配备 DeltaOne 的柔印机发送预设值。团队和客户可根据实时回传的数据跟踪每个工单。',
    tall: 'ColorConnect 将印前工单发送到印刷机，再将生产数据回传给团队。',
    future: '未来还可连接 ERP、配墨间和库存管理系统。', erp: 'ERP、配墨间和库存', soon: '即将推出',
    jobs: '工单', presets: '预设值', data: '实时数据',
    server: ['运行在印厂自己的服务器上。'], serverTall: ['运行在印厂自己的服务器上。'],
  },
  th: {
    pre: { title: 'งานก่อนพิมพ์', lines: ['วางไฟล์ PDF และ CIP3 ในโฟลเดอร์', 'ระบบสร้างใบงานพร้อมรายการหมึก'] },
    off: { title: 'เครื่องพิมพ์ออฟเซต', lines: ['ColorLoop วัดแผ่นพิมพ์', 'และปรับคีย์หมึกที่แผงควบคุม'] },
    flx: { title: 'เครื่องเฟล็กโซและเครื่องพิมพ์ฉลาก', lines: ['DeltaOne วัดหมึกทุกสีระหว่างพิมพ์', 'โดยไม่ต้องหยุดเครื่อง'] },
    ppl: { title: 'ทีมงานและลูกค้า', lines: ['ติดตามทุกงานได้ทันทีจากทุกหน้าจอ', 'พร้อมหลักฐาน PPWR ของแต่ละงาน'] },
    wide: 'ColorConnect ทำงานบนเซิร์ฟเวอร์ของโรงพิมพ์และแสดงสถานะการผลิตแบบเรียลไทม์ ระบบสร้างใบงานจากไฟล์ก่อนพิมพ์ ส่งค่าตั้งต้นไปยังเครื่องออฟเซตที่ใช้ ColorLoop และเครื่องเฟล็กโซที่ใช้ DeltaOne แล้วส่งข้อมูลการผลิตกลับมาให้ทีมงานและลูกค้าติดตามทุกงาน',
    tall: 'ColorConnect ส่งงานจากฝ่ายเตรียมพิมพ์ไปยังเครื่องพิมพ์และส่งข้อมูลการผลิตกลับถึงทีมงาน',
    future: ' เร็ว ๆ นี้จะเชื่อมต่อกับระบบ ERP ห้องผสมหมึก และคลังสินค้าได้', erp: 'ERP ห้องผสมหมึก และคลังสินค้า', soon: 'เร็ว ๆ นี้',
    jobs: 'ใบงาน', presets: 'ค่าตั้งต้น', data: 'ข้อมูลสด',
    server: ['ทำงานบนเซิร์ฟเวอร์ของคุณในโรงพิมพ์'], serverTall: ['ทำงานบนเซิร์ฟเวอร์ของคุณ', 'ภายในโรงพิมพ์'],
  },
};

function SoonCaption({ cx, y, copy }: { cx: number; y: number; copy: typeof diagrams.en }) {
  return (
    <g>
      <text x={cx} y={y} textAnchor="middle" className="ccd-title ccd-soon-title">
        {copy.erp}
      </text>
      <text x={cx} y={y + 23} textAnchor="middle" className="ccd-soon-tag">
        {copy.soon}
      </text>
    </g>
  );
}

function ErpGroup({ cx, cy, r, size, gap }: { cx: number; cy: number; r: number; size: number; gap: number }) {
  return (
    <g className="ccd-soon">
      <Icon name="database" cx={cx - gap} cy={cy} r={r} size={size} />
      <Icon name="drop" cx={cx} cy={cy} r={r} size={size} />
      <Icon name="package" cx={cx + gap} cy={cy} r={r} size={size} />
    </g>
  );
}

export function ColorConnectDiagram({ erp = true, locale = 'en' }: { erp?: boolean; locale?: keyof typeof diagrams }) {
  const copy = diagrams[locale];
  const dy = erp ? ERP_H : 0;
  return (
    <div className="ccd">
      {/* wide layout */}
      <svg className="ccd-wide" viewBox={`0 0 1280 ${620 + dy}`} role="img" aria-labelledby="ccd-title-wide">
        <title id="ccd-title-wide">{copy.wide + (erp ? copy.future : '')}</title>
        {erp && (
          <g>
            <ErpGroup cx={630} cy={58} r={36} size={40} gap={88} />
            <SoonCaption copy={copy} cx={630} y={130} />
            <SoonLink d={`M630 170 V${170 + dy}`} />
          </g>
        )}
        <g transform={`translate(0 ${dy})`}>
        <Flow id="ccd-w-pre" d="M210 148 C330 148 330 250 452 250" />
        <Flow id="ccd-w-off" d="M808 250 C870 250 866 140 924 140" back />
        <Flow id="ccd-w-flx" d="M808 330 C870 330 866 468 924 468" back />
        <Flow id="ccd-w-ppl" d="M452 340 C350 340 340 470 248 470" dur={2.4} />
        <Label x={300} y={168} text={copy.jobs} />
        <Label x={852} y={290} text={copy.presets} />
        <Label x={852} y={308} text={copy.data} back />

        <Icon name="filePdf" cx={150} cy={148} r={58} size={64} />
        <Caption cx={150} y={246} {...copy.pre} />

        <Display id="ccd-w-tv" cx={630} top={170} w={356} logoY={430} lineY={496} lines={copy.server} />

        <OffsetSchematic x={930} y={80} w={330} id="ccd-w-sheet" />
        <Tag x={947} y={214} text="ColorLoop" />
        <Caption cx={1095} y={246} {...copy.off} />

        <FlexoSchematic x={930} y={420} w={330} id="ccd-w-web" />
        <Tag x={1223} y={530} text="DeltaOne" />
        <Caption cx={1095} y={562} {...copy.flx} />

        <Icon name="usersThree" cx={104} cy={470} r={44} size={50} />
        <Icon name="handshake" cx={196} cy={470} r={44} size={50} />
        <Caption cx={150} y={562} {...copy.ppl} />
        </g>
      </svg>

      {/* vertical layout for phones */}
      <svg className="ccd-tall" viewBox={`0 0 360 ${1290 + dy}`} role="img" aria-labelledby="ccd-title-tall">
        <title id="ccd-title-tall">{copy.tall + (erp ? copy.future : '')}</title>
        {erp && (
          <g>
            <ErpGroup cx={180} cy={50} r={34} size={38} gap={80} />
            <SoonCaption copy={copy} cx={180} y={118} />
            <SoonLink d={`M282 72 C344 120 344 ${380} 300 ${262 + dy}`} />
          </g>
        )}
        <g transform={`translate(0 ${dy})`}>
        <Flow id="ccd-t-pre" d="M180 200 V262" dur={1.6} />
        <Flow id="ccd-t-press" d="M180 576 V624" back dur={1.8} />
        <Flow id="ccd-t-ppl" d="M180 1074 V1104" dur={1.6} />
        <Label x={196} y={236} text={copy.jobs} anchor="start" />
        <Label x={196} y={596} text={copy.presets} anchor="start" />
        <Label x={196} y={614} text={copy.data} back anchor="start" />

        <Icon name="filePdf" cx={180} cy={58} r={46} size={52} />
        <Caption cx={180} y={136} {...copy.pre} />

        <Display id="ccd-t-tv" cx={180} top={262} w={330} logoY={482} lineY={530} lines={copy.serverTall} />

        <OffsetSchematic x={15} y={640} w={330} id="ccd-t-sheet" />
        <Tag x={32} y={774} text="ColorLoop" />
        <Caption cx={180} y={804} {...copy.off} />

        <FlexoSchematic x={15} y={880} w={330} id="ccd-t-web" />
        <Tag x={308} y={990} text="DeltaOne" />
        <Caption cx={180} y={1016} {...copy.flx} />

        <Icon name="usersThree" cx={138} cy={1146} r={38} size={44} />
        <Icon name="handshake" cx={222} cy={1146} r={38} size={44} />
        <Caption cx={180} y={1218} {...copy.ppl} />
        </g>
      </svg>
    </div>
  );
}

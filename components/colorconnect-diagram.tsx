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

function SoonCaption({ cx, y }: { cx: number; y: number }) {
  return (
    <g>
      <text x={cx} y={y} textAnchor="middle" className="ccd-title ccd-soon-title">
        ERP, ink kitchen and stock
      </text>
      <text x={cx} y={y + 23} textAnchor="middle" className="ccd-soon-tag">
        Coming soon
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

export function ColorConnectDiagram({ erp = true }: { erp?: boolean }) {
  const dy = erp ? ERP_H : 0;
  return (
    <div className="ccd">
      {/* wide layout */}
      <svg className="ccd-wide" viewBox={`0 0 1280 ${620 + dy}`} role="img" aria-labelledby="ccd-title-wide">
        <title id="ccd-title-wide">{TITLE_WIDE + (erp ? TITLE_ERP : '')}</title>
        {erp && (
          <g>
            <ErpGroup cx={630} cy={58} r={36} size={40} gap={88} />
            <SoonCaption cx={630} y={130} />
            <SoonLink d={`M630 170 V${170 + dy}`} />
          </g>
        )}
        <g transform={`translate(0 ${dy})`}>
        <Flow id="ccd-w-pre" d="M210 148 C330 148 330 250 452 250" />
        <Flow id="ccd-w-off" d="M808 250 C870 250 866 140 924 140" back />
        <Flow id="ccd-w-flx" d="M808 330 C870 330 866 468 924 468" back />
        <Flow id="ccd-w-ppl" d="M452 340 C350 340 340 470 248 470" dur={2.4} />
        <Label x={300} y={168} text="jobs" />
        <Label x={852} y={290} text="presets" />
        <Label x={852} y={308} text="live data" back />

        <Icon name="filePdf" cx={150} cy={148} r={58} size={64} />
        <Caption cx={150} y={246} {...T.pre} />

        <Display id="ccd-w-tv" cx={630} top={170} w={356} logoY={430} lineY={496} lines={['Runs on your own server, in your print shop.']} />

        <OffsetSchematic x={930} y={80} w={330} id="ccd-w-sheet" />
        <Tag x={947} y={214} text="ColorLoop" />
        <Caption cx={1095} y={246} {...T.off} />

        <FlexoSchematic x={930} y={420} w={330} id="ccd-w-web" />
        <Tag x={1223} y={530} text="DeltaOne" />
        <Caption cx={1095} y={562} {...T.flx} />

        <Icon name="usersThree" cx={104} cy={470} r={44} size={50} />
        <Icon name="handshake" cx={196} cy={470} r={44} size={50} />
        <Caption cx={150} y={562} {...T.ppl} />
        </g>
      </svg>

      {/* vertical layout for phones */}
      <svg className="ccd-tall" viewBox={`0 0 360 ${1290 + dy}`} role="img" aria-labelledby="ccd-title-tall">
        <title id="ccd-title-tall">{`How ColorConnect works, from prepress to the presses and back to your people.${erp ? ' Coming soon: links to your ERP, ink kitchen and stock.' : ''}`}</title>
        {erp && (
          <g>
            <ErpGroup cx={180} cy={50} r={34} size={38} gap={80} />
            <SoonCaption cx={180} y={118} />
            <SoonLink d={`M282 72 C344 120 344 ${380} 300 ${262 + dy}`} />
          </g>
        )}
        <g transform={`translate(0 ${dy})`}>
        <Flow id="ccd-t-pre" d="M180 200 V262" dur={1.6} />
        <Flow id="ccd-t-press" d="M180 576 V624" back dur={1.8} />
        <Flow id="ccd-t-ppl" d="M180 1074 V1104" dur={1.6} />
        <Label x={196} y={236} text="jobs" anchor="start" />
        <Label x={196} y={596} text="presets" anchor="start" />
        <Label x={196} y={614} text="live data" back anchor="start" />

        <Icon name="filePdf" cx={180} cy={58} r={46} size={52} />
        <Caption cx={180} y={136} {...T.pre} />

        <Display id="ccd-t-tv" cx={180} top={262} w={330} logoY={482} lineY={530} lines={['Runs on your own server,', 'in your print shop.']} />

        <OffsetSchematic x={15} y={640} w={330} id="ccd-t-sheet" />
        <Tag x={32} y={774} text="ColorLoop" />
        <Caption cx={180} y={804} {...T.off} />

        <FlexoSchematic x={15} y={880} w={330} id="ccd-t-web" />
        <Tag x={308} y={990} text="DeltaOne" />
        <Caption cx={180} y={1016} {...T.flx} />

        <Icon name="usersThree" cx={138} cy={1146} r={38} size={44} />
        <Icon name="handshake" cx={222} cy={1146} r={38} size={44} />
        <Caption cx={180} y={1218} {...T.ppl} />
        </g>
      </svg>
    </div>
  );
}

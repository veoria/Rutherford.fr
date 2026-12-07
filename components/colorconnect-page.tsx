'use client';

import '@/app/offset360/offset360.css';
import './colorconnect-page.css';
import { ColorConnectDiagram } from './colorconnect-diagram';
import { AppDemo } from './colorconnect-appdemo';
import { MS } from './colorconnect-symbols';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';

// The two FX films. Put each video id from the Rutherford YouTube channel here: the page then plays it
// through YouTube (privacy-enhanced embed, chapters included). While an id is empty, that film plays
// from the temporary bucket below.
const YOUTUBE = { pitch: '6LQwqu1GOiQ', tour: 'KuRcEh84RUg' };
const MEDIA = 'https://pub-715a909e95e0404594d92f720b5cc4dc.r2.dev/preview/colorconnect';
const YT_ORIGIN = 'https://www.youtube-nocookie.com';
type Seek = { t: number; n: number };
const IMG = '/images/colorconnect';
const DEMO_URL = 'https://form.typeform.com/to/LZtPUH';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CHAPTERS = [
  { t: 2, label: 'Every press on one screen' },
  { t: 58, label: 'Live status, speed and consumption' },
  { t: 149, label: 'The overview' },
  { t: 172, label: 'Projects and job scores' },
  { t: 296, label: 'Flexo, measured inline' },
  { t: 344, label: 'Control bars, built for each press' },
  { t: 440, label: 'Inks, substrates and PPWR' },
  { t: 476, label: 'Several plants, one system' },
];

const ESSENTIALS = [
  { icon: 'factory', title: 'In your print shop', body: 'A Windows workstation or server. Production files and customer data stay with you.' },
  { icon: 'devices', title: 'In any browser', body: 'Office, pressroom, tablet or phone. Accounts, roles and two-factor authentication.' },
  { icon: 'translate', title: 'In 8 languages', body: 'English, French, German, Spanish, Portuguese, Italian, Chinese and Thai.' },
];

// The group's products, run from ColorConnect (Hugues, 1 Dec 2026). ColorLoop and DeltaOne already report to
// ColorConnect (they are in the diagram). PPWR Connect is the group's packaging compliance platform; nothing links
// it to ColorConnect yet, so its card says "Coming soon" and points to its own site.
const GROUP = [
  {
    name: 'ColorLoop',
    logo: { src: '/images/colorloop-logo-black.png', w: 1207, h: 268 },
    by: 'Rutherford.fr',
    body: 'Closed-loop color control for offset presses. It presets the ink keys and corrects them at the console.',
    link: { href: '/colorloop', label: 'Discover ColorLoop' },
  },
  {
    name: 'DeltaOne',
    by: 'Veoria',
    body: 'Inline color control for label and flexo presses. It measures every ink without stopping the press.',
    link: { href: 'https://veoria.com/product', label: 'Discover DeltaOne' },
  },
  {
    name: 'PPWR Connect',
    logo: { src: '/images/colorconnect/ppwr-connect-logo.png', w: 640, h: 239 },
    by: 'Veoria',
    body: 'Packaging compliance with the EU PPWR. One record per packaging item, through to EPR.',
    soon: 'Coming soon to ColorConnect',
    link: { href: 'https://ppwrconnect.com', label: 'Visit PPWR Connect' },
  },
];

const FAQ = [
  {
    q: 'Does ColorConnect measure or correct color?',
    a: 'No. ColorLoop presets and corrects the ink on sheetfed offset presses, and DeltaOne measures inline on flexo and label presses. ColorConnect prepares the jobs and brings their data back to your team.',
  },
  {
    q: 'Which presses can it connect?',
    a: 'Offset presses equipped with ColorLoop report color and production live. Flexo connections are confirmed for your presses during the project.',
  },
  {
    q: 'Does ColorConnect certify my packaging?',
    a: 'No. It helps you prepare the evidence your customers and the regulation ask for, from the data your production already creates. Compliance modules depend on your license.',
  },
  {
    q: 'What do we need to install it?',
    a: 'A Windows workstation or server in the print shop, prepress files dropped in a folder as today, and a web browser on the workstations that need it.',
  },
];

function fmt(t: number) {
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function SecureLock() {
  // The brushed-steel safe (FX, 30 Nov 2026: a safe rather than a padlock). Its wheel turns while the safe
  // travels up the lower part of the screen, it locks with a short snap and a light sweep before it reaches
  // the middle, and the call to action appears under it right away (Hugues, 1 Dec 2026).
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.setProperty('--open', '0');
      el.classList.add('is-locked');
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = (el.firstElementChild as HTMLElement).getBoundingClientRect();
      const vh = window.innerHeight;
      const center = r.top + r.height / 2;
      const p = Math.min(1, Math.max(0, (vh * 0.95 - center) / (vh * 0.33)));
      el.style.setProperty('--open', String(Math.pow(1 - p, 3)));
      el.classList.toggle('is-locked', p >= 1);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="cc-lockwrap" ref={ref}>
      <div className="cc-lock" aria-hidden="true">
        <img className="cc-lock-body" src="/images/colorconnect/safe-body-cc.webp" alt="" width={1000} height={1000} loading="lazy" />
        <img className="cc-safe-wheel" src="/images/colorconnect/safe-wheel-cc.webp" alt="" width={1000} height={1000} loading="lazy" />
        <span className="cc-lock-sheen" />
      </div>
      <a className="o360-btn o360-btn-primary cc-lock-cta" href={DEMO_URL} target="_blank" rel="noreferrer">Book a demo</a>
    </div>
  );
}

function PlayMark({ label, onPlay }: { label: string; onPlay: () => void }) {
  return (
    <button type="button" className="cc-play" aria-label={`Play: ${label}`} onClick={onPlay}>
      <span className="cc-play-dot">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.4-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z" />
        </svg>
      </span>
    </button>
  );
}

function Film({
  src,
  youtubeId,
  poster,
  label,
  videoRef,
  rootRef,
  seek,
}: {
  src: string;
  youtubeId?: string;
  poster: string;
  label: string;
  videoRef?: RefObject<HTMLVideoElement>;
  rootRef?: RefObject<HTMLDivElement>;
  seek?: Seek | null;
}) {
  // The browser's own play button lands in the middle of the frame, on FX's face. Until the film starts,
  // the whole thumbnail plays it, with a round play mark bottom left under its title; the native controls are off.
  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? ownRef;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [started, setStarted] = useState(false);
  // YouTube: the player loads only once the visitor plays, at the requested second.
  const [ytStart, setYtStart] = useState<number | null>(null);
  const [frameLoaded, setFrameLoaded] = useState(false);

  // Both films carry their subtitles in the picture. For most visitors YouTube adds its own captions on top
  // (the English track, or captions generated from the French audio), so the page turns them off as the film
  // starts, as a visitor would in the player menu. It stays off after a chapter jump, and the CC button of
  // the player still turns them back on.
  useEffect(() => {
    const frame = frameRef.current;
    if (!youtubeId || !frameLoaded || !frame) return;
    const post = (msg: object) =>
      frame.contentWindow?.postMessage(JSON.stringify({ ...msg, id: 1, channel: 'widget' }), YT_ORIGIN);
    const captionsOff = () => post({ event: 'command', func: 'setOption', args: ['captions', 'track', {}] });
    let filmStarted = false;
    // The player only reports its state once the page says it is listening: say it until it answers.
    const hello = window.setInterval(() => post({ event: 'listening' }), 250);
    const giveUp = window.setTimeout(() => window.clearInterval(hello), 15000);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YT_ORIGIN || e.source !== frame.contentWindow || typeof e.data !== 'string') return;
      window.clearInterval(hello);
      if (filmStarted) return;
      let data: { event?: string; info?: { namespaces?: string[]; playerState?: number } | null };
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      // Once when the player loads its captions, and once more when the film starts (1 = playing): the
      // player only keeps the choice made after it starts. After that, the visitor decides.
      if (data.event === 'apiInfoDelivery' && data.info?.namespaces?.includes('captions')) captionsOff();
      if (data.event === 'infoDelivery' && data.info?.playerState === 1) {
        filmStarted = true;
        captionsOff();
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(hello);
      window.clearTimeout(giveUp);
    };
  }, [youtubeId, frameLoaded]);

  // A chapter click: start the YouTube player there, or move the running one without reloading it.
  useEffect(() => {
    if (!youtubeId || !seek) return;
    const win = frameRef.current?.contentWindow;
    if (ytStart === null || !win) {
      setYtStart(seek.t);
      return;
    }
    const send = (func: string, args: unknown[]) =>
      win.postMessage(JSON.stringify({ event: 'command', func, args }), YT_ORIGIN);
    send('seekTo', [seek.t, true]);
    send('playVideo', []);
    // Only a new chapter click (seek.n) should act here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seek?.n]);

  if (youtubeId) {
    return (
      <div ref={rootRef} className={`o360-video-wrap cc-video${ytStart !== null ? ' is-started' : ''}`}>
        {ytStart !== null ? (
          <iframe
            ref={frameRef}
            src={`${YT_ORIGIN}/embed/${youtubeId}?autoplay=1&rel=0&playsinline=1&enablejsapi=1${ytStart > 0 ? `&start=${Math.floor(ytStart)}` : ''}`}
            title={label}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            onLoad={() => setFrameLoaded(true)}
          />
        ) : (
          <>
            <img className="cc-video-poster" src={poster} alt="" />
            <PlayMark label={label} onPlay={() => setYtStart(0)} />
          </>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className={`o360-video-wrap cc-video${started ? ' is-started' : ''}`}>
      <video
        ref={ref}
        controls={started}
        playsInline
        preload="metadata"
        poster={poster}
        aria-label={label}
        onPlay={() => setStarted(true)}
      >
        <source src={src} type="video/mp4" />
      </video>
      {!started && <PlayMark label={label} onPlay={() => ref.current?.play().catch(() => {})} />}
    </div>
  );
}

const PORTAL = [
  {
    title: 'From prepress',
    text: 'Files dropped in a folder become jobs, with their inks and coverage.',
    ui: { src: 'portal-ui-jobs.webp', w: 1070, h: 474, kind: 'screen', alt: 'Production jobs created from prepress files, with artwork, plates and ink per 1,000 sheets' },
    photo: 'portal-photo-prepress.webp',
    render: 'render-prepress-v2.webp',
  },
  {
    title: 'To every press',
    text: 'Offset with ColorLoop, flexo with DeltaOne. Presets go out, live data comes back.',
    ui: { src: 'portal-ui-keys.webp', w: 1200, h: 460, kind: 'screen', alt: 'Ink key corrections measured sheet after sheet on an offset press' },
    photo: 'portal-photo-press.webp',
    render: 'render-presses-v2.webp',
  },
  {
    title: 'Back to your people',
    text: 'Your team on any screen, your customers through a secure link, PPWR evidence per job.',
    ui: { src: 'portal-ui-phone.webp', w: 560, h: 1145, kind: 'phone', alt: 'ColorConnect on an iPhone' },
    photo: 'portal-photo-people.webp',
    render: 'render-team-v2.webp',
  },
];

type PortalVariant = 'diagram' | 'ui' | 'photos' | 'renders';

export function ColorConnectPage() {
  const tutoRef = useRef<HTMLVideoElement>(null);
  const tourRef = useRef<HTMLDivElement>(null);
  const [tourSeek, setTourSeek] = useState<Seek | null>(null);
  const [portal, setPortal] = useState<PortalVariant>('diagram');
  const [erp, setErp] = useState(true);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get('portal');
    if (v === 'ui' || v === 'photos' || v === 'renders') setPortal(v);
    if (q.get('diagram') === 'classic') setErp(false);
  }, []);


  const seek = (t: number) => {
    if (YOUTUBE.tour) {
      setTourSeek((s) => ({ t, n: (s?.n ?? 0) + 1 }));
    } else {
      const v = tutoRef.current;
      if (!v) return;
      v.currentTime = t;
      v.play().catch(() => {});
    }
    tourRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  };

  return (
    <main className="page-shell o360 cc">
      <SiteNav current="colorconnect" />

      {/* Hero */}
      <section className="o360-section cc-hero">
        <div className="o360-narrow">
          <span className="o360-hero-logo cc-hero-logo">
            <img src={`${IMG}/colorconnect.png`} alt="ColorConnect" width={1394} height={163} />
          </span>
          <h1 className="o360-h1 cc-h1">Your whole print shop on one screen.</h1>
          <p className="o360-lede cc-lede">
            The print shop portal for offset and flexo pressrooms. It prepares each job and follows production live, in any browser.
          </p>
          <div className="o360-cta-row">
            <a className="o360-btn o360-btn-primary" href={DEMO_URL} target="_blank" rel="noreferrer">Book a demo</a>
            <a className="o360-btn o360-btn-ghost" href="#film">Watch the pitch</a>
          </div>
        </div>
        <div className="cc-devices" aria-label="ColorConnect running on an iMac, with its keyboard and mouse">
          <div className="cc-imac">
            <div className="cc-imac-screen">
              <video
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                poster={`${IMG}/demo-loop-poster-v2.webp`}
                aria-label="ColorConnect in use: a job from prepress, the ink keys corrected live, the ink and substrate library"
              >
                <source src={`${IMG}/demo-loop-v3.mp4`} type="video/mp4" />
              </video>
            </div>
            <img className="cc-imac-bezel" src={`${IMG}/device-imac-desk-set.webp`} alt="" width={1800} height={1740} />
          </div>
        </div>
      </section>

      {/* Pitch film */}
      <section id="film" className="o360-section o360-quiet">
        <div className="o360-narrow" style={{ marginBottom: 32 }}>
          <h2 className="o360-h2">Your print shop, in your hands.</h2>
          <p className="o360-lede">
            An alert on a press during a coffee break: makeready, or a real problem? FX answers from his tablet.
          </p>
        </div>
        <div className="o360-container">
          <Film
            youtubeId={YOUTUBE.pitch}
            src={`${MEDIA}/colorconnect-pitch-fx-en-3.mp4`}
            poster={`${IMG}/poster-pitch-v4.webp`}
            label="François-Xavier David presents ColorConnect, one minute"
          />
        </div>
      </section>

      {/* One portal, three steps. Proposals: diagram (default), ?portal=ui, ?portal=photos, ?portal=renders.
          The ERP, ink kitchen and stock sit above the display as "Coming soon" (FX, 30 Nov; not live yet, Hugues 1 Dec 2026); ?diagram=classic hides them. */}
      <section id="portal" className="o360-section cc-portal">
        <div className="o360-narrow">
          <h2 className="o360-h2">One portal between prepress, presses and people.</h2>
        </div>
        {portal === 'diagram' && <ColorConnectDiagram erp={erp} />}
        {portal !== 'diagram' && (
        <ol className={`cc-steps3 cc-steps3-${portal}`}>
          {PORTAL.map((step) => (
            <li key={step.title}>
              {portal === 'ui' && (
                <div className={`cc-tile cc-tile-${step.ui.kind}`}>
                  <img src={`${IMG}/${step.ui.src}`} alt={step.ui.alt} width={step.ui.w} height={step.ui.h} loading="lazy" />
                </div>
              )}
              {portal === 'photos' && (
                <div className="cc-photo">
                  <img src={`${IMG}/${step.photo}`} alt="" width={800} height={1000} loading="lazy" />
                </div>
              )}
              {portal === 'renders' && <img src={`${IMG}/${step.render}`} alt="" width={900} height={900} loading="lazy" />}
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        )}
      </section>

      {/* Security: the safe locks on scroll */}
      <section id="security" className="o360-section cc-secure">
        <div className="cc-secure-grid">
          <SecureLock />
          <div>
            <h2 className="o360-h2">All your data, secured.</h2>
            <p className="o360-lede">
              ColorConnect runs on your own server. Production files and customer data stay in your print shop.
            </p>
            <p className="cc-secure-note"><strong>Built for the EU Cyber Resilience Act (CRA).</strong></p>
          </div>
        </div>
      </section>

      {/* Click-through demo inside the iMac */}
      <section id="demo" className="o360-section o360-quiet cc-tour-section">
        <div className="o360-narrow" style={{ marginBottom: 32 }}>
          <h2 className="o360-h2">Click around ColorConnect.</h2>
          <p className="o360-lede">Real screens, demo data. Click a press, a job or the menu.</p>
        </div>
        <div className="o360-container">
          <AppDemo />
        </div>
      </section>

      {/* Full tour */}
      <section id="tour" className="o360-section">
        <div className="o360-narrow" style={{ marginBottom: 32 }}>
          <h2 className="o360-h2">The full tour, by FX.</h2>
          <p className="o360-lede">Eight minutes in front of the press floor screen. Pick a chapter.</p>
        </div>
        <div className="o360-container cc-tour">
          <Film
            youtubeId={YOUTUBE.tour}
            videoRef={tutoRef}
            rootRef={tourRef}
            seek={tourSeek}
            src={`${MEDIA}/colorconnect-tutorial-fx.mp4`}
            poster={`${IMG}/poster-tour-v2.webp`}
            label="ColorConnect tour by François-Xavier David, 8 minutes 35"
          />
          <nav className="cc-chapters" aria-label="Chapters">
            <ol>
              {CHAPTERS.map((c) => (
                <li key={c.t}>
                  <button type="button" onClick={() => seek(c.t)}>
                    <span className="cc-time">{fmt(c.t)}</span>
                    <span>{c.label}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </section>

      {/* Essentials */}
      <section id="essentials" className="o360-section o360-quiet">
        <div className="o360-container">
          <ul className="cc-essentials">
            {ESSENTIALS.map((e) => (
              <li key={e.title}>
                <svg className="cc-ess-ico" viewBox="0 -960 960 960" aria-hidden="true">
                  <path d={MS[e.icon]} />
                </svg>
                <h3>{e.title}</h3>
                <p>{e.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* The group's products, run from ColorConnect */}
      <section id="group" className="o360-section cc-group-section">
        <div className="o360-narrow" style={{ marginBottom: 48 }}>
          <h2 className="o360-h2">Three products, one&nbsp;screen.</h2>
          <p className="o360-lede">ColorLoop and DeltaOne today. PPWR&nbsp;Connect&nbsp;next.</p>
        </div>
        <div className="o360-container">
          <ul className="cc-group">
            {GROUP.map((g) => (
              <li key={g.name}>
                <div className="cc-group-logo">
                  {g.logo ? (
                    <img src={g.logo.src} alt={g.name} width={g.logo.w} height={g.logo.h} loading="lazy" className={g.name === 'PPWR Connect' ? 'is-ppwr' : undefined} />
                  ) : (
                    <span className="cc-group-word">{g.name}</span>
                  )}
                </div>
                <p className="cc-group-by">by {g.by}</p>
                <p className="cc-group-body">{g.body}</p>
                {g.soon && <p className="cc-group-soon">{g.soon}</p>}
                <a className="cc-group-link" href={g.link.href} {...(g.link.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                  {g.link.label} <span aria-hidden="true">›</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="o360-section">
        <div className="o360-narrow">
          <h2 className="o360-h2">ColorConnect questions.</h2>
          <div className="o360-faq">
            {FAQ.map((f) => (
              <details className="o360-faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing */}
      <section className="o360-section o360-quiet">
        <div className="o360-narrow o360-end">
          <h2 className="o360-h2">See it on your own files.</h2>
          <p>
            A demo on your presses and your prepress files. ColorConnect and ColorLoop are sold by Rutherford.fr and developed by Veoria.
          </p>
          <div className="o360-cta-row">
            <a className="o360-btn o360-btn-primary" href={DEMO_URL} target="_blank" rel="noreferrer">
              Book a demo
            </a>
            <a className="o360-btn o360-btn-ghost" href="/console-validation">
              Check your press, free
            </a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

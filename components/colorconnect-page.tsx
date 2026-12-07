'use client';

import '@/app/offset360/offset360.css';
import './colorconnect-page.css';
import { ColorConnectDiagram } from './colorconnect-diagram';
import { AppDemo } from './colorconnect-appdemo';
import { MS } from './colorconnect-symbols';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';
import { useLanguage } from '@/components/language-provider';
import { COLORCONNECT_COPY } from '@/data/colorconnect-copy';
import { localizeHref } from '@/lib/home-links';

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

// The words of the page, in the six languages, are in data/colorconnect-copy.ts. Here: what does not translate.

// Start of each chapter of the full tour, in seconds (labels: copy.chapters, same order).
const CHAPTER_TIMES = [2, 58, 149, 172, 296, 344, 440, 476];

// Icons of the three essentials (texts: copy.essentials, same order).
const ESSENTIAL_ICONS = ['factory', 'devices', 'translate'];

// The group's products, run from ColorConnect (Hugues, 1 Dec 2026). ColorLoop and DeltaOne already report to
// ColorConnect (they are in the diagram). PPWR Connect is the group's packaging compliance platform; nothing links
// it to ColorConnect yet, so its card says "Coming soon" and points to its own site. Texts: copy.group, same order.
const GROUP = [
  {
    name: 'ColorLoop',
    logo: { src: '/images/colorloop-logo-black.png', w: 1207, h: 268 },
    by: 'Rutherford.fr',
    href: '/colorloop',
  },
  {
    name: 'DeltaOne',
    by: 'Veoria',
    href: 'https://veoria.com/product',
  },
  {
    name: 'PPWR Connect',
    logo: { src: '/images/colorconnect/ppwr-connect-logo.png', w: 640, h: 239 },
    by: 'Veoria',
    href: 'https://ppwrconnect.com',
  },
];

function fmt(t: number) {
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function SecureLock({ cta }: { cta: string }) {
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
      <a className="o360-btn o360-btn-primary cc-lock-cta" href={DEMO_URL} target="_blank" rel="noreferrer">{cta}</a>
    </div>
  );
}

function PlayMark({ label, onPlay }: { label: string; onPlay: () => void }) {
  return (
    <button type="button" className="cc-play" aria-label={label} onClick={onPlay}>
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
  playLabel,
  videoRef,
  rootRef,
  seek,
}: {
  src: string;
  youtubeId?: string;
  poster: string;
  label: string;
  /** Accessible name of the play mark, in the page language ("Play: …"). */
  playLabel: string;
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
            <PlayMark label={playLabel} onPlay={() => setYtStart(0)} />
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
      {!started && <PlayMark label={playLabel} onPlay={() => ref.current?.play().catch(() => {})} />}
    </div>
  );
}

// Pictures of the three portal steps (only with ?portal=ui|photos|renders). Titles, texts and alt: copy.portal.
const PORTAL = [
  {
    ui: { src: 'portal-ui-jobs.webp', w: 1070, h: 474, kind: 'screen' },
    photo: 'portal-photo-prepress.webp',
    render: 'render-prepress-v2.webp',
  },
  {
    ui: { src: 'portal-ui-keys.webp', w: 1200, h: 460, kind: 'screen' },
    photo: 'portal-photo-press.webp',
    render: 'render-presses-v2.webp',
  },
  {
    ui: { src: 'portal-ui-phone.webp', w: 560, h: 1145, kind: 'phone' },
    photo: 'portal-photo-people.webp',
    render: 'render-team-v2.webp',
  },
];

type PortalVariant = 'diagram' | 'ui' | 'photos' | 'renders';

export function ColorConnectPage() {
  const { locale } = useLanguage();
  const t = COLORCONNECT_COPY[locale] ?? COLORCONNECT_COPY.en;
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
          <h1 className="o360-h1 cc-h1">{t.h1}</h1>
          <p className="o360-lede cc-lede">{t.heroLede}</p>
          <div className="o360-cta-row">
            <a className="o360-btn o360-btn-primary" href={DEMO_URL} target="_blank" rel="noreferrer">{t.bookDemo}</a>
            <a className="o360-btn o360-btn-ghost" href="#film">{t.watchPitch}</a>
          </div>
        </div>
        <div className="cc-devices" aria-label={t.devicesAria}>
          <div className="cc-imac">
            <div className="cc-imac-screen">
              <video
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                poster={`${IMG}/demo-loop-poster-v2.webp`}
                aria-label={t.loopAria}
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
          <h2 className="o360-h2">{t.pitchH2}</h2>
          <p className="o360-lede">{t.pitchLede}</p>
        </div>
        <div className="o360-container">
          <Film
            youtubeId={YOUTUBE.pitch}
            src={`${MEDIA}/colorconnect-pitch-fx-en-3.mp4`}
            poster={`${IMG}/poster-pitch-v4.webp`}
            label={t.pitchLabel}
            playLabel={t.play(t.pitchLabel)}
          />
        </div>
      </section>

      {/* One portal, three steps. Proposals: diagram (default), ?portal=ui, ?portal=photos, ?portal=renders.
          The ERP, ink kitchen and stock sit above the display as "Coming soon" (FX, 30 Nov; not live yet, Hugues 1 Dec 2026); ?diagram=classic hides them. */}
      <section id="portal" className="o360-section cc-portal">
        <div className="o360-narrow">
          <h2 className="o360-h2">{t.portalH2}</h2>
        </div>
        {portal === 'diagram' && <ColorConnectDiagram erp={erp} t={t.diagram} />}
        {portal !== 'diagram' && (
        <ol className={`cc-steps3 cc-steps3-${portal}`}>
          {PORTAL.map((step, i) => (
            <li key={step.ui.src}>
              {portal === 'ui' && (
                <div className={`cc-tile cc-tile-${step.ui.kind}`}>
                  <img src={`${IMG}/${step.ui.src}`} alt={t.portal[i].alt} width={step.ui.w} height={step.ui.h} loading="lazy" />
                </div>
              )}
              {portal === 'photos' && (
                <div className="cc-photo">
                  <img src={`${IMG}/${step.photo}`} alt="" width={800} height={1000} loading="lazy" />
                </div>
              )}
              {portal === 'renders' && <img src={`${IMG}/${step.render}`} alt="" width={900} height={900} loading="lazy" />}
              <h3>{t.portal[i].title}</h3>
              <p>{t.portal[i].text}</p>
            </li>
          ))}
        </ol>
        )}
      </section>

      {/* Security: the safe locks on scroll */}
      <section id="security" className="o360-section cc-secure">
        <div className="cc-secure-grid">
          <SecureLock cta={t.bookDemo} />
          <div>
            <h2 className="o360-h2">{t.secureH2}</h2>
            <p className="o360-lede">{t.secureLede}</p>
            <p className="cc-secure-note"><strong>{t.secureNote}</strong></p>
          </div>
        </div>
      </section>

      {/* Click-through demo inside the iMac */}
      <section id="demo" className="o360-section o360-quiet cc-tour-section">
        <div className="o360-narrow" style={{ marginBottom: 32 }}>
          <h2 className="o360-h2">{t.demoH2}</h2>
          <p className="o360-lede">{t.demoLede}</p>
        </div>
        <div className="o360-container">
          <AppDemo t={t.app} />
        </div>
      </section>

      {/* Full tour */}
      <section id="tour" className="o360-section">
        <div className="o360-narrow" style={{ marginBottom: 32 }}>
          <h2 className="o360-h2">{t.tourH2}</h2>
          <p className="o360-lede">{t.tourLede}</p>
        </div>
        <div className="o360-container cc-tour">
          <Film
            youtubeId={YOUTUBE.tour}
            videoRef={tutoRef}
            rootRef={tourRef}
            seek={tourSeek}
            src={`${MEDIA}/colorconnect-tutorial-fx.mp4`}
            poster={`${IMG}/poster-tour-v2.webp`}
            label={t.tourLabel}
            playLabel={t.play(t.tourLabel)}
          />
          <nav className="cc-chapters" aria-label={t.chaptersAria}>
            <ol>
              {CHAPTER_TIMES.map((time, i) => (
                <li key={time}>
                  <button type="button" onClick={() => seek(time)}>
                    <span className="cc-time">{fmt(time)}</span>
                    <span>{t.chapters[i]}</span>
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
            {ESSENTIAL_ICONS.map((icon, i) => (
              <li key={icon}>
                <svg className="cc-ess-ico" viewBox="0 -960 960 960" aria-hidden="true">
                  <path d={MS[icon]} />
                </svg>
                <h3>{t.essentials[i].title}</h3>
                <p>{t.essentials[i].body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* The group's products, run from ColorConnect */}
      <section id="group" className="o360-section cc-group-section">
        <div className="o360-narrow" style={{ marginBottom: 48 }}>
          <h2 className="o360-h2">{t.groupH2}</h2>
          <p className="o360-lede">{t.groupLede}</p>
        </div>
        <div className="o360-container">
          <ul className="cc-group">
            {GROUP.map((g, i) => {
              const text = t.group[i];
              const href = localizeHref(g.href, locale);
              return (
                <li key={g.name}>
                  <div className="cc-group-logo">
                    {g.logo ? (
                      <img src={g.logo.src} alt={g.name} width={g.logo.w} height={g.logo.h} loading="lazy" className={g.name === 'PPWR Connect' ? 'is-ppwr' : undefined} />
                    ) : (
                      <span className="cc-group-word">{g.name}</span>
                    )}
                  </div>
                  <p className="cc-group-by">{t.by} {g.by}</p>
                  <p className="cc-group-body">{text.body}</p>
                  {text.soon && <p className="cc-group-soon">{text.soon}</p>}
                  <a className="cc-group-link" href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                    {text.link} <span aria-hidden="true">›</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="o360-section">
        <div className="o360-narrow">
          <h2 className="o360-h2">{t.faqH2}</h2>
          <div className="o360-faq">
            {t.faq.map((f, i) => (
              <details className="o360-faq-item" key={i}>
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
          <h2 className="o360-h2">{t.endH2}</h2>
          <p>{t.endBody}</p>
          <div className="o360-cta-row">
            <a className="o360-btn o360-btn-primary" href={DEMO_URL} target="_blank" rel="noreferrer">
              {t.bookDemo}
            </a>
            <a className="o360-btn o360-btn-ghost" href={localizeHref('/console-validation', locale)}>
              {t.checkPress}
            </a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { type SiteLocale } from './language-provider';
import demoCopy from './colorconnect-tour.json';

// IDs from ColorConnect's demo router. Use the same ID for the screenshot and its destination.
const views = [0, 2, 20] as const;
const delay = 6500;

export function ColorConnectImac({ locale }: { locale: SiteLocale }) {
  const cc = demoCopy[locale];
  const screen = useRef<HTMLAnchorElement>(null);
  const [active, setActive] = useState(0);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const next = (active + 1) % views.length;

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setPlaying(!motion.matches);
    const onVisibility = () => setPageVisible(!document.hidden);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.4), { threshold: 0.4 });
    if (screen.current) observer.observe(screen.current);
    onMotion();
    onVisibility();
    motion.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!playing || !visible || !pageVisible) return;
    const frame = screen.current?.querySelectorAll('img')[next];
    if (!frame) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      // The image may already be cached when React attaches the event listeners.
      try {
        await frame.decode();
        if (!cancelled) setActive(next);
      } catch {
        if (!cancelled) setPlaying(false);
      }
    }, delay);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [playing, visible, pageVisible, next]);

  return (
    <div className="cc-devices" id="cc-screen">
      <div className="cc-imac">
        <a
          ref={screen}
          className="cc-imac-screen"
          href={`/colorconnect-demo/view?lang=${locale}#demo/${views[active]}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${cc.open} · ${cc.screens[active]}`}
          onFocus={() => setPlaying(false)}
        >
          {views.map((id, i) => (
            <img key={id}
              src={`/colorconnect-demo/imac/${locale}-${id}.jpg`}
              width={1860} height={1046} alt=""
              data-active={active === i}
              loading={i === 0 ? 'eager' : 'lazy'}
            />
          ))}
        </a>
        <img className="cc-imac-bezel" src="/images/colorconnect/device-imac-desk-set.webp" alt="" width={1800} height={1740} />
      </div>
      <div className="cc-display-switch" role="group" aria-label="ColorConnect">
        {cc.screens.map((label,i) => (
          <button type="button" key={views[i]} aria-pressed={i===active}
            onClick={() => {setPlaying(false); setActive(i);}}>{label}</button>
        ))}
        <button type="button" aria-label={playing ? cc.pause : cc.play}
          className="cc-play-screens" onClick={() => setPlaying(v => !v)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M3.5 2h3v12h-3zM9.5 2h3v12h-3z' : 'M4 1.5v13L14 8z'}/>
          </svg>
        </button>
      </div>
    </div>
  );
}

'use client';

// A click-through ColorConnect inside the iMac. Real screens from the demo recording (demo data only);
// invisible buttons sit on the real menu items, job cards and arrows, so the visitor moves around the app
// with the mouse. Screens swap instantly, with no transition. Positions are in % of the 1600 x 900 screen.

import { useEffect, useMemo, useState } from 'react';
import type { ColorConnectAppCopy, CcScreenKey } from '@/data/colorconnect-copy';

const IMG = '/images/colorconnect';

type Key = CcScreenKey;
type Spot = { to: Key; x: number; y: number; w: number; h: number; label: string; hint?: boolean };
type Screen = { src: string; title: string; body: string; spots: Spot[] };

// The screens and their click areas, labelled in the page language (texts: data/colorconnect-copy.ts).
function buildScreens(t: ColorConnectAppCopy): Record<Key, Screen> {
  const { menu, spots: l, screens: s } = t;
  // The menu is the same on every screen except the shop-floor TV view.
  const MENU: Spot[] = [
    { to: 'floor', x: 0.6, y: 12.9, w: 12, h: 3.2, label: menu.overview },
    { to: 'jobs', x: 0.6, y: 16.4, w: 12, h: 3.2, label: menu.projects },
    { to: 'inks', x: 0.6, y: 47.6, w: 12, h: 3.2, label: menu.inks },
    { to: 'ppwr', x: 0.6, y: 68.1, w: 12, h: 3.2, label: menu.ppwr },
  ];
  return {
    floor: {
      src: 'screen-floor.webp',
      ...s.floor,
      spots: [
        { to: 'offset', x: 1.7, y: 20.5, w: 23.2, h: 37, label: l.heidelberg, hint: true },
        { to: 'flexo', x: 1.7, y: 60, w: 23.2, h: 37, label: l.nilpeter },
        { to: 'jobs', x: 93.1, y: 1.6, w: 5.2, h: 3.4, label: l.exitTv },
      ],
    },
    jobs: {
      src: 'tour16-jobs.webp',
      ...s.jobs,
      spots: [
        { to: 'offset', x: 71.6, y: 20.2, w: 27.2, h: 44, label: l.offsetJob, hint: true },
        { to: 'flexo', x: 14.6, y: 66.7, w: 27.2, h: 32.5, label: l.flexoJob },
        ...MENU,
      ],
    },
    offset: {
      src: 'tour16-offset.webp',
      ...s.offset,
      spots: [
        { to: 'zones1', x: 35.7, y: 24.3, w: 4.6, h: 2.6, label: l.colorloopTab, hint: true },
        { to: 'jobs', x: 14.8, y: 9.6, w: 7.6, h: 2.4, label: l.back },
        ...MENU,
      ],
    },
    zones1: {
      src: 'tour16-zones-1.webp',
      ...s.zones1,
      spots: [
        { to: 'zones3', x: 32.8, y: 6.9, w: 2.1, h: 3.2, label: l.nextSheet, hint: true },
        ...MENU,
      ],
    },
    zones3: {
      src: 'tour16-zones-3.webp',
      ...s.zones3,
      spots: [
        { to: 'zones1', x: 18.4, y: 6.9, w: 2.1, h: 3.2, label: l.prevSheet },
        ...MENU.map((m) => (m.to === 'jobs' ? { ...m, hint: true } : m)),
      ],
    },
    flexo: {
      src: 'tour16-flexo.webp',
      ...s.flexo,
      spots: [
        { to: 'jobs', x: 14.6, y: 9.3, w: 7.6, h: 2.6, label: l.back },
        { to: 'inks', x: 0.6, y: 47.6, w: 12, h: 3.2, label: menu.inks, hint: true },
        ...MENU.filter((m) => m.to !== 'inks'),
      ],
    },
    inks: {
      src: 'tour16-inks.webp',
      ...s.inks,
      spots: [
        { to: 'ppwr', x: 0.6, y: 68.1, w: 12, h: 3.2, label: menu.ppwr, hint: true },
        ...MENU.filter((m) => m.to !== 'ppwr'),
      ],
    },
    ppwr: {
      src: 'tour16-ppwr.webp',
      ...s.ppwr,
      spots: [
        { to: 'floor', x: 0.6, y: 12.9, w: 12, h: 3.2, label: menu.overview, hint: true },
        ...MENU.filter((m) => m.to !== 'floor'),
      ],
    },
  };
}

const ORDER: Key[] = ['floor', 'jobs', 'offset', 'zones1', 'zones3', 'flexo', 'inks', 'ppwr'];
const CHIPS: Exclude<Key, 'zones3'>[] = ['floor', 'jobs', 'offset', 'zones1', 'flexo', 'inks', 'ppwr'];

export function AppDemo({ t }: { t: ColorConnectAppCopy }) {
  const [cur, setCur] = useState<Key>('floor');
  const [clicks, setClicks] = useState(0);
  const SCREENS = useMemo(() => buildScreens(t), [t]);
  const s = SCREENS[cur];

  // Preload every screen so a click swaps the picture at once.
  useEffect(() => {
    ORDER.forEach((k) => {
      const i = new Image();
      i.src = `${IMG}/${SCREENS[k].src}`;
    });
    // The pictures are the same in every language: preload them once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (k: Key) => {
    setCur(k);
    setClicks((c) => c + 1);
  };

  return (
    <div className="cc-demo">
      {/* Every view, the shop-floor TV view included, stays in the same iMac (Hugues, 1 Dec 2026). */}
      <div className="cc-imac cc-imac-tour">
        <div className="cc-imac-screen cc-demo-screen">
          {ORDER.map((k) => (
            <img
              key={k}
              src={`${IMG}/${SCREENS[k].src}`}
              alt={k === cur ? t.screenAlt(SCREENS[k].title) : ''}
              aria-hidden={k !== cur}
              width={1600}
              height={900}
              className={k === cur ? 'is-on' : undefined}
              decoding="async"
            />
          ))}
          {/* A click anywhere else on the screen moves on to the next view, so the screen always answers
              (Hugues, 1 Dec 2026: "when you click on the screen it doesn't seem to work"). */}
          <button
            type="button"
            className="cc-screen-next"
            aria-label={t.next}
            onClick={() => go(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length])}
          />
          {s.spots.map((sp, i) => (
            <button
              key={`${cur}-${i}`}
              type="button"
              className={`cc-spot${sp.hint && clicks < 6 ? ' is-hint' : ''}`}
              style={{ left: `${sp.x}%`, top: `${sp.y}%`, width: `${sp.w}%`, height: `${sp.h}%` }}
              aria-label={sp.label}
              title={sp.label}
              onClick={() => go(sp.to)}
            />
          ))}
        </div>
        <img className="cc-imac-bezel" src={`${IMG}/device-imac-desk-set.webp`} alt="" width={1800} height={1740} />
      </div>
      <div className="cc-app-caption" aria-live="polite">
        <h3>{s.title}</h3>
        <p>{s.body}</p>
      </div>
      <nav className="cc-demo-chips" aria-label={t.navAria}>
        {CHIPS.map((key) => (
          <button key={key} type="button" className={key === cur || (key === 'zones1' && cur === 'zones3') ? 'is-on' : undefined} onClick={() => go(key)}>
            {t.chips[key]}
          </button>
        ))}
      </nav>
    </div>
  );
}

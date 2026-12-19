'use client';
import { useEffect, useRef, useId } from 'react';

const icons = {
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z M7 3v4m10-4v4M3 10h18',
  arrow: 'M5 19 19 5M6 5h13v13',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  down: 'm6 9 6 6 6-6',
  close: 'm6 6 12 12M6 18 18 6',
  next: 'm9 5 7 7-7 7',
  plus: 'M12 4v16M4 12h16',
  check: 'm4 12 5 5L20 6',
};
export function Icon({ name, size = 16 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

// Simulate the edges separately. The leading edge is pulled into the next
// segment first; the trailing edge catches up even on a mid-flight reversal.
export function ViewSwitch({
  labels,
  active,
  onChange,
}: {
  labels: string[];
  active: number;
  onChange: (i: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const update = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    const rail = root.current!;
    const pill = rail.querySelector('i')!;
    const buttons = Array.from(rail.querySelectorAll('button'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    let left = 0,
      right = 0,
      vl = 0,
      vr = 0,
      toL = 0,
      toR = 0,
      dir = 1,
      frame = 0,
      last = 0;
    const paint = () => {
      const stretch = Math.min(1, Math.abs(vl - vr) / 1500);
      pill.style.transform = 'translate3d(' + left + 'px,0,0) scaleY(' + (1 - 0.16 * stretch) + ')';
      pill.style.width = Math.max(15, right - left) + 'px';
      const shift = Math.max(-5, Math.min(5, (vl + vr) * 0.002));
      pill.style.boxShadow =
        -shift + 'px 1px var(--ecg-C), ' + shift + 'px 1px var(--ecg-M), 0 2px 6px #18172518';
      pill.style.opacity = '1';
    };
    const tick = (time: number) => {
      let remaining = Math.min(0.04, (time - last) / 1000);
      last = time;
      while (remaining > 0) {
        const dt = Math.min(0.005, remaining);
        const step = (v: number, delta: number, k: number) => v + (delta * k * k - 1.54 * k * v) * dt;
        vl = step(vl, toL - left, dir > 0 ? 22 : 39);
        vr = step(vr, toR - right, dir > 0 ? 39 : 22);
        left += vl * dt;
        right += vr * dt;
        remaining -= dt;
      }
      frame = 0;
      if (
        Math.abs(toL - left) + Math.abs(toR - right) + Math.abs(vl) + Math.abs(vr) < 0.4 ||
        reduced.matches
      ) {
        left = toL;
        right = toR;
        vl = vr = 0;
      } else frame = requestAnimationFrame(tick);
      paint();
    };
    const aim = (toward = index, pull = 0, instant = false) => {
      const b = buttons[index];
      const d = Math.sign(toward - index);
      if (reduced.matches) pull = 0;
      toL = b.offsetLeft + (d < 0 ? -pull : d * pull * 0.21);
      toR = b.offsetLeft + b.offsetWidth + (d > 0 ? pull : d * pull * 0.21);
      rail.style.setProperty('--tug', d * pull * 0.23 + 'px');
      if (reduced.matches || instant) {
        cancelAnimationFrame(frame);
        frame = 0;
        left = toL;
        right = toR;
        vl = vr = 0;
        paint();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    update.current = (i) => {
      dir = Math.sign(i - index) || dir;
      index = i;
      aim();
    };
    const hover = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || reduced.matches) return;
      const x = e.clientX - rail.getBoundingClientRect().left;
      const i = buttons.findIndex((b) => x >= b.offsetLeft && x <= b.offsetLeft + b.offsetWidth);
      if (i < 0 || i === index) {
        aim();
        return;
      }
      const target = buttons[i];
      const proximity =
        1 - Math.min(1, Math.abs(x - target.offsetLeft - target.offsetWidth / 2) / target.offsetWidth);
      aim(i, e.type === 'pointerdown' ? 34 : 12 + 13 * proximity);
    };
    const reset = () => aim();
    const fit = () => aim(index, 0, true);
    const resize = new ResizeObserver(fit);
    buttons.forEach((b) => resize.observe(b));
    fit();
    rail.addEventListener('pointermove', hover);
    rail.addEventListener('pointerdown', hover);
    rail.addEventListener('pointerleave', reset);
    rail.addEventListener('pointercancel', reset);
    reduced.addEventListener('change', fit);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      rail.removeEventListener('pointermove', hover);
      rail.removeEventListener('pointerdown', hover);
      rail.removeEventListener('pointerleave', reset);
      rail.removeEventListener('pointercancel', reset);
      reduced.removeEventListener('change', fit);
    };
  }, []);
  useEffect(() => update.current(active), [active]);
  return (
    <div ref={root} className="rr-switch" role="group" aria-label={labels.join(' / ')}>
      <i aria-hidden="true" />
      {labels.map((s, i) => (
        <button
          type="button"
          key={s}
          aria-pressed={i === active}
          onClick={() => onChange(i)}
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const n =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? labels.length - 1
                  : (i + (e.key === 'ArrowRight' ? 1 : -1) + labels.length) % labels.length;
            root.current!.querySelectorAll('button')[n].focus();
            onChange(n);
          }}
        >
          <span>{s}</span>
        </button>
      ))}
    </div>
  );
}

export function InkArt({ kind }: { kind: number }) {
  const dots = 'dots' + useId().replace(/:/g, '');
  const screen = 'url(#' + dots + ')';
  return (
    <svg className="rr-art" viewBox="0 0 170 170" aria-hidden="true">
      <defs>
        <pattern id={dots} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(22.5)">
          <circle cx="3" cy="3" r="1.65" fill="var(--ecg-K)" />
        </pattern>
      </defs>
      {kind === 0 ? (
        <>
          <circle cx="110" cy="102" r="83" fill="var(--ecg-C)" />
          <circle cx="111" cy="102" r="66" fill={screen} />
          <circle
            cx="111"
            cy="102"
            r="48"
            style={{ mixBlendMode: 'normal' }}
            stroke="#fff"
            strokeWidth="13"
            fill="var(--ecg-C)"
          />
          <circle
            cx="111"
            cy="102"
            style={{ mixBlendMode: 'normal' }}
            r="27"
            stroke="var(--ecg-K)"
            strokeWidth="4"
            fill="white"
          />
          <path d="M111 12v180M27 102h180" stroke="var(--ecg-K)" strokeWidth="2.5" />
          <circle cx="111" cy="102" r="8" fill="var(--ecg-K)" />
        </>
      ) : kind === 1 ? (
        <>
          <circle cx="109" cy="61" r="60" fill="var(--ecg-C)" />
          <circle cx="81" cy="118" r="67" fill="var(--ecg-Y)" />
          <circle cx="141" cy="137" r="63" fill={screen} />
        </>
      ) : kind === 2 ? (
        <g transform="rotate(34 80 80)">
          <rect x="36" y="-4" width="56" height="202" rx="28" fill="var(--ecg-Y)" />
          <rect x="68" y="-7" width="57" height="220" rx="28" fill="var(--ecg-M)" />
          <rect x="103" y="-5" width="58" height="203" rx="29" fill={screen} />
        </g>
      ) : (
        <>
          <circle cx="118" cy="106" r="78" fill={screen} />
          <path
            d={
              Array.from({ length: 32 }, (_, i) => {
                const a = (i * Math.PI) / 16;
                const r = i % 2 ? 40 : 87;
                return (i ? 'L' : 'M') + (101 + r * Math.cos(a)) + ' ' + (92 + r * Math.sin(a));
              }).join('') + 'Z'
            }
            fill="var(--ecg-Y)"
            stroke="var(--ecg-K)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="101" cy="92" r="26" style={{ mixBlendMode: 'normal' }} fill="var(--ecg-V)" />
          <circle cx="100" cy="92" r="12" style={{ mixBlendMode: 'normal' }} fill="var(--ecg-O)" />
        </>
      )}
    </svg>
  );
}

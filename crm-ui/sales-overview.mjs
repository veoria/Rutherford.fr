// Compare the current year through the snapshot date to the equivalent
// period last year. Gains and losses belong to their actual closing year.
export function measure(rows, y, c, iso, yearForCut = y) {
  const current = Number(iso.slice(0, 4));

  const cut =
      String(y) +
      (Number(y) === current || (Number(y) === current - 1 && Number(yearForCut) === current)
        ? iso.slice(4)
        : '-12-31'),
    a = rows.filter((d) => d.a <= cut && d.a.startsWith(y)),
    w = rows.filter((d) => d.s === 'won' && d.w?.startsWith(y) && d.w <= cut),
    l = rows.filter((d) => d.s === 'lost' && d.l?.startsWith(y) && d.l <= cut),
    sold = c ? w.filter((d) => d.c === c) : w,
    pending = a.filter((d) => d.s === 'open');
  return {
    a,
    w,
    l,
    sold,
    pending,
    values: [
      c ? sold.reduce((total, d) => total + (d.v || 0), 0) : pending.length,
      a.length,
      w.length,
      w.length + l.length ? (100 * w.length) / (w.length + l.length) : null,
    ],
  };
}

const parisDay = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Europe/Paris',
});

export function reportPosts(posts, period, channel, now = new Date()) {
  const end = parisDay.format(now);
  const start =
    period === 'year'
      ? end.slice(0, 4) + '-01-01'
      : period === 'month'
        ? end.slice(0, 7) + '-01'
        : period
          ? new Date(Date.parse(end) - (Number(period) - 1) * 86400000).toISOString().slice(0, 10)
          : '';
  return posts
    .filter((post) => {
      if (post.status !== 'published' || (channel && channel !== post.channel)) return false;
      if (!start) return true;
      const time = Date.parse(post.scheduledAt);
      if (!Number.isFinite(time)) return false;
      const date = parisDay.format(time);
      return date >= start && date <= end;
    })
    .sort((a, b) => (Date.parse(b.scheduledAt) || 0) - (Date.parse(a.scheduledAt) || 0));
}

export function resultValue(post, key) {
  if (key === 'posts') return 1;
  if (key === 'conversions' && post.track === false) return null;
  const n = ['revenue', 'orders', 'conversions'].includes(key) ? post[key] : post.metrics?.[key];
  return Number.isFinite(n) ? n : null;
}

// Keep missing metrics distinct from known zeroes. Revenue arrives in cents,
// attributed and deduplicated by the server, never multiplied by deal count.
export function resultSum(posts, key) {
  let value = 0,
    count = 0;
  for (const post of posts) {
    const n = resultValue(post, key);
    if (n !== null) {
      value += n;
      count++;
    }
  }
  return { value: count ? value : null, count };
}

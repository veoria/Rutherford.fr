// Shared by preview and delivery. Never append hidden text at scheduling time.
export const networkNames = {
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  x: 'X',
} as const;
export type Network = keyof typeof networkNames;
export type Brand = 'R' | 'V';
export function socialLink(brand: Brand, id: string, channel: Network) {
  const base = brand === 'R' ? 'https://rutherford.fr/console-validation' : 'https://veoria.com/product';
  return (
    base +
    '?' +
    new URLSearchParams({
      utm_source: channel,
      utm_medium: 'social',
      utm_campaign: 'crm-social',
      utm_content: id,
    })
  );
}
export function copyFor(brand: Brand, id: string, post: { channel: Network; text: string; track: boolean }) {
  return post.text.trim() + (post.track ? '\n\n' + socialLink(brand, id, post.channel) : '');
}
export function mediaAllowed(value: string) {
  // Only public web assets. No signed links, arbitrary server fetches or CRM URLs.
  return (
    value === '' ||
    (/^https:\/\/(?:rutherford\.fr\/images|(?:www\.)?veoria\.com\/images|res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/(?:video|image)\/upload)\/[a-zA-Z0-9_.,\/-]+\.(?:jpe?g|png|mp4)$/i.test(
      value
    ) &&
      !value.includes('..') &&
      new URL(value).href === value)
  );
}
export function permalinkAllowed(channel: Network, value: string) {
  if (channel === 'youtube' && /^https:\/\/(?:www\.)?youtube\.com\/watch\?v=[a-zA-Z0-9_-]{6,32}$/.test(value))
    return true;
  if (!/^https:\/\/[^/?#\\\s]+\/[^?\s#\\]+$/.test(value)) return false;
  try {
    const u = new URL(value);
    const hosts: Record<Network, string[]> = {
      linkedin: ['linkedin.com'],
      tiktok: ['tiktok.com'],
      instagram: ['instagram.com'],
      facebook: ['facebook.com', 'fb.watch'],
      youtube: ['youtube.com', 'youtu.be'],
      x: ['x.com', 'twitter.com'],
    };
    return (
      u.href === value &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts[channel].includes(u.hostname.replace(/^www\./, '')) &&
      !/^\/(?:l\.php|redirect|redir|share|login)(?:\/|$)/i.test(u.pathname)
    );
  } catch {
    return false;
  }
}

// The wall time chosen in the editor is always Paris time, even on a trip abroad.
const paris = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export const parisTime = (iso: string) => paris.format(new Date(iso)).replace(' ', 'T');
export function scheduleTime(local: string) {
  if (!/^(20\d{2})-\d\d-\d\dT\d\d:\d\d$/.test(local)) return null;
  const valid = ['+01:00', '+02:00']
    .map((offset) => new Date(local + offset))
    .filter((d) => Number.isFinite(d.getTime()) && parisTime(d.toISOString()) === local);
  // Reject both nonexistent and ambiguous times during daylight saving transitions.
  return valid.length === 1 ? valid[0].toISOString() : null;
}

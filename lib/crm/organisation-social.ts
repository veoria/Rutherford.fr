// Public company accounts only. No fetching, embeds, redirect links or arbitrary URLs.
const patterns = {
  linkedin: [/^(?:www\.|[a-z]{2}\.)?linkedin\.com\/company\/([a-z0-9][a-z0-9._-]{0,119})\/?$/i, 'www.linkedin.com/company/'],
  instagram: [/^(?:www\.)?instagram\.com\/([a-z0-9_][a-z0-9._]{0,29})\/?$/i, 'www.instagram.com/'],
  tiktok: [/^(?:www\.)?tiktok\.com\/@([a-z0-9_][a-z0-9._]{0,29})\/?$/i, 'www.tiktok.com/@'],
  x: [/^(?:www\.)?(?:x|twitter)\.com\/([a-z0-9_]{1,15})\/?$/i, 'x.com/'],
  youtube: [/^(?:www\.)?youtube\.com\/((?:@|user\/|channel\/|c\/)[a-z0-9_.-]{1,100})\/?$/i, 'www.youtube.com/'],
  facebook: [/^(?:www\.)?facebook\.com\/((?:people\/[a-z0-9_.-]+\/\d+|[a-z0-9][a-z0-9._-]{0,100}))\/?$/i, 'www.facebook.com/'],
} as const;
type Network = keyof typeof patterns;
export type Social = Partial<Record<Network,string>>;
const keys = Object.keys(patterns) as Network[];

function profile(network: Network, value: unknown) {
  if (typeof value !== 'string' || value.length > 512 || !/^https:\/\//i.test(value)) return;
  const [pattern, prefix] = patterns[network];
  const id = pattern.exec(value.slice(8).split(/[?#]/,1)[0])?.[1];
  if (!id || id.includes('..') || /^(?:share|sharer.php|login|search|explore|stories|intent|home|i|accounts|p|reels?|watch|groups|events|privacy|help|redirect|out|l.php)$/i.test(id)) return;
  return 'https://' + prefix + id;
}
export function publicProfiles(raw: unknown) {
  if (!raw || typeof raw !== 'object') return undefined;
  const social: Social = {};
  for (const k of keys) {
    const url = profile(k,(raw as Record<string,unknown>)[k]);
    if (url) social[k] = url;
  }
  return Object.keys(social).length ? social : undefined;
}

type Row = Record<string,unknown>;
export function socialReader(fields: Row[]) {
  // Field IDs vary by tenant. Ignore removed or ambiguous optional fields.
  const key = (name:string) => {
    const matches = fields.filter(f => f.is_custom_field === true && f.field_name === name);
    const code = matches.length === 1 ? matches[0].field_code : undefined;
    return typeof code === 'string' && /^[a-z0-9_-]{1,100}$/i.test(code) ? code : undefined;
  };
  const names = {linkedin:key('LinkedIn URL (Surfe)'),instagram:key('Instagram société'),
    tiktok:key('TikTok société'), reviewed:key('Qualification et sources')};
  const query = Object.values(names).filter(Boolean).join(',');
  function read(o:Row) {
    const custom = o.custom_fields as Row | undefined;
    const field = (k:keyof typeof names) => names[k] ? custom?.[names[k]!] : undefined;
    const reviewed = field('reviewed');
    // Only the most recent dated review, never the older research or free-text notes.
    const head = typeof reviewed === 'string' && /^Revue commerciale du \d{2}\/\d{2}\/\d{4}\r?\n/.test(reviewed)
      ? reviewed.split(/\r?\n\r?\n/,1)[0].slice(0,4000) : '';
    const annotated = head.match(/https:\/\/[^\s<>"]+/gi) || [];
    const social: Social = {};
    for (const k of keys) {
      const values = k === 'linkedin' ? [o.linkedin,field(k)]
        : k === 'instagram' || k === 'tiktok' ? [field(k)] : annotated;
      const urls = new Set(values.map(v => profile(k,v)).filter(Boolean));
      if (urls.size === 1) social[k] = [...urls][0];
    }
    return Object.keys(social).length ? social : undefined;
  }
  return {query,read};
}

import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import { mediaAllowed, networkNames, permalinkAllowed, type Network } from './marketing-content';
import type { Company } from './model';

// Server only. BUFFER_API_KEY is a personal key for account:read, posts:read/write,
// assets:read/write and post insights. It spans all the account’s organizations.
// BUFFER_CHANNELS maps each brand to its verified Buffer channel IDs, e.g.
// {"R":{"linkedin":"id1","tiktok":"id2"},"V":{"linkedin":"id3"}}.
// The browser never chooses a Buffer account, organization or channel ID.
export type SocialChannel = Network;
const channels = Object.keys(networkNames) as SocialChannel[];
const id = z.string().regex(/^[A-Za-z0-9_-]{1,150}$/);
const network = z.enum(channels);
const mapping = z.partialRecord(z.enum(['R', 'V']), z.partialRecord(network, id));

export class BufferIssue extends Error {
  constructor(
    message: string,
    readonly uncertain = false
  ) {
    super(message);
  }
}

function config(brand: Company) {
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key || /\s/.test(key) || (brand !== 'R' && brand !== 'V')) return;
  try {
    const map = mapping.parse(JSON.parse(process.env.BUFFER_CHANNELS || '{}'));
    const ids = Object.values(map).flatMap((entry) => Object.values(entry));
    if (new Set(ids.map((item) => item.toLowerCase())).size !== ids.length) return;
    if (map[brand]) return { key, accounts: map[brand] };
  } catch {
    // Missing or malformed server environment disables delivery for both brands.
  }
}

export function bufferChannels(brand: Company): SocialChannel[] {
  const accounts = config(brand)?.accounts;
  return channels.filter((name) => accounts?.[name]);
}

function target(brand: Company, name: SocialChannel) {
  const settings = config(brand);
  const channelId = settings?.accounts[name];
  if (!settings || !channelId || !channels.includes(name))
    throw new BufferIssue('Ce réseau n’est pas configuré dans Buffer pour cette société.');
  return { key: settings.key, channelId, service: name === 'x' ? 'twitter' : name };
}

// Never echo an upstream error (it may contain a caption, secret or media URL).
// A response lost after createPost must never trigger another automatic attempt.
const unknownDelivery = () =>
  new BufferIssue('Programmation non confirmée. Vérifie la file dans Buffer avant tout nouvel envoi.', true);
const unavailable = () => new BufferIssue('Impossible de vérifier les informations dans Buffer.');
async function request(key: string, body: object, kind: 'read' | 'create' | 'upload' = 'read'): Promise<unknown> {
  const media = kind === 'upload';
  try {
    const response = await fetch(media ? 'https://uploads.buffer.com/uploads/url' : 'https://api.buffer.com', {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        ...(media ? { Prefer: 'wait=15' } : {}),
      },
      signal: AbortSignal.timeout(media ? 18000 : kind === 'create' ? 10000 : 6000),
      body: JSON.stringify(body),
    });
    if (response.status === 429) throw new BufferIssue('Quota Buffer atteint. Réessaie plus tard.');
    if ([401, 403].includes(response.status)) throw new BufferIssue('Vérifie les autorisations de la clé Buffer.');
    if (!response.ok) throw Error();
    const result = await response.json();
    if (media) return result;
    if (!result.data?.createPost && result.errors?.length === 1) {
      const code = result.errors[0]?.extensions?.code;
      if (code === 'RATE_LIMIT_EXCEEDED') throw new BufferIssue('Quota Buffer atteint. Réessaie plus tard.');
      if (code === 'UNAUTHORIZED' || code === 'FORBIDDEN')
        throw new BufferIssue('Vérifie les autorisations de la clé Buffer.');
    }
    if (result.errors?.length || !result.data) throw Error();
    return result.data;
  } catch (error) {
    if (error instanceof BufferIssue) throw error;
    if (kind === 'create') throw unknownDelivery();
    if (media) throw new BufferIssue('Buffer n’a pas pu importer le média. Vérifie le lien public et son format.');
    throw unavailable();
  }
}

const verifyQuery = `query Channel($input: ChannelInput!) {
  channel(input: $input) {
    id organizationId service type isDisconnected isLocked isQueuePaused allowedActions
    metadata {
      ... on InstagramMetadata { defaultToReminders }
      ... on TiktokMetadata { defaultToReminders }
      ... on YoutubeMetadata { defaultToReminders }
    }
  }
}`;
const account = z.object({
  channel: z.object({
    id,
    organizationId: id,
    service: z.string(),
    type: z.string().min(1),
    allowedActions: z.array(z.string()),
    isDisconnected: z.boolean(),
    isLocked: z.boolean(),
    isQueuePaused: z.boolean(),
    metadata: z.object({ defaultToReminders: z.boolean().nullish() }).nullish(),
  }),
});

async function checkAccount({ key, channelId, service }: ReturnType<typeof target>) {
  const data = account.safeParse(
    await request(key, { query: verifyQuery, variables: { input: { id: channelId } } })
  );
  if (!data.success) throw unavailable();
  const c = data.data.channel;
  if (c.id !== channelId || c.service !== service)
    throw new BufferIssue('Le compte Buffer ne correspond pas au réseau configuré.');
  if (c.isDisconnected || c.isLocked || c.isQueuePaused || !c.allowedActions.includes('scheduleUpdates'))
    throw new BufferIssue('Le compte Buffer doit être actif et autorisé à programmer des publications.');
  if (
    c.metadata?.defaultToReminders ||
    (service === 'instagram' && c.type === 'profile') ||
    (service === 'facebook' && c.type === 'group')
  )
    throw new BufferIssue('Ce compte utilise les rappels. La publication automatique est nécessaire.');
  return c.organizationId;
}

// Buffer downloads the public asset. The CRM never fetches a user-supplied URL.
// https://developers.buffer.com/guides/hosting-media.html
function mediaFile(raw: string) {
  if (!raw) return;
  if (raw.length > 800 || !mediaAllowed(raw))
    throw new BufferIssue('Utilise un lien HTTPS public autorisé vers un fichier JPG, PNG ou MP4.');
  const ext = raw.slice(raw.lastIndexOf('.') + 1).toLowerCase();
  return { url: raw, name: 'media.' + ext, type: ext === 'mp4' ? 'video' : 'image' };
}

const assetQuery = `query Asset($input: AssetsInput!) {
  assets(input: $input) { edges { node { id status type } } }
}`;
const asset = z.object({ id, status: z.string(), type: z.string().optional() });
async function upload(key: string, organizationId: string, media: NonNullable<ReturnType<typeof mediaFile>>) {
  const result = asset.safeParse(
    await request(
      key,
      {
        url: media.url,
        metadata: { name: media.name, organizationId },
      },
      'upload'
    )
  );
  if (!result.success) throw unavailable();
  let file = result.data;
  if (file.status === 'processing') {
    // One bounded readiness poll. No upload retries and no posting while pending.
    await wait(5000);
    const poll = z.object({ assets: z.object({ edges: z.array(z.object({ node: asset })).length(1) }) });
    const ready = poll.safeParse(
      await request(key, {
        query: assetQuery,
        variables: { input: { organizationId, ids: [file.id] } },
      })
    );
    if (!ready.success || ready.data.assets.edges[0].node.id !== file.id) throw unavailable();
    file = ready.data.assets.edges[0].node;
  }
  if (file.status !== 'ready' || file.type !== media.type)
    throw new BufferIssue('Média non disponible ou incompatible dans Buffer. Aucune publication programmée.');
  return { [media.type]: { id: file.id } };
}

const draft = z.object({
  channel: network,
  title: z.string(),
  text: z.string(),
  mediaUrl: z.string(),
  scheduledAt: z.iso.datetime({ offset: true }),
});
type Draft = z.infer<typeof draft>;
function future(date: string) {
  if (!(Date.parse(date) > Date.now() + 60000))
    throw new BufferIssue('Choisis un horaire au moins deux minutes dans le futur.');
}

// https://developers.buffer.com/guides/character-limits.html
function metadata({ channel, text, title }: Draft, media?: ReturnType<typeof mediaFile>) {
  const video = media?.type === 'video';
  if (!media && (channel === 'tiktok' || channel === 'instagram' || !text.trim()))
    throw new BufferIssue('Ajoute un média à cette publication.');
  const limits = {
    linkedin: 3000,
    facebook: 5000,
    youtube: 5000,
    instagram: 2200,
    x: 280,
    tiktok: video ? 2200 : 4000,
  };
  const count =
    channel === 'instagram'
      ? text.replace(/\r?\n/g, '\r\n').length
      : channel === 'linkedin' || channel === 'x'
        ? text.replace(/https?:\/\/\S+/gi, 'x'.repeat(channel === 'x' ? 23 : 24)).length
        : text.length;
  if (count > limits[channel]) throw new BufferIssue('Raccourcis le texte pour ce réseau.');
  if (channel === 'facebook') return { facebook: { type: 'post' } };
  if (channel === 'instagram') return { instagram: { type: video ? 'reel' : 'post', shouldShareToFeed: true } };
  if (channel === 'tiktok') {
    if (!video && title.length > 90)
      throw new BufferIssue('Le titre de la photo TikTok est limité à 90 caractères.');
    return { tiktok: { isBrandOrganic: true, ...(!video && title ? { title } : {}) } };
  }
  if (channel === 'youtube') {
    if (!video) throw new BufferIssue('YouTube Shorts nécessite une vidéo MP4.');
    if (!title.trim() || title.length > 100 || /[<>]/.test(title + text))
      throw new BufferIssue(
        'YouTube exige un titre de 1 à 100 caractères et interdit < et > dans le titre et la description.'
      );
    return { youtube: { type: 'short', title, categoryId: '28' } };
  }
}

const createMutation = `mutation Schedule($input: CreatePostInput!) {
  createPost(input: $input) {
    __typename
    ... on PostActionSuccess { post { id channelId channelService status schedulingType dueAt } }
    ... on MutationError { message }
  }
}`;
const publishedIdentity = z.object({
  id,
  channelId: id,
  channelService: z.string(),
  status: z.string(),
  schedulingType: z.string(),
});
const receipt = z.object({
  createPost: z.object({
    __typename: z.string(),
    message: z.string().optional(),
    post: publishedIdentity.extend({ dueAt: z.string() }).optional(),
  }),
});

// Caller claims one approved revision before entering. Never schedule from a UI payload.
export async function scheduleBuffer(brand: Company, post: Draft): Promise<{ id: string }> {
  const checked = draft.safeParse(post);
  if (!checked.success) throw new BufferIssue('Vérifie le réseau, le contenu et l’horaire de publication.');
  const content = checked.data;
  const destination = target(brand, content.channel);
  const { key, channelId, service } = destination;
  const media = mediaFile(content.mediaUrl);
  const details = metadata(content, media);
  future(content.scheduledAt);
  const organizationId = await checkAccount(destination);
  const assets = media ? [await upload(key, organizationId, media)] : [];
  future(content.scheduledAt);
  const input = {
    channelId,
    text: content.text,
    metadata: details,
    assets,
    schedulingType: 'automatic',
    mode: 'customScheduled',
    dueAt: new Date(content.scheduledAt).toISOString(),
    saveToDraft: false,
    needsApproval: false,
  };
  const result = receipt.safeParse(await request(key, { query: createMutation, variables: { input } }, 'create'));
  if (!result.success) throw unknownDelivery();
  const { __typename, message, post: saved } = result.data.createPost;
  if (__typename !== 'PostActionSuccess' && message && !saved)
    throw new BufferIssue(
      __typename === 'LimitReachedError'
        ? 'La file Buffer est pleine.'
        : 'Buffer a refusé la publication. Vérifie le format, la longueur et le compte.'
    );
  if (
    __typename !== 'PostActionSuccess' ||
    !saved ||
    saved.channelId !== channelId ||
    saved.channelService !== service ||
    saved.schedulingType !== 'automatic' ||
    saved.status !== 'scheduled' ||
    Date.parse(saved.dueAt) !== Date.parse(input.dueAt)
  )
    throw unknownDelivery();
  return { id: saved.id };
}

const postQuery = `query Publication($input: PostInput!) {
  post(input: $input) {
    id channelId channelService status schedulingType notificationStatus externalLink
    metrics { type unit value }
  }
}`;
const readResult = z.object({
  post: publishedIdentity.extend({
    notificationStatus: z.string().nullable(),
    externalLink: z.string().nullable(),
    metrics: z.array(z.object({ type: z.string(), unit: z.string(), value: z.number() })).nullable(),
  }),
});
type Metrics = Partial<Record<'views' | 'impressions' | 'clicks' | 'likes' | 'comments' | 'shares', number>>;
type Result = { status: 'scheduled' | 'published' | 'failed' | 'cancelled'; permalink: string; metrics: Metrics };

function permalink(channel: SocialChannel, raw: string | null) {
  if (!raw || raw.length > 2048) return '';
  try {
    const url = new URL(raw);
    const clean = url.origin + url.pathname;
    if (clean.length > 1000 || url.username || url.password || !permalinkAllowed(channel, clean)) return '';
    const video = url.searchParams.get('v');
    if (channel === 'youtube' && url.pathname === '/watch')
      return video && id.safeParse(video).success ? 'https://youtu.be/' + video : '';
    if (channel === 'facebook' && /^\/(?:watch\/?|\w+\.php)$/i.test(url.pathname)) return '';
    return clean;
  } catch {
    return '';
  }
}

export async function readBuffer(brand: Company, channel: SocialChannel, postId: string): Promise<Result> {
  const { key, channelId, service } = target(brand, channel);
  if (!id.safeParse(postId).success) throw unavailable();
  const result = readResult.safeParse(
    await request(key, { query: postQuery, variables: { input: { id: postId } } })
  );
  if (!result.success) throw unavailable();
  const p = result.data.post;
  if (
    p.id !== postId ||
    p.channelId !== channelId ||
    p.channelService !== service ||
    p.schedulingType !== 'automatic' ||
    p.notificationStatus !== null
  )
    throw unavailable();
  if (p.status !== 'sent') {
    // Deleted/missing posts and reminder notifications are not proof of delivery or cancellation.
    const status =
      p.status === 'scheduled' || p.status === 'sending'
        ? 'scheduled'
        : p.status === 'error'
          ? 'failed'
          : p.status === 'draft'
            ? 'cancelled'
            : null;
    if (!status) throw unavailable();
    return { status, permalink: '', metrics: {} };
  }
  const counts = new Map(
    (p.metrics || [])
      .filter((v) => v.unit === 'count' && Number.isSafeInteger(v.value) && v.value >= 0 && v.value <= 1e12)
      .map((v) => [v.type, v.value])
  );
  const metrics: Metrics = {};
  for (const type of ['views', 'impressions', 'clicks', 'comments', 'likes', 'shares'] as const) {
    // Facebook's likes are included in reactions. Never count them twice.
    const value =
      type === 'likes'
        ? (counts.get('reactions') ?? counts.get('likes'))
        : type === 'shares'
          ? (counts.get('shares') ?? counts.get('reposts'))
          : counts.get(type);
    if (value !== undefined) metrics[type] = value;
  }
  return { status: 'published', permalink: permalink(channel, p.externalLink), metrics };
}

// Read-only inventory for the dual-company administrator. No post data or
// credentials. Channel selection remains server-side and requires a separate mapping.
export async function inspectBuffer() {
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key || /\s/.test(key)) throw new BufferIssue('Clé Buffer manquante sur ce déploiement.');
  const label = z.string().max(250);
  const orgs = z.object({account:z.object({organizations:z.array(z.object({id,name:label})).max(12)})});
  const org = orgs.parse(await request(key, {query:'query { account { organizations { id name } } }'}));
  const result = await Promise.all(org.account.organizations.map(async organization => {
    const list = z.object({channels:z.array(z.object({
      id, name:label, service:z.string().max(60), organizationId:id, type:label,
      isDisconnected:z.boolean(), isLocked:z.boolean(), isQueuePaused:z.boolean(), allowedActions:z.array(label),
    })).max(150)});
    const data = list.parse(await request(key, {
      query:'query Inventory($input: ChannelsInput!) { channels(input:$input) { id name service organizationId type isDisconnected isLocked isQueuePaused allowedActions } }',
      variables:{input:{organizationId:organization.id}},
    }));
    return data.channels.map(c => {
      if (c.organizationId !== organization.id) throw unavailable();
      return {id:c.id,organization:organization.name,name:c.name,type:c.type,
        channel:c.service==='twitter'?'x':c.service,
        active:!c.isDisconnected && !c.isLocked && !c.isQueuePaused && c.allowedActions.includes('scheduleUpdates')};
    });
  }));
  return result.flat();
}

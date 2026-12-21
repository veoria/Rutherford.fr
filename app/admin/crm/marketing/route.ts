import { getAdminAccess } from '@/lib/admin-access';
import { sameSiteWrite } from '@/lib/admin-policy';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { crmScopes, crmArgs, deny, hosted, privateHeaders } from '@/lib/crm/access';
import { BufferIssue, inspectBuffer, bufferChannels, readBuffer, scheduleBuffer } from '@/lib/crm/buffer';
import { copyFor, permalinkAllowed } from '@/lib/crm/marketing-content';
import { claimed, lookup, marketingRequest, revenueByPost, socialPosts } from '@/lib/crm/marketing';
import { salesReport } from '@/lib/crm/sales';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: privateHeaders });

export async function POST(request: Request) {
  if (!hosted(request)) return deny(404);
  if (request.headers.get('x-crm-request') !== '1' || !sameSiteWrite(request.headers)) return deny();
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(415);
  if (Number(request.headers.get('content-length')) > 40000) return deny(413);
  try {
    const admin = await getAdminAccess();
    if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
    if ((await crmScopes(admin)).join('') !== 'RV') return deny();
    const raw = await request.text();
    if (raw.length > 40000) return deny(413);
    let parsed;
    try {
      parsed = marketingRequest.safeParse(JSON.parse(raw));
    } catch {
      return deny(400);
    }
    if (!parsed.success) return deny(400);
    const cmd = parsed.data;
    const { brand } = cmd;
    const client = createSupabaseAdminClient();
    const auth = crmArgs(admin);
    async function run(command: object) {
      const { data, error } = await client.rpc('admin_crm_marketing', { ...auth, request: { ...command, brand } });
      if (error) throw deny(503);
      if (!data) throw deny();
      if (data.conflict) throw deny(409);
      return data;
    }
    if (cmd.action === 'inspectBuffer') {
      const inventory = await inspectBuffer();
      if ((await crmScopes(admin)).join('') !== 'RV') return deny();
      return json({inventory});
    }
    const channels = bufferChannels(brand);
    if (cmd.action === 'list') {
      const posts = socialPosts.parse(await run(cmd));
      let sales = null;
      if (brand === 'R' && posts.some((p) => p.deals.length)) {
        const { data, error } = await client.rpc('admin_crm_sales', auth);
        const snapshot = salesReport.safeParse(data);
        if (!error && snapshot.success) sales = revenueByPost(posts, snapshot.data);
      }
      if ((await crmScopes(admin)).join('') !== 'RV') return deny();
      return json({
        brand,
        channels,
        posts: posts.map((p, i) => ({
          ...p,
          ...(sales?.[i] ?? { orders: null, revenue: null }),
          conversions: brand === 'R' && p.track ? p.conversions : null,
        })),
      });
    }
    if (cmd.action === 'record' && !permalinkAllowed(cmd.channel, cmd.permalink)) return deny(400);
    if (cmd.action === 'refresh') {
      const post = lookup.parse(await run({ ...cmd, action: 'lookup' }));
      const info = await readBuffer(brand, post.channel, post.providerId);
      return json(await run({ ...cmd, action: 'sync', ...info }));
    }
    if (cmd.action !== 'schedule') return json(await run(cmd));
    if (!channels.length) return deny(412);

    // No browser-provided caption, media, date or channel on a dispatch.
    // claim compares revision and commits before contacting Buffer.
    const post = claimed.parse(await run({ ...cmd, action: 'claim' }));
    const settle = { action: 'settle', id: cmd.id, revision: post.revision };
    try {
      if (!post.scheduledAt || !channels.includes(post.channel))
        throw new BufferIssue('Ce réseau n’est pas configuré.');
      const receipt = await scheduleBuffer(brand, {
        title: post.title,
        channel: post.channel,
        text: copyFor(brand, cmd.id, post),
        scheduledAt: post.scheduledAt,
        mediaUrl: post.mediaUrl,
      });
      return json(await run({ ...settle, status: 'scheduled', providerId: receipt.id }));
    } catch (e) {
      if (e instanceof BufferIssue && !e.uncertain) {
        await run({ ...settle, status: 'failed' });
        throw e;
      }
      // A lost receipt, database error or expiring session is not a failed delivery.
      return json({ message: 'Envoi à vérifier dans Buffer. Ne programme pas une seconde fois.' }, 502);
    }
  } catch (e) {
    if (e instanceof Response) return e;
    if (e instanceof BufferIssue) return json({ message: e.message }, 502);
    return deny(503);
  }
}

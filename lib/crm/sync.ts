import { timingSafeEqual } from 'node:crypto';
import { type CatalogSource, readProducts } from './catalog';
import { refresh, type Baseline } from './refresh';

export function acceptsCron(request: Request, env = process.env) {
  const secret = env.CRON_SECRET;
  if (env.VERCEL_ENV !== 'production' || !secret?.trim() || request.method !== 'GET') return false;
  const actual = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

type Rpc = (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
export async function sync(rpc: Rpc, token: string, sources: CatalogSource[], call = fetch) {
  async function run(job: string, load: (parts: Baseline[]) => Promise<unknown>) {
    let ticket: string | undefined;
    let stage = 'claim';
    try {
      const claimed = await rpc('crm_sync_claim', { job });
      if (claimed.error) throw Error();
      if (claimed.data === null) return true;
      const claim = claimed.data as { ticket: string; parts: Baseline[] };
      if (!claim.ticket) throw Error();
      ticket = claim.ticket;
      stage = 'read';
      const payload = await load(claim.parts);
      stage = 'commit';
      const saved = await rpc('crm_sync_finish', { job, ticket, payload });
      if (saved.error || saved.data !== true) throw Error();
      return true;
    } catch (e) {
      // Only local, bounded diagnostics. Never log upstream bodies, identities or URLs.
      const message = e instanceof Error ? e.message : '';
      const safe =
        /^(Pipedrive (pipelines|deals|dealFields|organizations) \d{3}|Pennylane \d{3}|Missing configuration|Pipedrive field map changed|Pipeline mapping changed|Inconsistent Pipedrive row|Incomplete Pipedrive projection|Missing organizations|Company mismatch|Organization scope mismatch|Bad Pipedrive response)$/.test(
          message,
        );
      console.error('CRM scheduled update failed', job, stage, safe ? message : '');
      if (ticket) {
        try {
          await rpc('crm_sync_finish', { job, ticket, payload: null });
        } catch {
          /* lease expires */
        }
      }
      return false;
    }
  }
  const results = await Promise.all([
    run('pipedrive', (parts) => {
      if (
        parts?.map((p) => p.company).join('') !== 'RV' ||
        parts.some((p) => !Number.isSafeInteger(p.count) || p.count < 1 || !Date.parse(p.as_of))
      )
        throw Error('Invalid baseline');
      return refresh(parts, token, call);
    }),
    ...sources.map((source) => run('products_' + source.company, () => readProducts(source, call))),
  ]);
  return results.every(Boolean);
}

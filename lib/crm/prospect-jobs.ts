import { z } from 'zod';
import { agentSettings, runProspectAgents } from './prospect-agents';
import type { Company } from './model';

type Query = (request: Record<string, unknown>) => Promise<unknown>;
const batch = z.array(z.strictObject({
  lease: z.uuid(), channel: z.enum(['invite','linkedin','call','email']),
  body: z.string().min(1).max(3000), step: z.number().int().min(0).max(7),
  language: z.string().max(360), country: z.string().max(360), job: z.string().max(360),
})).max(4).refine(rows => new Set(rows.map(r => r.lease)).size === rows.length);
const answer = z.strictObject({ ok: z.boolean() });

// One lease per contact/step, no database transaction held during generation.
// The provider never receives database identifiers, tokens or contact records.
export async function prepareProspects(query: Query, brand: Company, signal: AbortSignal) {
  const settings = agentSettings(brand);
  if (!settings) return true;
  const items = batch.parse(await query({ action: 'collect', brand, limit: 4 }));
  let ok = true;
  // Two simultaneous requests per company. The DB counts attempts, even on timeout.
  for (let start = 0; start < items.length; start += 2) {
    const results = await Promise.allSettled(items.slice(start, start + 2).map(async ({ lease, ...task }) => {
      let result = null;
      try {
        signal.throwIfAborted();
        result = await runProspectAgents(settings, task, signal);
      } catch {
        // Release this job, without leaking any raw provider response to logs.
      }
      const saved = answer.parse(await query({ action: 'finish', brand, lease, result }));
      return result !== null && saved.ok;
    }));
    if (results.some(r => r.status !== 'fulfilled' || !r.value)) ok = false;
  }
  return ok;
}

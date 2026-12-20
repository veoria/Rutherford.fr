import { createSupabaseAdminClient } from '../supabase/server';
import { history } from './history';
import { buildDay, forAgent } from './briefing';
import type { Company } from './model';
import type { DayItem } from './day-rules';

export async function agentMcp(
  actor: string,
  sid: string,
  brand: Company,
  agent: DayItem['agent'],
  deal?: number,
): Promise<Record<string, unknown>> {
  const client = createSupabaseAdminClient();
  const context = { actor_id: actor, session_id: sid };
  const { data, error } = await client.rpc('admin_crm_day', {
    ...context,
    request: { brand, action: 'list' },
  });
  if (error || !data) throw Error('Unavailable');
  const day = buildDay(brand, data, brand === 'R' ? await history() : new Map());
  const { data: scopes, error: denied } = await client.rpc('admin_crm_scope', context);
  if (denied || !Array.isArray(scopes) || !scopes.includes(brand)) throw Error('Expired');
  return forAgent(day, brand, agent, deal);
}

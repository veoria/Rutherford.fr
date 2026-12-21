import { createSupabaseAdminClient } from '../supabase/server';
import type { Partner, ReviewRow } from '../reseller-activity';

export type RecordData = Record<string, unknown>;
// Never pass a request body to this function. op and security context come from the server.
export async function rpc(group: 'access' | 'tool', op: string, values: RecordData) {
  const { data, error } = await createSupabaseAdminClient().rpc('admin_mcp_' + group, {
    op,
    args: values,
  });
  if (error) throw new Error('MCP unavailable');
  return data as RecordData | null;
}
export type Store = typeof rpc;
export const teamRpc: Store = async (group, op, values) => {
  const { data, error } = await createSupabaseAdminClient().rpc('team_mcp_' + group, { op, args: values });
  if (error) throw new Error('Team connector unavailable');
  return data as RecordData | null;
};
export type Actor = { actor: string; sid: string };
export type Grant = Actor & { link: string; digest: string };

// Dedicated restricted view. Never fall back to the full web admin projection.
export async function activityReview() {
  const db = createSupabaseAdminClient();
  const rows: (ReviewRow & { snapshot: string })[] = [];
  const partners: Partner[] = [];
  for (;;) {
    let query = db
      .from('admin_mcp_activity')
      .select(
        'key,ref,company,country,machine,validated,won,ticket,eligibility,source,snapshot,version,org_id,excluded,gid,domain,press,po'
      )
      .order('key')
      .limit(500);
    if (rows.length) query = query.gt('key', rows[rows.length - 1].key);
    const { data, error } = await query;
    if (error) throw new Error('History unavailable');
    rows.push(...data);
    if (data.length < 500) break;
  }
  for (;;) {
    let query = db.from('organizations').select('id,name,country').eq('type', 'reseller').order('id').limit(500);
    if (partners.length) query = query.gt('id', partners[partners.length - 1].id);
    const { data, error } = await query;
    if (error) throw new Error('Resellers unavailable');
    partners.push(...data);
    if (data.length < 500) break;
  }
  partners.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return { rows, partners, asOf: rows.reduce((max, r) => (r.snapshot > max ? r.snapshot : max), '') };
}

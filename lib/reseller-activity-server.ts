import { createSupabaseAdminClient } from '@/lib/supabase/server';
import type { Activity, ReviewRow } from './reseller-activity';
import type { ReportData } from '@/components/reseller-report';

const fields = 'key,ref,company,country,machine,validated,won,po,ticket,eligibility,source,snapshot';

async function readHistory(scope: { org: string } | { admin: true }) {
  const db = createSupabaseAdminClient();
  const result: (ReviewRow & { snapshot: string })[] = [];
  // Stable keyset pagination: the initial backfill already exceeds Supabase's 1k cap.
  for (;;) {
    let query = db
      .from('reseller_activity')
      .select('admin' in scope ? fields + ',version,gid,domain,org_id,excluded' : fields);
    if ('org' in scope) query = query.eq('org_id', scope.org).eq('excluded', false);
    if (result.length) query = query.gt('key', result[result.length - 1].key);
    const { data, error } = await query.order('key').limit(500);
    if (error) throw Error('History unavailable');
    if (!data.length) break;
    result.push(...(data as unknown as typeof result));
    if (data.length < 500) break;
  }
  return { rows: result, asOf: result.reduce((max, r) => (r.snapshot > max ? r.snapshot : max), '') };
}

// Both the account and its admin preview pass the server-derived user id.
// Never take an org id from a query parameter or use the submitter domain as authority.
export async function resellerReport(userId: string): Promise<ReportData | null> {
  try {
    const db = createSupabaseAdminClient();
    const { data: p } = await db
      .from('profiles')
      .select('organization_id')
      .eq('id', userId)
      .eq('account_type', 'reseller')
      .maybeSingle();
    if (!p?.organization_id) return null;
    const [{ data: org }, { data: member }] = await Promise.all([
      db
        .from('organizations')
        .select('id,name')
        .eq('id', p.organization_id)
        .eq('type', 'reseller')
        .maybeSingle(),
      db
        .from('organization_members')
        .select('user_id')
        .eq('user_id', userId)
        .eq('org_id', p.organization_id)
        .eq('status', 'active')
        .maybeSingle(),
    ]);
    if (!org || !member) return null;
    const { rows, asOf } = await readHistory({ org: org.id });
    if (!rows.length) return null;
    return {
      name: org.name,
      asOf,
      rows: rows.map(
        ({ ref, company, country, machine, validated, won, po, ticket, eligibility, source }): Activity => ({
          ref,
          company,
          country,
          machine,
          validated,
          won,
          po,
          ticket,
          eligibility,
          source,
        })
      ),
    };
  } catch {
    console.warn('Reseller history unavailable');
    return null;
  }
}

// Called only after the back-office access check.
export async function activityReview() {
  const [history, partners] = await Promise.all([
    readHistory({ admin: true }),
    createSupabaseAdminClient()
      .from('organizations')
      .select('id,name,country')
      .eq('type', 'reseller')
      .order('name'),
  ]);
  if (partners.error) throw Error('Resellers unavailable');
  return { ...history, partners: partners.data };
}

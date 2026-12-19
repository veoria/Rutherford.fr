import { createSupabaseAdminClient } from '@/lib/supabase/server';
import type { Activity } from './model';
export async function history() {
  const db = createSupabaseAdminClient();
  const records = new Map<number, Activity>();
  for (let i = 0; ; i += 500) {
    const { data, error } = await db
      .from('reseller_activity')
      .select('ref,company,country,machine,press,validated,eligibility,source')
      .eq('excluded', false)
      .not('ref', 'is', null)
      .order('key')
      .range(i, i + 499);
    if (error) throw Error('Technical history unavailable');
    for (const r of data) records.set(r.ref, r);
    if (data.length < 500) break;
  }
  for (let i = 0; ; i += 500) {
    const { data, error } = await db
      .from('console_validations')
      .select('pipedrive_deal_id,company,country,machine,status,created_at,deleted_at')
      .not('pipedrive_deal_id', 'is', null)
      .order('created_at')
      .order('id')
      .range(i, i + 499);
    if (error) throw Error('Console history unavailable');
    for (const r of data) {
      const ref = Number(r.pipedrive_deal_id);
      if (r.deleted_at) {
        records.delete(ref);
        continue;
      }
      const previous = records.get(ref);
      records.set(ref, {
        ref,
        ...previous,
        company: r.company || previous?.company,
        country: r.country || previous?.country,
        machine: r.machine || previous?.machine,
        validated: r.created_at.slice(0, 10),
        eligibility:
          r.status === 'can_be_connected' ? 'eligible' : r.status === 'rejected' ? 'rejected' : 'review',
      });
    }
    if (data.length < 500) break;
  }
  return records;
}

import { z } from 'zod';
import type { createSupabaseAdminClient } from '../supabase/server';
import type { Company } from './model';

// Never replace a scheduled or uncertain delivery with a manual send button.
// This check remains active even when the global sender has been suspended.
export async function automatedCampaigns(db: ReturnType<typeof createSupabaseAdminClient>, brand: Company, ids: string[]) {
  const campaigns = Array.from(new Set(ids));
  if (brand !== 'R' || !campaigns.length) return new Set<string>();
  const { data, error } = await db.rpc('crm_automated_campaigns', { request:{ brand, campaigns } });
  if (error) throw Error('Automation unavailable');
  const managed = z.array(z.uuid()).max(campaigns.length).parse(data);
  if (managed.some(id => !campaigns.includes(id))) throw Error('Unexpected campaign');
  return new Set(managed);
}

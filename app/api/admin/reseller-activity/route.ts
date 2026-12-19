import { NextResponse } from 'next/server';
import { requireAdminWrite } from '@/lib/admin-access';
import { recordAudit } from '@/lib/admin-audit';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const fail = (status: number) => NextResponse.json({ ok: false }, { status });

export async function POST(request: Request) {
  const gate = await requireAdminWrite();
  if (!gate.ok) return fail(gate.status);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail(415);
  const input = await request.json().catch(() => null);
  if (
    !input ||
    typeof input.key !== 'string' ||
    !/^(deal|cv|ticket):\d+$/.test(input.key) ||
    !Number.isSafeInteger(input.version) ||
    input.version < 0 ||
    typeof input.excluded !== 'boolean'
  )
    return fail(400);
  const { key, org_id, excluded, version } = input;
  const db = createSupabaseAdminClient();
  if (org_id !== null) {
    if (excluded || typeof org_id !== 'string' || !/^[a-f0-9-]{36}$/i.test(org_id)) return fail(400);
    const { data } = await db
      .from('organizations')
      .select('id')
      .eq('type', 'reseller')
      .eq('id', org_id)
      .maybeSingle();
    if (!data) return fail(400);
  }
  const { data: before } = await db
    .from('reseller_activity')
    .select('org_id,excluded')
    .eq('key', key)
    .eq('version', version)
    .maybeSingle();
  if (!before) return fail(409);
  const { data, error } = await db
    .from('reseller_activity')
    .update({
      org_id,
      excluded,
      version: version + 1,
      reviewed_by: gate.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('key', key)
    .eq('version', version)
    .select('key')
    .maybeSingle();
  if (error) return fail(500);
  if (!data) return fail(409);
  await recordAudit({
    actorId: gate.userId,
    action: 'reseller.activity',
    targetType: 'organization',
    targetId: org_id || before.org_id,
    summary: 'Attribution revendeur · ' + key,
    metadata: { key, before, org_id, excluded },
  });
  return NextResponse.json({ ok: true });
}

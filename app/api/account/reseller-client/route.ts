import { NextResponse } from 'next/server';
import { activeReseller } from '@/lib/reseller-activity-server';
import { readClientFile, clientKey } from '@/lib/reseller-activity';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server';

const fail = (status: number) => NextResponse.json({ ok: false }, { status });
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail(415);
  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  if (!user) return fail(401);
  const org = await activeReseller(user.id);
  if (!org) return fail(403);
  const file = readClientFile(await request.json().catch(() => null));
  if (!file) return fail(400);
  const row = {
    ...file,
    org_id: org.id,
    client_key: clientKey(file),
    updated_by: user.id,
    updated_at: new Date().toISOString(),
    version: file.version + 1,
  };
  const table = createSupabaseAdminClient().from('reseller_client_files');
  const query =
    file.version === 0
      ? table.insert(row)
      : table.update(row).eq('org_id', org.id).eq('client_key', row.client_key).eq('version', file.version);
  const { data, error } = await query.select('version').maybeSingle();
  if (error) return fail(error.code === '23505' ? 409 : 500);
  if (!data) return fail(409);
  return NextResponse.json({ version: data.version });
}

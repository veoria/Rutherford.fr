import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { acceptsCron, sync } from '@/lib/crm/sync';
import { catalogSources } from '@/lib/crm/catalog';

export const dynamic = 'force-dynamic';
export const maxDuration = 90;

function empty(status: number) {
  return new Response(null, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
}

// No request body or query parameters can select a source, scope, user or URL.
export async function GET(request: Request) {
  if (!acceptsCron(request)) return empty(401);
  try {
    const db = createSupabaseAdminClient();
    const ok = await sync(
      (name, args) => db.rpc(name, args),
      process.env.PIPEDRIVE_API_TOKEN || '',
      catalogSources(),
    );
    return empty(ok ? 204 : 503);
  } catch {
    return empty(503);
  }
}

import { getAdminAccess } from '@/lib/admin-access';
import { crmScopes, deny, hosted } from '@/lib/crm/access';
import { teamShell } from '@/lib/crm/team-shell';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  if (!hosted(request)) return deny(404);
  const admin = await getAdminAccess();
  if (!admin.ok) return deny(admin.reason === 'unauthenticated' ? 401 : 403);
  if (!admin.canManage || (await crmScopes(admin)).length !== 2) return deny();
  return teamShell('preview');
}

import type { NextRequest } from 'next/server';
import { getAdminAccess } from '@/lib/admin-access';
import { browserPage } from '@/lib/mcp/browser';
import { teamRpc } from '@/lib/mcp/store';

export const dynamic = 'force-dynamic';
export const GET = (request: NextRequest) => browserPage(request, 'admin', getAdminAccess, teamRpc, true);
export const POST = GET;

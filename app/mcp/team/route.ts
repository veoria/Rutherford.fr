import { serveTeam } from '@/lib/mcp/team-server';
import { teamRpc } from '@/lib/mcp/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const POST = (request: Request) => serveTeam(request, teamRpc);
export const GET = POST;

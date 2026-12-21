import { tokenRequest } from '@/lib/mcp/oauth';
import { teamAuth } from '@/lib/mcp/config';
import { teamRpc } from '@/lib/mcp/store';

export const POST = (request: Request) => tokenRequest(request, teamRpc, false, teamAuth);

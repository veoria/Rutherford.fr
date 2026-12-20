import { tokenRequest } from '@/lib/mcp/oauth';
import { rpc } from '@/lib/mcp/store';

export const POST = (request: Request) => tokenRequest(request, rpc, true);

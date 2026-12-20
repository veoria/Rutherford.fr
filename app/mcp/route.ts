import { serve } from '@/lib/mcp/server';
import { rpc, activityReview } from '@/lib/mcp/store';
import { agentMcp } from '@/lib/crm/agent-mcp';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const POST = (request: Request) => serve(request, rpc, activityReview, agentMcp);
export const GET = POST;

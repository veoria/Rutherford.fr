import { metadata, resourceInfo } from '@/lib/mcp/config';

export const dynamic = 'force-dynamic';
export const GET = (request: Request) => metadata(request, resourceInfo);

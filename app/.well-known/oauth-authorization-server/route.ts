import { metadata, issuerInfo } from '@/lib/mcp/config';

export const dynamic = 'force-dynamic';
export const GET = (request: Request) => metadata(request, issuerInfo);

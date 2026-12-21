import { teamApi } from '@/lib/crm/team-api';

export const dynamic = 'force-dynamic';
export const POST = (request: Request) => teamApi(request, 'preview');

import type { Metadata } from 'next';
import { SEO_COPY, localizedMetadata } from '@/lib/seo';
import { notFound } from 'next/navigation';
import { ACADEMY_ENABLED } from '@/lib/features';
import { AcademyPage } from '@/components/academy-page';

export async function generateMetadata(): Promise<Metadata> {
  return localizedMetadata({
    path: '/academy',
    title: SEO_COPY.academy.title,
    description: SEO_COPY.academy.description,
    // The Academy catalogue is English-only for now: no hreflang for /fr, /de…
    locales: ['en'],
  });
}

export const dynamic = 'force-dynamic';

export default function AcademyRoute() {
  if (!ACADEMY_ENABLED) notFound();
  return <AcademyPage />;
}

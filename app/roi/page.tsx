import type { Metadata } from 'next';
import { SEO_COPY, localizedMetadata } from '@/lib/seo';
import { RoiPage } from '@/components/roi-page';

export async function generateMetadata(): Promise<Metadata> {
  return localizedMetadata({
    path: '/roi',
    title: SEO_COPY.roi.title,
    description: SEO_COPY.roi.description,
  });
}

export default function RoiRoute() {
  return <RoiPage />;
}

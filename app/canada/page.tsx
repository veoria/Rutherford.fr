import type { Metadata } from 'next';
import { OG_IMAGE } from '@/lib/seo';
import { NorthAmericaPage } from '@/components/north-america-page';
import { REGIONS } from '@/data/regions';

const region = REGIONS['canada'];

// colorloop.ai has no Canada page, so this page is its own canonical on
// rutherford.fr (and is listed in the rutherford.fr sitemap).
const CANONICAL = `https://rutherford.fr/${region.slug}`;

export const metadata: Metadata = {
  title: region.metaTitle,
  description: region.metaDescription,
  keywords: region.keywords,
  alternates: { canonical: CANONICAL },
  openGraph: {
    title: region.metaTitle,
    description: region.metaDescription,
    url: CANONICAL,
    type: 'website',
    images: [OG_IMAGE],
  },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Rutherford',
  url: CANONICAL,
  description:
    'Closed-loop color control and CIP3/CIP4 ink presetting for offset printers in Canada. G7-anchored, retrofit to all press brands, support in English and French.',
  areaServed: ['Canada', 'United States'],
  knowsAbout: ['closed-loop color control', 'G7 calibration', 'CIP3 ink presetting', 'offset printing'],
};

export default function CanadaRoute() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <NorthAmericaPage country="canada" />
    </>
  );
}

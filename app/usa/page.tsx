import type { Metadata } from 'next';
import { OG_IMAGE } from '@/lib/seo';
import { NorthAmericaPage } from '@/components/north-america-page';
import { REGIONS } from '@/data/regions';

const region = REGIONS['usa'];

// US market SEO consolidates on colorloop.ai, the official ColorLoop site
// (Hugues, 14 Dec 2026): its United States page is the matching page.
const CANONICAL = 'https://colorloop.ai/united-states';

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

// Organization markup for US search. Product-focused: no company-history
// storytelling (Rutherford.fr is the France/Europe entity, distinct from
// the historical US company of the same name).
const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Rutherford',
  url: CANONICAL,
  description:
    'Closed-loop color control and CIP3/CIP4 ink presetting for offset printers in the United States. G7-anchored, retrofit to all press brands, working with the IntelliTrax2 and MeasureColor measurement printers already own.',
  areaServed: ['United States', 'Canada'],
  knowsAbout: ['closed-loop color control', 'G7 calibration', 'CIP3 ink presetting', 'offset printing'],
};

export default function UsaRoute() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <NorthAmericaPage country="usa" />
    </>
  );
}

import type { Metadata } from 'next';
import { ALL_LOCALES, localizedMetadata, requestLocale, type Localized } from '@/lib/seo';
import { ColorConnectPage } from '@/components/colorconnect-page';
import { COLORCONNECT_COPY } from '@/data/colorconnect-copy';

const byLocale = (key: 'metaTitle' | 'metaDescription') =>
  Object.fromEntries(ALL_LOCALES.map((l) => [l, COLORCONNECT_COPY[l][key]])) as Localized;

export function generateMetadata(): Metadata {
  return localizedMetadata({
    path: '/colorconnect',
    title: byLocale('metaTitle'),
    description: byLocale('metaDescription'),
    image: { url: '/images/colorconnect/og-colorconnect.jpg', alt: COLORCONNECT_COPY[requestLocale()].ogAlt },
  });
}

export default function ColorConnectRoute() {
  return <ColorConnectPage />;
}

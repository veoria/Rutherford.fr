import type { Metadata } from 'next';
import { localizedMetadata } from '@/lib/seo';
import { ColorConnectPage } from '@/components/colorconnect-page';

export function generateMetadata(): Metadata {
  return localizedMetadata({
    path: '/colorconnect',
    title: 'ColorConnect | Your whole print shop on one screen',
    description:
      'The print shop portal for offset and flexo pressrooms: jobs prepared from your prepress files, every press live on one screen, color history from ColorLoop presses, PPWR and DPP evidence from your own jobs.',
    image: { url: '/images/colorconnect/og-colorconnect.jpg', alt: 'ColorConnect on an iMac: your whole print shop on one screen' },
    // The page exists in English only: no hreflang for /fr, /de…, which canonicalize to /colorconnect.
    locales: ['en'],
  });
}

export default function ColorConnectRoute() {
  return <ColorConnectPage />;
}

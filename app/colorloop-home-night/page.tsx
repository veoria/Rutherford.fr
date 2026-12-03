import type { Metadata } from 'next';
import { ColorLoopHome } from '@/components/colorloop-home';
import { inter } from '@/lib/fonts';

// The same page on the night ground, for comparison with /colorloop-home (light since 4 Nov 2026).
// Inter is hosted by the site (lib/fonts.ts), no longer fetched from Google Fonts at build time.

export const metadata: Metadata = {
  title: 'Rutherford.fr | ColorLoop home, night (preview)',
  robots: { index: false, follow: false },
};

export default function ColorLoopHomeNightPage() {
  return (
    <div className={inter.variable}>
      <ColorLoopHome tone="night" />
    </div>
  );
}

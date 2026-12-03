import type { Metadata } from 'next';
import { ColorLoopHome } from '@/components/colorloop-home';
import { inter } from '@/lib/fonts';

// ColorLoop's own text face, so the page reads as colorloop.ai's world.
// Inter is hosted by the site (lib/fonts.ts), no longer fetched from Google Fonts at build time.

export const metadata: Metadata = {
  title: 'Rutherford.fr | ColorLoop home (preview)',
  robots: { index: false, follow: false },
};

export default function ColorLoopHomePage() {
  return (
    <div className={inter.variable}>
      <ColorLoopHome />
    </div>
  );
}

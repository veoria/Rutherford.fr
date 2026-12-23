import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { LanguageProvider, type SiteLocale } from '@/components/language-provider';
import { GoogleAnalytics } from '@/components/google-analytics';
import { PostHogAnalytics } from '@/components/posthog-analytics';
import { CookieConsent } from '@/components/cookie-consent';
import { AttributionCapture } from '@/components/attribution-capture';
import { LinkedInInsight } from '@/components/linkedin-insight';
import { Analytics } from '@vercel/analytics/next';
import { BASE, OG_IMAGE, SEO_COPY, localizedMetadata } from '@/lib/seo';
import './globals.css';
// import './brutalism.css'; // disabled, v1 design

const PREFIX_LOCALES = ['fr', 'de', 'it', 'es', 'pt', 'zh', 'th'];

// Default metadata (home page and any page without its own): localized title
// and description, self canonical and hreflang derived from the request URL.
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const pathname = h.get('x-pathname') || '/';
  const seg = pathname.split('/')[1];
  const basePath = PREFIX_LOCALES.includes(seg) ? pathname.slice(seg.length + 1) || '/' : pathname;
  const noindex = ['/account', '/admin', '/api', '/dev'].some((p) => basePath === p || basePath.startsWith(`${p}/`));

  // The home shares its ColorLoop card, every other page the Rutherford.fr logo
  // (OG_IMAGE, Hugues 21/12/2026). On a Vercel preview the home image comes from
  // the preview itself, so the URL is absolute.
  const previewOrigin =
    process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '';
  const image =
    basePath === '/'
      ? { url: `${previewOrigin}/images/og-colorloop-home-v4.png`, alt: 'ColorLoop | Rutherford customer? Switch to ColorLoop. 3 months free.' }
      : OG_IMAGE;

  const metadata = await localizedMetadata({
    path: basePath,
    title: SEO_COPY.home.title,
    description: SEO_COPY.home.description,
    image,
  });
  return {
    metadataBase: new URL(BASE),
    ...metadata,
    ...(noindex ? { alternates: undefined, robots: { index: false, follow: false } } : {}),
  };
}

// Organization graph. sameAs lists only Rutherford's own profiles; the sister
// properties (ColorLoop, Veoria) are related through brand and parentOrganization
// rather than sameAs, which would claim they are the same entity.
const ORG_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://rutherford.fr/#organization',
  name: 'Rutherford.fr',
  url: 'https://rutherford.fr',
  logo: {
    '@type': 'ImageObject',
    url: 'https://rutherford.fr/images/rutherford-logo-black.png',
  },
  description:
    'European specialist in closed-loop color management for offset and flexo printing: ColorLoop software, console validation and press retrofits. 25+ years of operation, customers in 30+ countries, 1,000+ systems deployed.',
  email: 'contact@rutherford.fr',
  areaServed: 'Worldwide',
  knowsAbout: ['closed-loop color control', 'color management', 'offset printing', 'flexo printing', 'makeready', 'CIP3 ink presetting'],
  brand: {
    '@type': 'Brand',
    name: 'ColorLoop',
    url: 'https://colorloop.ai/',
  },
  parentOrganization: {
    '@type': 'Organization',
    name: 'VEORIA',
    url: 'https://veoria.com',
  },
  sameAs: [
    'https://www.linkedin.com/company/rutherfordfr',
    'https://www.instagram.com/rutherfordgraphic/',
    'https://www.youtube.com/channel/UChiClIodg9rbuTDnInE4GmQ',
    'https://www.tiktok.com/@rutherfordgraphic',
  ],
};

const WEBSITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': 'https://rutherford.fr/#website',
  name: 'Rutherford.fr',
  url: 'https://rutherford.fr',
  publisher: { '@id': 'https://rutherford.fr/#organization' },
  inLanguage: ['en', 'fr', 'de', 'it', 'es', 'pt', 'zh', 'th'],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const request = await headers();
  const locale = (request.get('x-site-locale') as SiteLocale) || 'en';
  const pathname = request.get('x-pathname') || '/';
  const privateArea = /^\/(?:[a-z]{2}\/)?(?:admin|account)(?:\/|$)/.test(pathname);

  return (
    <html lang={locale}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSON_LD) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD) }} />
        <LanguageProvider initialLocale={locale}>
          {children}
          <CookieConsent />
        </LanguageProvider>
        {!privateArea && (
          <>
            <AttributionCapture />
            <GoogleAnalytics />
            <PostHogAnalytics />
            <LinkedInInsight />
            <Analytics />
          </>
        )}
      </body>
    </html>
  );
}

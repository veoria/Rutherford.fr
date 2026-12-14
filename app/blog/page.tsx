import type { Metadata } from 'next';
import { SEO_COPY, localizedMetadata } from '@/lib/seo';
import { BlogIndexPage } from '@/components/blog-index-page';
import { getArticleCards } from '@/lib/blog';

export function generateMetadata(): Metadata {
  return localizedMetadata({
    path: '/blog',
    title: SEO_COPY.blog.title,
    description: SEO_COPY.blog.description,
    // The page-level openGraph replaces the layout's, so the share image is set here.
    image: { url: '/images/og-home.png', alt: 'Rutherford.fr | Closed-loop color control' },
  });
}

export default function BlogPage() {
  // Card fields only (title, excerpt, image, category, date, per-locale title and
  // excerpt): the full bodies stay on the server, the page used to ship ~1.25 MB of them.
  return <BlogIndexPage articles={getArticleCards()} />;
}

import type { Metadata } from 'next';
import { SEO_COPY, localizedMetadata } from '@/lib/seo';
import { BlogIndexPage } from '@/components/blog-index-page';
import { getArticleCards } from '@/lib/blog';

export async function generateMetadata(): Promise<Metadata> {
  return localizedMetadata({
    path: '/blog',
    title: SEO_COPY.blog.title,
    description: SEO_COPY.blog.description,
  });
}

export default function BlogPage() {
  // Card fields only (title, excerpt, image, category, date, per-locale title and
  // excerpt): the full bodies stay on the server, the page used to ship ~1.25 MB of them.
  return <BlogIndexPage articles={getArticleCards()} />;
}

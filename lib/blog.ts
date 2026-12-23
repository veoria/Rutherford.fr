import articles from '@/data/blog-articles.json';

export type BlogBody = Array<
  | { type: 'h2' | 'h3' | 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'figure'; src: string; alt?: string; caption?: string }
>;

/** Per-locale translation of an article's text (title/lead/excerpt/body). Falls back to EN. */
export type ArticleTranslation = {
  title?: string;
  excerpt?: string;
  lead?: string;
  body?: BlogBody;
};

export type BlogArticle = {
  slug: string;
  title: string;
  excerpt: string;
  lead: string;
  image: string;
  /**
   * Photos that open a part of the article: each one sits just before the
   * h2 at `beforeH2` (counted from 1), in every language, so the validated
   * text of the body never has to be touched to place a picture.
   */
  visuals?: Array<{
    beforeH2: number;
    src: string;
    alt: Partial<Record<'en' | 'fr' | 'de' | 'it' | 'es' | 'pt', string>>;
  }>;
  publishedAt?: string;
  paragraphs: string[];
  /**
   * Optional structured editorial body (headings, subheadings, bullet lists).
   * When present, the article page renders this instead of the flat
   * `paragraphs`, for a magazine-style layout. `paragraphs` stays as the
   * fallback / SEO summary for articles that don't define a body.
   */
  body?: BlogBody;
  /** Translations keyed by locale (de/fr/it/es). Missing fields fall back to the English base. */
  i18n?: Record<string, ArticleTranslation>;
  originalUrl: string;
  category: string;
  /**
   * Optional override for the article's destination URL. When set, the blog
   * index card routes to this URL instead of /blog/<slug>. Use for teaser
   * articles that should land users on a dedicated page (e.g. /offset360).
   */
  href?: string;
  sources?: Array<{
    label: string;
    href: string;
  }>;
};

// Articles carried over from the previous site have no known publication date:
// they keep publishedAt undefined rather than an invented one, so the sitemap,
// the BlogPosting schema and the index only show real dates. The JSON order
// (newest first) drives the listing.
const blogArticles = articles as BlogArticle[];

export function getAllArticles(): BlogArticle[] {
  return blogArticles;
}

/** What a blog index card needs: no bodies, so the /blog page ships light. */
export type BlogCard = Pick<BlogArticle, 'slug' | 'title' | 'excerpt' | 'image' | 'publishedAt' | 'category' | 'href'> & {
  /** translated: the full article body exists in that locale. */
  i18n?: Record<string, { title?: string; excerpt?: string; translated?: boolean }>;
};

export function getArticleCards(): BlogCard[] {
  return blogArticles.map((a) => {
    const i18n = a.i18n
      ? Object.fromEntries(Object.entries(a.i18n).map(([locale, t]) => [locale, { title: t?.title, excerpt: t?.excerpt, ...(t?.body?.length ? { translated: true } : {}) }]))
      : undefined;
    return {
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      image: a.image,
      category: a.category,
      ...(a.publishedAt ? { publishedAt: a.publishedAt } : {}),
      ...(a.href ? { href: a.href } : {}),
      ...(i18n ? { i18n } : {}),
    };
  });
}

export function getArticleBySlug(slug: string): BlogArticle | undefined {
  return blogArticles.find((article) => article.slug === slug);
}

/** Locales with a real translation of the article (English base always counts). */
export function articleLocales(article: BlogArticle): Array<'en' | 'fr' | 'de' | 'it' | 'es' | 'pt'> {
  // A locale counts as translated only when the article body is too: a page
  // with a translated title over an English body is not a translation.
  const translated = Object.entries(article.i18n ?? {})
    .filter(([, t]) => Boolean(t?.title) && Boolean(t?.body?.length))
    .map(([locale]) => locale) as Array<'fr' | 'de' | 'it' | 'es' | 'pt'>;
  return ['en', ...translated];
}

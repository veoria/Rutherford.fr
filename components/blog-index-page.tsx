'use client';
import { useMemo, useState } from 'react';
import BLOG_COPY from '@/data/home/blog-preview-section.json';
import { localizeHref } from '@/lib/home-links';
import { categoryLabel } from '@/lib/blog-categories';
import { SiteFooter } from '@/components/site-footer';
import { useLanguage, type SiteLocale } from '@/components/language-provider';
import { SiteNav } from '@/components/site-nav';
import type { BlogArticle } from '@/lib/blog';

export function BlogIndexPage({ articles }: { articles: BlogArticle[] }) {
  const { locale, siteLocale } = useLanguage();
  const copy: Record<SiteLocale, { kicker: string; title: string; subtitle: string; indexed: string; search: string; all: string; noResults: string; dateLocale: string }> = {
    zh: { kicker: 'Rutherford 博客', title: '全部文章', subtitle: '了解行业动态、客户案例、新品发布和印刷车间的实践经验。文章正文为英文。', indexed: '篇文章', search: '搜索文章', all: '全部', noResults: '未找到匹配的文章。', dateLocale: 'zh-CN' },
    th: { kicker: 'บล็อก Rutherford', title: 'บทความทั้งหมด', subtitle: 'ข่าวสาร กรณีศึกษา ผลิตภัณฑ์ใหม่ และประสบการณ์ตรงจากโรงพิมพ์ บทความฉบับเต็มเป็นภาษาอังกฤษ', indexed: 'บทความ', search: 'ค้นหาบทความ', all: 'ทั้งหมด', noResults: 'ไม่พบบทความที่ตรงกับคำค้นหา', dateLocale: 'th-TH' },
    en: { kicker: 'Rutherford Journal', title: 'Our Articles', subtitle: 'News, case studies, product releases, testimonials and practical insights from the print floor.', indexed: 'articles', search: 'Search articles', all: 'All', noResults: 'No articles match your search.', dateLocale: 'en-GB' },
    fr: { kicker: 'Journal Rutherford', title: 'Nos articles', subtitle: 'Actualités, études de cas, lancements produits, témoignages et retours terrain.', indexed: 'articles', search: 'Rechercher un article', all: 'Tous', noResults: 'Aucun article ne correspond à votre recherche.', dateLocale: 'fr-FR' },
    de: { kicker: 'Rutherford Journal', title: 'Unsere Artikel', subtitle: 'Neuigkeiten, Referenzen, Produktneuheiten, Erfahrungsberichte und praktische Einblicke aus dem Drucksaal.', indexed: 'Artikel', search: 'Artikel suchen', all: 'Alle', noResults: 'Keine Artikel gefunden.', dateLocale: 'de-DE' },
    it: { kicker: 'Rutherford Journal', title: 'I nostri articoli', subtitle: 'News, case study, novità di prodotto, testimonianze e spunti pratici dalla sala stampa.', indexed: 'articoli', search: 'Cerca un articolo', all: 'Tutti', noResults: 'Nessun articolo corrisponde alla ricerca.', dateLocale: 'it-IT' },
    es: { kicker: 'Blog Rutherford', title: 'Nuestros artículos', subtitle: 'Noticias, casos prácticos, lanzamientos de producto, testimonios e ideas prácticas desde la planta de impresión.', indexed: 'artículos', search: 'Buscar un artículo', all: 'Todos', noResults: 'Ningún artículo coincide con su búsqueda.', dateLocale: 'es-ES' },
    pt: { kicker: 'Journal Rutherford', title: 'Os nossos artigos', subtitle: 'Notícias, casos de estudo, lançamentos de produto, testemunhos e ideias práticas a partir do chão de fábrica.', indexed: 'artigos', search: 'Procurar um artigo', all: 'Todos', noResults: 'Nenhum artigo corresponde à sua pesquisa.', dateLocale: 'pt-PT' },
  };
  const t = copy[siteLocale];
  const localized: {
    categories: Record<string, string>;
    previews: Record<string, Pick<BlogArticle, 'title' | 'excerpt'>>;
    inEnglish: string;
  } | null = siteLocale === 'zh' || siteLocale === 'th' ? BLOG_COPY[siteLocale] : null;
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');

  const categories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const a of articles) {
      if (a.category && !seen.has(a.category)) { seen.add(a.category); list.push(a.category); }
    }
    return list;
  }, [articles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (cat !== 'all' && a.category !== cat) return false;
      if (!q) return true;
      const tr = localized?.previews[a.slug] ?? a.i18n?.[siteLocale];
      return `${tr?.title ?? a.title} ${tr?.excerpt ?? a.excerpt ?? ''} ${a.title} ${a.category ?? ''} ${localized?.categories[a.category] ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [articles, query, cat, siteLocale, localized]);

  const fmtDate = (iso?: string) =>
    iso ? new Date(iso).toLocaleDateString(t.dateLocale, { day: '2-digit', month: 'short', year: 'numeric' }) : '';

  return (
    <main className="page-shell">
      <SiteNav current="blog" />

      <section className="blog-hero section">
        <div className="container blog-hero-inner">
          <p className="section-kicker">{t.kicker}</p>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>
      </section>

      <section className="section blog-index-section">
        <div className="container">
          <div className="blog-toolbar">
            <div className="blog-search-wrap">
              <svg className="blog-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
              </svg>
              <input
                className="blog-search"
                type="search"
                placeholder={t.search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t.search}
              />
            </div>
            <div className="blog-chips">
              <button type="button" className={`blog-chip ${cat === 'all' ? 'is-active' : ''}`} onClick={() => setCat('all')}>{t.all}</button>
              {categories.map((c) => (
                <button type="button" key={c} className={`blog-chip ${cat === c ? 'is-active' : ''}`} onClick={() => setCat(c)}>{localized?.categories[c] ?? categoryLabel(c, locale)}</button>
              ))}
            </div>
          </div>

          <p className="blog-results"><strong>{filtered.length}</strong> {t.indexed}</p>

          {filtered.length ? (
            <div className="blog-list">
              {filtered.map((article) => {
                const tr = localized?.previews[article.slug] ?? article.i18n?.[siteLocale];
                const title = tr?.title ?? article.title;
                const excerpt = tr?.excerpt ?? article.excerpt;
                const base = article.href ?? `/blog/${article.slug}`;
                const href = localizeHref(base, siteLocale);
                const english = localized && !article.i18n?.[siteLocale]?.body?.length
                  ? article.href ? (siteLocale === 'zh' ? '英文页面' : 'หน้าภาษาอังกฤษ') : localized.inEnglish
                  : null;
                return (
                  <a className="blog-row" key={article.slug} href={href} aria-label={english ? `${title} · ${english}` : title}>
                    <span className="blog-row-media">
                      {article.image ? <img src={article.image} alt="" loading="lazy" /> : null}
                    </span>
                    <span className="blog-row-body">
                      <span className="blog-row-meta" style={localized ? { flexWrap: 'wrap' } : undefined}>
                        <span className="blog-row-cat">{localized?.categories[article.category] ?? categoryLabel(article.category, locale)}</span>
                        {english ? <span>· {english}</span> : null}
                        {article.publishedAt ? <span className="blog-row-dot">·</span> : null}
                        {article.publishedAt ? <time dateTime={article.publishedAt}>{fmtDate(article.publishedAt)}</time> : null}
                      </span>
                      <span className="blog-row-title" lang={localized && !tr ? "en" : undefined}>{title}</span>
                      <span className="blog-row-excerpt" lang={localized && !tr ? "en" : undefined}>{excerpt}</span>
                    </span>
                    <span className="blog-row-arrow" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13m0 0-5-5m5 5-5 5" /></svg>
                    </span>
                  </a>
                );
              })}
            </div>
          ) : (
            <p className="blog-empty">{t.noResults}</p>
          )}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

'use client';

import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';
import { useLanguage } from '@/components/language-provider';
import type { BlogArticle, BlogBody } from '@/lib/blog';
import { ACADEMY_ENABLED } from '@/lib/features';
import { categoryLabel } from '@/lib/blog-categories';
import { keepLastWords } from '@/lib/keep-last-words';
import { Fragment, useEffect, useRef, type ReactNode } from 'react';

type Locale = 'en' | 'fr' | 'de' | 'it' | 'es' | 'pt';

const LABELS: Record<
  Locale,
  {
    toc: string;
    minutes: (n: number) => string;
    dateLocale: string;
    sources: string;
    back: string;
    original: string;
    ctaTitle: string;
    ctaCheck: string;
    ctaRoi: string;
    relatedTitle: string;
  }
> = {
  en: { toc: 'In this article', minutes: (n) => `${n} min read`, dateLocale: 'en-GB', sources: 'Sources', back: 'Back to all articles', original: 'Original page', ctaTitle: 'Is your press ready for closed-loop color?', ctaCheck: 'Check your eligibility', ctaRoi: 'Calculate your ROI', relatedTitle: 'Go further with the matching training' },
  fr: { toc: 'Dans cet article', minutes: (n) => `${n} min de lecture`, dateLocale: 'fr-FR', sources: 'Sources', back: 'Retour aux articles', original: "Page d'origine", ctaTitle: 'Votre presse est-elle prête pour le closed-loop ?', ctaCheck: 'Vérifier votre éligibilité', ctaRoi: 'Calculer votre ROI', relatedTitle: 'Aller plus loin avec la formation associée' },
  de: { toc: 'In diesem Artikel', minutes: (n) => `${n} Min. Lesezeit`, dateLocale: 'de-DE', sources: 'Quellen', back: 'Zurück zu allen Artikeln', original: 'Originalseite', ctaTitle: 'Ist Ihre Druckmaschine bereit für Closed-Loop?', ctaCheck: 'Eignung prüfen', ctaRoi: 'ROI berechnen', relatedTitle: 'Mit der passenden Schulung weitermachen' },
  it: { toc: 'In questo articolo', minutes: (n) => `${n} min di lettura`, dateLocale: 'it-IT', sources: 'Fonti', back: 'Torna a tutti gli articoli', original: 'Pagina originale', ctaTitle: 'La sua macchina è pronta per il closed-loop?', ctaCheck: "Verifica l'idoneità", ctaRoi: 'Calcola il ROI', relatedTitle: 'Approfondisci con la formazione correlata' },
  es: { toc: 'En este artículo', minutes: (n) => `${n} min de lectura`, dateLocale: 'es-ES', sources: 'Fuentes', back: 'Volver a todos los artículos', original: 'Página original', ctaTitle: '¿Su prensa está lista para el closed-loop?', ctaCheck: 'Comprobar compatibilidad', ctaRoi: 'Calcular su ROI', relatedTitle: 'Profundice con la formación relacionada' },
  pt: { toc: 'Neste artigo', minutes: (n) => `${n} min de leitura`, dateLocale: 'pt-PT', sources: 'Fontes', back: 'Voltar a todos os artigos', original: 'Página original', ctaTitle: 'A sua máquina está pronta para o closed-loop?', ctaCheck: 'Verificar a sua elegibilidade', ctaRoi: 'Calcular o seu ROI', relatedTitle: 'Vá mais longe com a formação associada' },
};

const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

/**
 * Render inline [label](href) markdown links inside body text, so articles can carry references and links.
 * Internal links (starting with /) go through lhref, so they keep the reader's language.
 */
function renderInline(text: string, lhref: (p: string) => string = (p) => p): ReactNode {
  const out: ReactNode[] = [];
  const re = new RegExp(LINK.source, 'g');
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const external = /^https?:\/\//.test(m[2]);
    const href = !external && m[2].startsWith('/') ? lhref(m[2]) : m[2];
    out.push(
      <a key={`lnk-${i++}`} href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
        {m[1]}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.map((node, idx) => <Fragment key={idx}>{node}</Fragment>);
}

const plain = (text: string) => text.replace(LINK, '$1');

const NBSP = ' ';
/** Word joiner: invisible, it only forbids a line break where it sits. */
const WJ = '⁠';
const LETTER = 'A-Za-zÀ-ÖØ-öø-ÿ';
/** Trade terms a heading never splits across two lines. */
const TERMS = /\b(?:closed loop|dérive couleur|barre de contrôle|zone d['’]encrage|zone par zone|color bar|color control|zone by zone|Status [ET])\b/gi;

/**
 * Typesetting only: the wording never changes. Non-breaking spaces keep French
 * punctuation (: ; ! ? « ») with its word and "ISO" with its number. In
 * headings, a short compound never splits at its hyphen ("dérive-t-elle"), a
 * term never splits in two ("closed loop"), and outside English words of up to
 * three letters stay with the word that follows, so lines break on sense
 * ("De la densité / à la mesure spectrale"). In running text the last two
 * words stay together, so no paragraph ends on a word alone. Once the page is
 * set, keepLastWords (lib/keep-last-words.ts) checks every block at its real width.
 */
function typeset(text: string, loc: Locale, mode: 'display' | 'text'): string {
  const targets: string[] = [];
  const masked = text.replace(/\]\(([^)]+)\)/g, (_, url: string) => `](\uE000${targets.push(url) - 1}\uE001)`);
  return typesetVisible(masked, loc, mode).replace(/\uE000(\d+)\uE001/g, (_, i: string) => targets[Number(i)]);
}

function typesetVisible(text: string, loc: Locale, mode: 'display' | 'text'): string {
  let t = text.replace(/\bISO (?=\d)/g, `ISO${NBSP}`).replace(/(\d)-(?=\d)/g, `$1-${WJ}`);
  if (loc === 'fr') t = t.replace(/ (?=[:;!?»])/g, NBSP).replace(/« /g, `«${NBSP}`);
  if (mode === 'text') {
    const last = t.lastIndexOf(' ');
    if (last > 0 && plain(t.slice(t.lastIndexOf(' ', last - 1) + 1)).length <= 28) {
      t = `${t.slice(0, last)}${NBSP}${t.slice(last + 1)}`;
    }
    return t;
  }
  t = t.replace(HYPHENATED, bindHyphens).replace(TERMS, (term) => term.replace(/ /g, NBSP));
  return loc === 'en' ? t : bindShortWords(t);
}

/**
 * A hyphen holds its two parts on one line only when they are short
 * ("closed-loop", "dérive-t-elle"); a long compound may break after its
 * hyphen, as German does ("Einrichtungs- / Makulatur").
 */
const HYPHENATED = new RegExp(`[${LETTER}]+(?:-[${LETTER}]+)+`, 'g');
function bindHyphens(word: string): string {
  const parts = word.split('-');
  return parts.map((part, i) => (i > 0 && parts[i - 1].length + part.length <= 12 ? WJ : '') + part).join('-');
}

/** Longest group of words a heading holds together, in characters: it still fits a phone's line. */
const MAX_GROUP = 20;
const SHORT_WORD = new RegExp(`^[${LETTER}'’]{1,3}$`);
const visibleLength = (s: string) => s.replace(/\u2060/g, '').length;

/**
 * A word of up to three letters stays with the word that follows ("de la
 * densité"), as long as the group stays within MAX_GROUP. Read from the end,
 * so the binding nearest the noun is the one kept ("Wie Sie die·Einsparungen").
 */
function bindShortWords(t: string): string {
  const words = t.split(' ');
  const group = new Array<number>(words.length).fill(0);
  const bound = new Array<boolean>(words.length).fill(false);
  for (let i = words.length - 1; i >= 0; i--) {
    const word = words[i];
    const hyphen = word.search(/-(?!\u2060)/);
    if (hyphen >= 0) {
      group[i] = visibleLength(word.slice(0, hyphen + 1));
      continue;
    }
    const lastPart = word.split(NBSP).pop() ?? '';
    bound[i] = i < words.length - 1 && words[i + 1] !== '' && SHORT_WORD.test(lastPart) && visibleLength(word) + 1 + group[i + 1] <= MAX_GROUP;
    group[i] = visibleLength(word) + (bound[i] ? 1 + group[i + 1] : 0);
  }
  return words.map((word, i) => word + (i === words.length - 1 ? '' : bound[i] ? NBSP : ' ')).join('');
}

/**
 * Headings break at their commas and colons first ("Le chemin de mise à
 * niveau, / étape par étape"): each clause is set as one block that stays
 * whole when it fits on the line and wraps inside itself when it does not.
 */
function renderDisplay(text: string, loc: Locale, lhref?: (p: string) => string): ReactNode {
  const t = typeset(text, loc, 'display');
  // A comma before a number is part of a date ("August 12, 2026"), not a clause break.
  const parts = t.includes('[') ? [t] : t.split(/(,(?! \d)|[:;]) /);
  if (parts.length < 3) return renderInline(t, lhref);
  const clauses: string[] = [];
  for (let i = 0; i < parts.length; i += 2) clauses.push(parts[i] + (parts[i + 1] ?? ''));
  return clauses.map((clause, i) => (
    <Fragment key={i}>
      {i > 0 ? ' ' : null}
      <span className="post-clause">{clause}</span>
    </Fragment>
  ));
}

/** Stable anchor for a heading: accents dropped, lowercase, words joined by hyphens. */
function slugify(text: string): string {
  return plain(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

/**
 * List items in these articles open with a short term ("Le blanc papier. Le
 * papier non imprimé se mesure..."). Setting that first sentence in semibold
 * lets a reader scan the list; the words themselves stay exactly as written.
 */
const LEAD_IN = /^([^.[\]:]{2,64}?[^\s.])\.\s+(\S[\s\S]*)$/;
function renderItem(item: string, lhref: (p: string) => string): ReactNode {
  const m = LEAD_IN.exec(item);
  if (!m || m[1].split(/\s+/).length > 8) return renderInline(item, lhref);
  return (
    <>
      <strong>{m[1]}.</strong> {renderInline(m[2], lhref)}
    </>
  );
}

function countWords(body: BlogBody | undefined, paragraphs: string[]): number {
  const texts = body?.length
    ? body.flatMap((b) => (b.type === 'ul' ? b.items : b.type === 'figure' ? [] : [b.text]))
    : paragraphs;
  return texts.reduce((n, t) => n + plain(t).split(/\s+/).filter(Boolean).length, 0);
}

/** Every block of text whose last line keepLastWords checks. */
const LAST_WORD_BLOCKS =
  '.post-title, .post-lead, .post-h2, .post-h3, .post-body p, .post-list li, .post figcaption, .post-toc a, .post-cta h2, .post-sources li';

export function BlogArticlePage({ article }: { article: BlogArticle }) {
  const { locale } = useLanguage();
  const loc = (locale in LABELS ? locale : 'en') as Locale;
  const labels = LABELS[loc];

  // Localized content (falls back to the English base when a field is missing).
  const tr = article.i18n?.[loc];
  const title = tr?.title ?? article.title;
  const lead = tr?.lead ?? article.lead;
  const body = tr?.body ?? article.body;
  const lhref = (p: string) => (loc === 'en' ? p : `/${loc}${p}`);

  // No block ends on a word alone, at whatever width the page is read:
  // checked once the lines are set, again when the fonts arrive or the width changes.
  const postRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = postRef.current;
    if (!root || typeof ResizeObserver === 'undefined') return;
    let live = true;
    let untie = () => {};
    let frame = 0;
    let width = -1;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!live) return;
        untie();
        untie = keepLastWords(root.querySelectorAll<HTMLElement>(LAST_WORD_BLOCKS));
      });
    };
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      run();
    });
    observer.observe(root);
    document.fonts?.ready.then(() => live && run());
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      untie();
    };
  }, [loc, article.slug]);

  // Section anchors, shared by the headings and the "in this article" list.
  const used = new Set<string>();
  const anchorFor = (text: string) => {
    const base = slugify(text) || 'section';
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };
  const sections = (body ?? []).flatMap((b) => (b.type === 'h2' ? [{ id: anchorFor(b.text), text: plain(b.text) }] : []));
  const running = (text: string) => typeset(text, loc, 'text');

  const minutes = Math.max(1, Math.round(countWords(body, article.paragraphs) / 220));
  const date = article.publishedAt
    ? new Intl.DateTimeFormat(labels.dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(article.publishedAt))
    : null;

  // The "original page" link only means something for articles carried over from the old site.
  const ownUrl = `https://rutherford.fr/blog/${article.slug}`;
  const original = article.originalUrl && article.originalUrl.replace(/\/$/, '') !== ownUrl ? article.originalUrl : null;

  // Related Rutherford Academy training per article (hands-on training, not a certification, no Idealliance link).
  const RELATED_COURSE: Record<string, { id: string; title: string }> = {
    'closed-loop-color-control-offset-guide': { id: 'closed-loop-flagship', title: 'The Complete Closed-Loop Color Masterclass' },
    'reduce-makeready-waste-offset-press': { id: 'where-color-hurts', title: 'Where Color Hurts: From Makeready to Saleable Sheet' },
    'iso-12647-2-explained-press-operators': { id: 'fundamentals', title: 'Offset Color Management Fundamentals' },
    'delta-e-tolerance-print-guide': { id: 'measurement-essentials', title: 'Press-Side Measurement Essentials' },
    'cip3-cip4-ink-presetting-makeready': { id: 'colorloop-ai', title: 'ColorLoop AI: Predictive Setup for Modern Offset' },
    'g7-vs-iso-12647-offset-color': { id: 'fundamentals', title: 'Offset Color Management Fundamentals' },
    'm0-m1-m2-m3-measurement-conditions-print': { id: 'measurement-essentials', title: 'Press-Side Measurement Essentials' },
    'ppwr-dpp-readiness-checklist-packaging-printers': { id: 'measurecolor-reports', title: 'MeasureColor Reports' },
  };
  const related = ACADEMY_ENABLED ? RELATED_COURSE[article.slug] : undefined;

  const visualBefore = (h2Number: number) =>
    (article.visuals ?? [])
      .filter((v) => v.beforeH2 === h2Number)
      .map((v) => (
        <figure key={`visual-${v.src}`} className="post-visual">
          <img src={v.src} alt={v.alt[loc] ?? v.alt.en ?? ''} loading="lazy" decoding="async" />
        </figure>
      ));

  let h2Count = 0;
  const content: ReactNode[] = body?.length
    ? body.flatMap((block, index) => {
        const key = `${article.slug}-b-${index}`;
        if (block.type === 'h2') {
          const section = sections[h2Count];
          h2Count += 1;
          return [
            ...visualBefore(h2Count),
            <h2 key={key} id={section.id} className="post-h2">
              {renderDisplay(block.text, loc, lhref)}
            </h2>,
          ];
        }
        if (block.type === 'h3')
          return [
            <h3 key={key} className="post-h3">
              {renderDisplay(block.text, loc, lhref)}
            </h3>,
          ];
        if (block.type === 'figure')
          return [
            <figure key={key} className="post-visual">
              <img src={block.src} alt={block.alt ?? ''} loading="lazy" decoding="async" />
              {block.caption ? <figcaption>{running(block.caption)}</figcaption> : null}
            </figure>,
          ];
        if (block.type === 'ul')
          return [
            <ul key={key} className="post-list">
              {block.items.map((item, i) => (
                <li key={`${key}-${i}`}>{renderItem(running(item), lhref)}</li>
              ))}
            </ul>,
          ];
        return [<p key={key}>{renderInline(running(block.text), lhref)}</p>];
      })
    : article.paragraphs.map((paragraph, index) => <p key={`${article.slug}-${index}`}>{paragraph}</p>);

  return (
    <main className="page-shell">
      <SiteNav current="blog" />

      <article className="post" ref={postRef}>
        <header className="post-grid post-head">
          <h1 className="post-title">{renderDisplay(title, loc)}</h1>
          <p className="post-lead">{running(lead)}</p>
          <p className="post-meta">
            {article.category ? <span>{categoryLabel(article.category, loc)}</span> : null}
            {date ? <time dateTime={article.publishedAt}>{date}</time> : null}
            <span>{labels.minutes(minutes)}</span>
          </p>
          {article.image ? (
            <figure className="post-cover">
              <img src={article.image} alt={title} decoding="async" />
            </figure>
          ) : null}
        </header>

        <div className="post-grid post-body">
          {sections.length > 1 ? (
            <nav className="post-toc" aria-labelledby="post-toc-title">
              <p className="post-toc-title" id="post-toc-title">
                {labels.toc}
              </p>
              <ol>
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{renderDisplay(s.text, loc)}</a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          {content}

          {related ? (
            <aside className="post-related">
              <p>{labels.relatedTitle}</p>
              <a href={lhref(`/academy/${related.id}`)}>
                {related.title} <span aria-hidden="true">&rarr;</span>
              </a>
            </aside>
          ) : null}

          {article.sources?.length ? (
            <section className="post-sources" aria-labelledby="post-sources-title">
              <h2 id="post-sources-title">{labels.sources}</h2>
              <ol>
                {article.sources.map((source) => (
                  <li key={source.href}>
                    <a href={source.href} target="_blank" rel="noreferrer">
                      {source.label}
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <aside className="post-cta" aria-labelledby="post-cta-title">
            <h2 id="post-cta-title">{renderDisplay(labels.ctaTitle, loc)}</h2>
            <div className="post-cta-actions">
              <a className="button button-accent" href={lhref('/console-validation')}>
                {labels.ctaCheck}
              </a>
              <a className="post-cta-link" href={lhref('/roi')}>
                {labels.ctaRoi} <span aria-hidden="true">&rarr;</span>
              </a>
            </div>
          </aside>

          <nav className="post-foot" aria-label="Blog">
            <a href={lhref('/blog')}>
              <span aria-hidden="true">&larr;</span> {labels.back}
            </a>
            {original ? (
              <a href={original} target="_blank" rel="noreferrer">
                {labels.original} <span aria-hidden="true">&rarr;</span>
              </a>
            ) : null}
          </nav>
        </div>
      </article>

      <SiteFooter />
    </main>
  );
}

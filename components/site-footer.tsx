'use client';

import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useLanguage, type SiteLocale } from '@/components/language-provider';
import { SocialLinks } from '@/components/social-links';
import type { SocialLink } from '@/components/social-links';
import COPY_DATA from '@/data/home/site-footer.json';
import { localizeHref } from '@/lib/home-links';
import { NewsletterSignup } from '@/components/newsletter-signup';
import { colorloopProductUrl, VEORIA_URL } from '@/lib/group-sites';

// The language selector lives in the footer now (country is auto-detected, so
// the header no longer needs it). FR first to match the design.
import { isSiteLocale } from '@/lib/site-locales';
const FOOTER_LANGS: { code: SiteLocale; label: string }[] = [
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
  { code: 'de', label: 'DE' },
  { code: 'it', label: 'IT' },
  { code: 'es', label: 'ES' },
  { code: 'pt', label: 'PT' },
  { code: 'zh', label: '中文' },
  { code: 'th', label: 'ไทย' },
];

const socialLinks: SocialLink[] = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/rutherfordfr' },
  { label: 'Instagram', href: 'https://www.instagram.com/rutherfordgraphic/' },
  { label: 'YouTube', href: 'https://www.youtube.com/channel/UChiClIodg9rbuTDnInE4GmQ' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@rutherfordgraphic' },
];

const platformLinks = [
  { label: 'ColorLoop.ai', href: 'https://colorloop.ai/' },
  { label: 'Veoria.com', href: VEORIA_URL },
  { label: 'PPWRConnect.com', href: 'https://ppwrconnect.com/' },
];

type ResourceKey = 'blog' | 'glossary' | 'support' | 'console' | 'contact';
type CompanyKey = 'about' | 'colorloop' | 'colorconnect' | 'offset360' | 'cases';

type Copy = {
  tagline: string;
  platforms: string;
  resources: string;
  company: string;
  follow: string;
  rights: string;
  langAuto: string;
  resourceLabels: Record<ResourceKey, string>;
  companyLabels: Record<CompanyKey, string>;
};

const COPY = COPY_DATA as Record<SiteLocale, Copy>;

export function SiteFooter() {
  const { siteLocale: locale, setLocale } = useLanguage();
  const router = useRouter();
  const pathname = usePathname() || '/';
  const t = COPY[locale];
  const year = new Date().getFullYear();

  const navSeg = pathname.split('/')[1];
  const basePath = navSeg !== 'en' && isSiteLocale(navSeg) ? pathname.slice(navSeg.length + 1) || '/' : pathname;
  const switchLocale = (code: SiteLocale) => {
    const target = code === 'en' ? basePath || '/' : `/${code}${basePath === '/' ? '' : basePath}`;
    setLocale(code);
    router.push(target + window.location.search + window.location.hash);
  };

  const lhref = (path: string) => (locale === 'en' ? path : `/${locale}${path}`);

  const resourceLinks: { key: ResourceKey; href: string }[] = [
    { key: 'blog', href: lhref('/blog') },
    { key: 'glossary', href: lhref('/glossary') },
    { key: 'support', href: lhref('/support') },
    { key: 'console', href: lhref('/console-validation') },
    { key: 'contact', href: lhref('/contact') },
  ];

  const companyLinks: { key: CompanyKey; href: string }[] = [
    { key: 'about', href: localizeHref('/#about', locale) },
    { key: 'colorloop', href: colorloopProductUrl(locale) },
    { key: 'colorconnect', href: lhref('/colorconnect') },
    { key: 'offset360', href: lhref('/offset360') },
    { key: 'cases', href: localizeHref('/#cases', locale) },
  ];

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-shell">
          <NewsletterSignup variant="footer" source="footer" />

          <div className="footer-grid">
            <div className="footer-brand">
              <a className="footer-brand-wordmark" href="/" aria-label="Rutherford.fr">
                <Image
                  src="/images/rutherford-logo-white-v3.png"
                  alt="Rutherford.fr"
                  width={900}
                  height={300}
                  sizes="(max-width: 768px) 200px, 240px"
                  priority={false}
                />
              </a>
              <div className="footer-brand-social">
                <p className="footer-column-label">{t.follow}</p>
                <SocialLinks links={socialLinks} className="footer-socials" />
              </div>
            </div>

            <nav className="footer-columns" aria-label="Footer">
              <section className="footer-column">
                <h3 className="footer-column-label">{t.company}</h3>
                <ul>
                  {companyLinks.map((link) => (
                    <li key={link.key}>
                      <a href={link.href}>{t.companyLabels[link.key]}</a>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="footer-column">
                <h3 className="footer-column-label">{t.resources}</h3>
                <ul>
                  {resourceLinks.map((link) => {
                    const external = link.href.startsWith('http');
                    return (
                      <li key={link.key}>
                        <a
                          href={link.href}
                          {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                        >
                          {t.resourceLabels[link.key]}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="footer-column">
                <h3 className="footer-column-label">{t.platforms}</h3>
                <ul>
                  {platformLinks.map((link) => (
                    <li key={link.label}>
                      <a href={link.href} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            </nav>
          </div>

          <div className="footer-lang">
            <span className="footer-lang-label">
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18" />
                <path d="M12 3a14 14 0 0 1 3.6 9 14 14 0 0 1-3.6 9 14 14 0 0 1-3.6-9 14 14 0 0 1 3.6-9z" />
              </svg>
              {t.langAuto}
            </span>
            <div className="footer-lang-pills">
              {FOOTER_LANGS.map((option) => (
                <button
                  key={option.code} lang={option.code}
                  type="button"
                  className={`footer-lang-pill ${option.code === locale ? 'is-active' : ''}`}
                  aria-pressed={option.code === locale}
                  onClick={() => switchLocale(option.code)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="footer-bottom">
            <p className="footer-bottom-text">
              {/* Two spans so that, on a narrow phone, the line breaks after « Rutherford.fr. » */}
              <span>© {year} Rutherford.fr.</span> <span>{t.rights}</span>
            </p>
            <p className="footer-legal-links">
              <a href="/confidentialite">{locale === 'zh' ? '隐私政策' : locale === 'th' ? 'นโยบายความเป็นส่วนตัว' : 'Confidentialité'}</a>
              <a href="/mentions-legales">{locale === 'zh' ? '法律声明' : locale === 'th' ? 'ข้อมูลทางกฎหมาย' : 'Mentions légales'}</a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

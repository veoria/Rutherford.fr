'use client';

import Image from 'next/image';
import { useLanguage, type SiteLocale } from '@/components/language-provider';
import COPY_DATA from '@/data/home/console-validation-cta.json';
import { homeLink } from '@/lib/home-links';

type Copy = {
  kicker: string;
  headline: string;
  supporting: string;
  primaryCta: string;
  secondaryCta: string;
};

const COPY = COPY_DATA as Record<SiteLocale, Copy>;

const PRESS_BRANDS = [
  { src: '/images/komori.webp', alt: 'Komori' },
  { src: '/images/koenig-bauer.webp', alt: 'Koenig & Bauer' },
  { src: '/images/manroland.webp', alt: 'Manroland' },
  { src: '/images/mitsubishi.webp', alt: 'Mitsubishi' },
  { src: '/images/ryobi.webp', alt: 'Ryobi' },
  { src: '/images/presstek.webp', alt: 'Presstek' },
  { src: '/images/goss.webp', alt: 'Goss' },
];

export function ConsoleValidationCTA() {
  const { siteLocale } = useLanguage();
  const t = COPY[siteLocale];

  return (
    <section className="section console-cta-section" id="console-cta">
      <div className="container console-cta-shell">
        <div className="console-cta-card">
          <p className="console-cta-kicker">{t.kicker}</p>
          <h2 className="console-cta-headline">{t.headline}</h2>

          <div className="console-cta-illustration">
            <Image
              src="/images/offset white.png"
              alt=""
              width={1600}
              height={900}
              sizes="(max-width: 640px) 80vw, 560px"
            />
          </div>

          <div className="console-cta-presses" aria-label={siteLocale === 'zh' ? '兼容的胶印机品牌' : siteLocale === 'th' ? 'ยี่ห้อเครื่องพิมพ์ออฟเซตที่รองรับ' : 'Compatible offset press brands'}>
            <div className="console-cta-presses-track">
              {[...PRESS_BRANDS, ...PRESS_BRANDS].map((brand, i) => (
                <span className="console-cta-press" key={`${brand.alt}-${i}`}>
                  <Image
                    src={brand.src}
                    alt={i < PRESS_BRANDS.length ? brand.alt : ''}
                    width={240}
                    height={80}
                    sizes="140px"
                  />
                </span>
              ))}
            </div>
          </div>

          <p className="console-cta-supporting">{t.supporting}</p>
          <div className="console-cta-actions">
            <a
              className="button button-accent"
              href={homeLink('console-validation-cta.primary', siteLocale)}
            >
              {t.primaryCta}
            </a>
            <a className="button button-light-on-dark" href={homeLink('console-validation-cta.secondary', siteLocale)}>
              {t.secondaryCta}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

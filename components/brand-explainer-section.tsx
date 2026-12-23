'use client';

import { useLanguage, type SiteLocale } from '@/components/language-provider';
import { localizeHref } from '@/lib/home-links';
import { homeMedia } from '@/lib/home-media';
import COPY_DATA from '@/data/home/brand-explainer-section.json';

type CardCopy = { title: string; body: string; ctaLabel?: string; href?: string };

type Copy = {
  kicker: string;
  headline: string;
  intro: string;
  rutherford: CardCopy;
  colorloop: CardCopy;
  veoria: CardCopy;
};

const COPY = COPY_DATA as Record<SiteLocale, Copy>;

const CARD_IMAGES: Record<'rutherford' | 'colorloop' | 'veoria', string> = {
  rutherford: homeMedia('brand-explainer-section.rutherford'),
  colorloop: homeMedia('brand-explainer-section.colorloop'),
  veoria: homeMedia('brand-explainer-section.veoria'),
};

// Alt text of the three card photos, per locale.
const CARD_ALTS: Partial<Record<SiteLocale, Record<'rutherford' | 'colorloop' | 'veoria', string>>> = {
  en: {
    rutherford: 'Rutherford closed-loop system installed in a pressroom',
    colorloop: 'Rutherford color expert at an offset press console',
    veoria: 'Printed labels in production',
  },
  fr: {
    rutherford: 'Système closed-loop Rutherford installé dans un atelier d’impression',
    colorloop: 'Expert couleur Rutherford au pupitre d’une presse offset',
    veoria: 'Étiquettes imprimées en production',
  },
  de: {
    rutherford: 'Rutherford Closed-Loop-System in einer Druckerei',
    colorloop: 'Farbexperte von Rutherford am Bedienpult einer Offsetdruckmaschine',
    veoria: 'Gedruckte Etiketten in der Produktion',
  },
  it: {
    rutherford: 'Sistema closed-loop Rutherford installato in sala stampa',
    colorloop: 'Esperto colore Rutherford al pulpito di una macchina offset',
    veoria: 'Etichette stampate in produzione',
  },
  es: {
    rutherford: 'Sistema closed-loop de Rutherford instalado en una sala de prensa',
    colorloop: 'Experto en color de Rutherford en la consola de una prensa offset',
    veoria: 'Etiquetas impresas en producción',
  },
  zh: {
    rutherford: '安装在印刷车间的 Rutherford 闭环系统',
    colorloop: 'Rutherford 色彩专家在胶印机控制台前',
    veoria: '生产中的印刷标签',
  },
  th: {
    rutherford: 'ระบบวงปิด Rutherford ที่ติดตั้งในโรงพิมพ์',
    colorloop: 'ผู้เชี่ยวชาญด้านสีของ Rutherford ที่คอนโซลเครื่องออฟเซต',
    veoria: 'ฉลากพิมพ์ระหว่างการผลิต',
  },
  pt: {
    rutherford: 'Sistema closed-loop da Rutherford instalado numa gráfica',
    colorloop: 'Especialista de cor da Rutherford na consola de uma máquina offset',
    veoria: 'Rótulos impressos em produção',
  },
};

export function BrandExplainerSection() {
  const { siteLocale } = useLanguage();
  const t = COPY[siteLocale];

  const cards: Array<{ key: 'rutherford' | 'colorloop' | 'veoria'; content: CardCopy }> = [
    { key: 'rutherford', content: t.rutherford },
    { key: 'colorloop', content: t.colorloop },
    { key: 'veoria', content: t.veoria },
  ];

  return (
    <section className="section brand-explainer-section" id="about">
      <div className="container brand-explainer-shell">
        <header className="brand-explainer-header">
          <p className="section-kicker">{t.kicker}</p>
          <h2 className="brand-explainer-headline">{t.headline}</h2>
          <p className="brand-explainer-intro">{t.intro}</p>
        </header>

        <div className="brand-explainer-grid">
          {cards.map(({ key, content }, index) => (
            <article key={key} className={`brand-explainer-card brand-explainer-card-${key}`}>
              <div className="brand-explainer-card-media">
                <img
                  src={CARD_IMAGES[key]}
                  alt={(CARD_ALTS[siteLocale] ?? CARD_ALTS.en!)[key]}
                  loading="lazy"
                  className="brand-explainer-card-image"
                />
              </div>
              <div className="brand-explainer-card-body">
                <p className="brand-explainer-card-label">0{index + 1}</p>
                <h3>
                  {content.href ? (
                    (() => {
                      const external = content.href.startsWith('http');
                      return (
                        <a
                          href={localizeHref(content.href, siteLocale)}
                          {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                        >
                          {content.title}
                        </a>
                      );
                    })()
                  ) : (
                    content.title
                  )}
                </h3>
                <p>{content.body}</p>
                {content.href && content.ctaLabel ? (
                  (() => {
                    const external = content.href.startsWith('http');
                    return (
                      <a
                        className="brand-explainer-card-cta"
                        href={localizeHref(content.href, siteLocale)}
                        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                      >
                        {content.ctaLabel} <span aria-hidden="true">→</span>
                      </a>
                    );
                  })()
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

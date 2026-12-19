import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { BASE, localeUrl } from '@/lib/seo';
import { isSiteLocale, SITE_LOCALES, type SiteLocale } from '@/lib/site-locales';
import { ColorConnectPage } from '@/components/colorconnect-page';
import { analysisCopy } from '@/components/colorconnect-copy';
import demoCopy from '@/components/colorconnect-tour.json';

const metadataCopy: Record<SiteLocale, { title: string; description: string; alt: string; og: string }> = {
  en: {
    title: 'ColorConnect | Offset and flexo production monitoring',
    description: 'Prepare jobs from prepress files and track offset and flexo presses in ColorConnect. Explore color measurements, waste and press speeds in the interactive demo.',
    alt: 'ColorConnect pressroom dashboard on an iMac',
    og: 'en_US',
  },
  fr: {
    title: 'ColorConnect | Suivi de production offset et flexo',
    description: 'Préparez vos dossiers au prépresse et suivez vos presses offset et flexo avec ColorConnect. Explorez la couleur, la gâche et les cadences dans la démo.',
    alt: 'Tableau de bord des presses dans ColorConnect sur un iMac',
    og: 'fr_FR',
  },
  de: {
    title: 'ColorConnect | Produktion im Offset- und Flexodruck',
    description: 'Mit ColorConnect bereiten Sie Druckaufträge vor und verfolgen die Produktion im Offset- und Flexodruck. Erkunden Sie Farbwerte, Makulatur und Tempo in der Demo.',
    alt: 'Maschinenübersicht von ColorConnect auf einem iMac',
    og: 'de_DE',
  },
  it: {
    title: 'ColorConnect | Monitoraggio della stampa offset e flexo',
    description: 'Prepara le commesse e segui la produzione offset e flexo con ColorConnect. Nella demo interattiva puoi confrontare misure del colore, scarti e velocità.',
    alt: 'Pannello di controllo delle macchine da stampa in ColorConnect su un iMac',
    og: 'it_IT',
  },
  es: {
    title: 'ColorConnect | Seguimiento de la impresión offset y flexo',
    description: 'Prepara los trabajos y sigue la producción offset y flexográfica con ColorConnect. Explora las mediciones de color, la merma y la velocidad en la demo.',
    alt: 'Panel de las prensas en ColorConnect en un iMac',
    og: 'es_ES',
  },
  pt: {
    title: 'ColorConnect | Acompanhamento da impressão offset e flexo',
    description: 'Prepare os trabalhos e acompanhe a produção offset e flexográfica com o ColorConnect. Compare medições de cor, desperdício e velocidade na demonstração.',
    alt: 'Painel das máquinas de impressão no ColorConnect num iMac',
    og: 'pt_PT',
  },
  zh: {
    title: 'ColorConnect | 胶印与柔印生产监控',
    description: '用 ColorConnect 从印前文件创建工单，实时跟踪胶印机和柔印机的生产进度。在互动演示中查看色彩测量结果、印刷损耗和印刷速度。',
    alt: 'iMac 上的 ColorConnect 印刷车间看板',
    og: 'zh_CN',
  },
  th: {
    title: 'ColorConnect | ติดตามการผลิตงานพิมพ์ออฟเซตและเฟล็กโซ',
    description: 'เตรียมใบงานจากไฟล์ก่อนพิมพ์และติดตามการผลิตออฟเซตและเฟล็กโซด้วย ColorConnect ลองดูผลการวัดสี ปริมาณของเสีย และความเร็วเครื่องพิมพ์ในเดโม',
    alt: 'ภาพรวมเครื่องพิมพ์ใน ColorConnect บนจอ iMac',
    og: 'th_TH',
  },
};

const path = '/colorconnect';
const image = BASE + '/images/colorconnect/og-colorconnect.jpg';
const languages = Object.fromEntries(SITE_LOCALES.map(lang => [lang, localeUrl(path, lang)]));
const applicationId = 'https://colorloop.ai/#colorconnect';

async function pageLocale(): Promise<SiteLocale> {
  const locale = (await headers()).get('x-site-locale');
  return isSiteLocale(locale) ? locale : 'en';
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await pageLocale();
  const { title, description, alt, og } = metadataCopy[locale];
  const canonical = languages[locale];
  const images = [{ url: image, width: 1200, height: 630, alt }];
  return {
    title, description,
    alternates: { canonical, languages: { ...languages, 'x-default': languages.en } },
    openGraph: {
      type: 'website', title, description, url: canonical, siteName: 'Rutherford.fr',
      locale: og, alternateLocale: SITE_LOCALES.filter(lang => lang !== locale).map(lang => metadataCopy[lang].og),
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function ColorConnectRoute() {
  const locale = await pageLocale();
  const { title, description } = metadataCopy[locale];
  const url = languages[locale];
  const demo = demoCopy[locale];
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: locale,
        isPartOf: { '@id': BASE + '/#website' },
        publisher: { '@id': BASE + '/#organization' },
        mainEntity: { '@id': applicationId },
        hasPart: [
          { '@type': 'WebPageElement', '@id': url + '#demo', name: demo.heading, description: demo.lead },
          { '@type': 'WebPageElement', '@id': url + '#cc-analyses', name: demo.analysis, description: analysisCopy[locale] },
        ],
      },
      {
        '@type': 'SoftwareApplication', '@id': applicationId, name: 'ColorConnect',
        description: demo.intro, applicationCategory: 'BusinessApplication',
        operatingSystem: 'Windows', url,
        creator: { '@type': 'Organization', '@id': 'https://veoria.com/#organization', name: 'VEORIA', url: 'https://veoria.com' },
        provider: { '@id': BASE + '/#organization' },
        screenshot: BASE + '/colorconnect-demo/imac/' + locale + '-0.jpg',
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <ColorConnectPage />
    </>
  );
}

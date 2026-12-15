import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { BASE, localizedMetadata } from '@/lib/seo';
import { ColorConnectPage } from '@/components/colorconnect-page';

const metadataCopy = {
  en: {
    title: 'ColorConnect | Your whole print shop on one screen',
    description: 'The print shop portal for offset and flexo pressrooms: jobs prepared from your prepress files, every press live on one screen, color history from ColorLoop presses, PPWR and DPP evidence from your own jobs.',
    alt: 'ColorConnect on an iMac: your whole print shop on one screen',
    og: 'en_US',
  },
  zh: {
    title: 'ColorConnect | 一屏掌握全厂印刷动态',
    description: '从印前文件创建工单，实时查看胶印机和柔印机的生产进度。用 ColorConnect 追溯 ColorLoop 的色彩记录，并根据工单数据整理 PPWR 和数字产品护照（DPP）证明材料。',
    alt: '在 iMac 上通过 ColorConnect 查看全厂印刷动态',
    og: 'zh_CN',
  },
  th: {
    title: 'ColorConnect | ดูทั้งโรงพิมพ์ในหน้าจอเดียว',
    description: 'สร้างใบงานจากไฟล์ก่อนพิมพ์ ติดตามเครื่องออฟเซตและเฟล็กโซแบบเรียลไทม์ ดูประวัติสีจาก ColorLoop และใช้ข้อมูลแต่ละงานเพื่อเตรียมหลักฐานสำหรับ PPWR และหนังสือเดินทางดิจิทัลของผลิตภัณฑ์ (DPP)',
    alt: 'ColorConnect แสดงภาพรวมทั้งโรงพิมพ์บนหน้าจอ iMac',
    og: 'th_TH',
  },
};

export function generateMetadata(): Metadata {
  // Routes without a fully translated product page retain their English canonical.
  const requested = headers().get('x-site-locale');
  const locale = requested === 'zh' || requested === 'th' ? requested : 'en';
  const { title, description, alt, og } = metadataCopy[locale];
  const path = '/colorconnect';
  const result = localizedMetadata({
    path, title, description,
    image: { url: '/images/colorconnect/og-colorconnect.jpg', alt },
    locales: ['en'],
  });
  const languages = {
    en: BASE + path, zh: BASE + '/zh' + path, th: BASE + '/th' + path, 'x-default': BASE + path,
  };
  return {
    ...result,
    alternates: { canonical: languages[locale], languages },
    openGraph: { ...result.openGraph, locale: og, url: languages[locale] },
  };
}

export default function ColorConnectRoute() {
  return <ColorConnectPage />;
}

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { pageCopy } from './site-page-copy';
import type { Locale } from '@/components/language-provider';

// Localized SEO metadata. Pages call localizedMetadata() from generateMetadata so
// /fr, /de, /it, /es and /pt URLs get a translated <title> and description, a
// self-referencing canonical and hreflang alternates. Pass `locales` when only
// some languages exist for a page (e.g. a blog post translated in two
// languages): hreflang then lists those only, and an untranslated locale URL
// canonicalizes to the English page instead of posing as a duplicate.

export const BASE = 'https://rutherford.fr';
export const ALL_LOCALES: Locale[] = ['en', 'fr', 'de', 'it', 'es', 'pt'];

// Share image (og:image) of every page that does not pass its own: the
// Rutherford.fr logo alone, centred on #F5F5F7. Only the home keeps its
// ColorLoop card (app/layout.tsx) and blog articles their cover photo.
// Social networks cache images by URL: a new image needs a new file name.
export const OG_IMAGE = { url: '/images/og-rutherford.png', width: 1200, height: 630, alt: 'Rutherford.fr' };

export type Localized = Record<Locale, string>;

const OG_LOCALE: Record<Locale, string> = {
  en: 'en_US',
  fr: 'fr_FR',
  de: 'de_DE',
  it: 'it_IT',
  es: 'es_ES',
  pt: 'pt_PT',
};

export async function requestLocale(): Promise<Locale> {
  const locale = (await headers()).get('x-locale') as Locale | null;
  return locale && ALL_LOCALES.includes(locale) ? locale : 'en';
}

export function localeUrl(path: string, locale: Locale | 'zh' | 'th'): string {
  const suffix = path === '/' ? '' : path;
  return locale === 'en' ? `${BASE}${suffix || '/'}` : `${BASE}/${locale}${suffix}`;
}

export function alternatesFor(path: string, locale: Locale, locales: Locale[] = ALL_LOCALES): Metadata['alternates'] {
  const available = locales.includes('en') ? locales : ['en' as Locale, ...locales];
  const served = available.includes(locale) ? locale : 'en';
  const languages: Record<string, string> = {};
  for (const l of available) languages[l] = localeUrl(path, l);
  languages['x-default'] = localeUrl(path, 'en');
  return { canonical: localeUrl(path, served), languages };
}

type LocalizedMetadataInput = {
  path: string;
  title: Localized | string;
  description: Localized | string;
  image?: { url: string; alt?: string };
  type?: 'website' | 'article';
  locales?: Locale[];
  keywords?: string[];
};

function pick(value: Localized | string, locale: Locale): string {
  return typeof value === 'string' ? value : value[locale] || value.en;
}

export async function localizedMetadata({
  path,
  title,
  description,
  image,
  type = 'website',
  locales = ALL_LOCALES,
  keywords,
}: LocalizedMetadataInput): Promise<Metadata> {
  const requested = await requestLocale();
  const locale = locales.includes(requested) ? requested : 'en';
  const copy = pageCopy(path);
  const siteLocale = (await headers()).get('x-site-locale');
  const extraLocale = copy && (siteLocale === 'zh' || siteLocale === 'th') ? siteLocale : null;
  const strings = extraLocale ? copy[extraLocale] : null;
  const t = strings?.[0] ?? pick(title, locale);
  const d = strings?.[1] ?? pick(description, locale);
  const alternates = alternatesFor(path, requested, locales);
  if (alternates && (copy || path === '/offset360')) {
    if (siteLocale === 'zh' || siteLocale === 'th') {
      alternates.canonical = localeUrl(path, siteLocale);
    }
    alternates.languages = { ...alternates.languages, zh: localeUrl(path, 'zh'), th: localeUrl(path, 'th') };
  }
  const images = [image ? { url: image.url, width: 1200, height: 630, alt: image.alt ?? t } : OG_IMAGE];
  return {
    title: t,
    description: d,
    ...(keywords ? { keywords } : {}),
    alternates,
    openGraph: {
      title: t,
      description: d,
      url: alternates?.canonical as string,
      siteName: 'Rutherford.fr',
      locale: extraLocale === 'zh' ? 'zh_CN' : extraLocale === 'th' ? 'th_TH' : OG_LOCALE[locale],
      type,
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: t,
      description: d,
      images: images.map((i) => i.url),
    },
  };
}

// Search engines show about 155 characters of a meta description. Prefer the
// first sentence of the text when it fits; otherwise cut at a word boundary
// (never mid-word) and close with an ellipsis. Pass several candidate texts in
// order of preference (e.g. lead, then excerpt).
export const META_DESCRIPTION_MAX = 155;

function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?](?=\s+[A-ZÀ-ÖØ-Þ«"„¿¡]|\s*$)/u);
  return match ? match[0] : text;
}

export function clampDescription(texts: Array<string | undefined>, max = META_DESCRIPTION_MAX): string {
  const clean = texts.map((t) => (t ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!clean.length) return '';
  for (const text of clean) {
    if (text.length <= max) return text;
    const sentence = firstSentence(text);
    if (sentence.length <= max && sentence.length >= 70) return sentence;
  }
  const text = clean[0];
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  const words = (lastSpace > 60 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.!?\u2013\u2014-]+$/u, '');
  return `${words}\u2026`;
}

// Titles and descriptions for the core public pages, per locale.
export const SEO_COPY = {
  home: {
    title: {
      en: 'Rutherford.fr | Closed-loop color control for offset printing',
      fr: 'Rutherford.fr | Contrôle couleur closed-loop pour l’offset',
      de: 'Rutherford.fr | Closed-Loop-Farbregelung für den Offsetdruck',
      it: 'Rutherford.fr | Controllo colore closed-loop per la stampa offset',
      es: 'Rutherford.fr | Control del color closed-loop para impresión offset',
      pt: 'Rutherford.fr | Controlo de cor closed-loop para impressão offset',
    },
    description: {
      en: 'Closed-loop color control on the offset press you already own. EasySet and IntelliSet users: switch to ColorLoop, 3 months free. Free console check.',
      fr: 'Contrôle couleur closed-loop sur votre presse offset. Clients EasySet et IntelliSet : passez à ColorLoop, 3 mois gratuits. Validation console gratuite.',
      de: 'Closed-Loop-Farbsteuerung für den Offsetdruck. EasySet- und IntelliSet-Anwender: Wechsel zu ColorLoop, 3 Monate gratis. Kostenlose Konsolenvalidierung.',
      it: 'Controllo colore closed-loop sulla Sua macchina offset. Utenti EasySet e IntelliSet: passi a ColorLoop, 3 mesi gratis. Validazione console gratuita.',
      es: 'Control del color closed-loop en su prensa offset. Usuarios de EasySet e IntelliSet: pase a ColorLoop, 3 meses gratis. Validación de consola gratuita.',
      pt: 'Controlo de cor closed-loop na sua máquina offset. Utilizadores EasySet e IntelliSet: mude para o ColorLoop, 3 meses grátis. Validação de consola gratuita.',
    },
  },
  closedLoop: {
    title: {
      en: 'Closed-loop color control for offset printing: the complete guide | Rutherford.fr',
      fr: 'Contrôle couleur closed-loop en offset : le guide complet | Rutherford.fr',
      de: 'Closed-Loop-Farbregelung im Offsetdruck: der komplette Leitfaden | Rutherford.fr',
      it: 'Controllo colore closed-loop nella stampa offset: la guida completa | Rutherford.fr',
      es: 'Control del color closed-loop en impresión offset: la guía completa | Rutherford.fr',
      pt: 'Controlo de cor closed-loop em impressão offset: o guia completo | Rutherford.fr',
    },
    description: {
      en: 'How closed-loop color control works on an offset press: measure, compare, correct the ink keys automatically. Up to 65% less makeready waste, ISO 12647-2 and G7 held in production, retrofit on any press.',
      fr: 'Comment fonctionne le contrôle couleur closed-loop sur une presse offset : mesurer, comparer, corriger automatiquement les vis d’encrier. Jusqu’à 65 % de gâche au calage en moins, ISO 12647-2 et G7 tenus en production, retrofit sur toute presse.',
      de: 'So funktioniert Closed-Loop-Farbregelung an der Offset-Druckmaschine: messen, vergleichen, Farbzonenschrauben automatisch korrigieren. Bis zu 65 % weniger Makulatur beim Einrichten, ISO 12647-2 und G7 in der Produktion, Nachrüstung auf jeder Maschine.',
      it: 'Come funziona il controllo colore closed-loop su una macchina offset: misurare, confrontare, correggere automaticamente le chiavi di inchiostro. Fino al 65% di scarto di avviamento in meno, ISO 12647-2 e G7 mantenuti in produzione, retrofit su qualsiasi macchina.',
      es: 'Cómo funciona el control del color closed-loop en una prensa offset: medir, comparar, corregir automáticamente las llaves de tinta. Hasta un 65 % menos de desperdicio de puesta a punto, ISO 12647-2 y G7 en producción, retrofit en cualquier prensa.',
      pt: 'Como funciona o controlo de cor closed-loop numa máquina offset: medir, comparar, corrigir automaticamente as chaves de tinta. Até 65 % menos maculatura de acerto, ISO 12647-2 e G7 mantidos em produção, retrofit em qualquer máquina.',
    },
  },
  consoleValidation: {
    title: {
      en: 'Console validation: is your press ready for closed-loop color? | Rutherford.fr',
      fr: 'Validation console : votre presse est-elle prête pour le closed-loop ? | Rutherford.fr',
      de: 'Konsolenvalidierung: Ist Ihre Druckmaschine bereit für Closed-Loop? | Rutherford.fr',
      it: 'Validazione console: la sua macchina è pronta per il closed-loop? | Rutherford.fr',
      es: 'Validación de consola: ¿su prensa está lista para el closed-loop? | Rutherford.fr',
      pt: 'Validação de consola: a sua máquina está pronta para o closed-loop? | Rutherford.fr',
    },
    description: {
      en: 'See if your press qualifies for closed-loop color. Free console validation: a few photos, two minutes, an answer within one business day.',
      fr: 'Vérifiez si votre presse est éligible au contrôle couleur closed-loop. Validation console gratuite : quelques photos, deux minutes, une réponse sous un jour ouvré.',
      de: 'Prüfen Sie, ob Ihre Druckmaschine für Closed-Loop-Farbregelung geeignet ist. Kostenlose Konsolenvalidierung: ein paar Fotos, zwei Minuten, Antwort innerhalb eines Werktags.',
      it: 'Verifichi se la sua macchina è idonea al controllo colore closed-loop. Validazione console gratuita: qualche foto, due minuti, risposta entro un giorno lavorativo.',
      es: 'Compruebe si su prensa es apta para el control del color closed-loop. Validación de consola gratuita: unas fotos, dos minutos, respuesta en un día laborable.',
      pt: 'Verifique se a sua máquina é elegível para o controlo de cor closed-loop. Validação de consola gratuita: algumas fotos, dois minutos, resposta num dia útil.',
    },
  },
  roi: {
    title: {
      en: 'ROI calculator | Rutherford.fr',
      fr: 'Calculateur de ROI | Rutherford.fr',
      de: 'ROI-Rechner | Rutherford.fr',
      it: 'Calcolatore ROI | Rutherford.fr',
      es: 'Calculadora de ROI | Rutherford.fr',
      pt: 'Calculadora de ROI | Rutherford.fr',
    },
    description: {
      en: 'Estimate what closed-loop color control saves your pressroom: makeready waste, makeready time, ink, paper and energy, calculated from your own production figures.',
      fr: 'Estimez ce que le contrôle couleur closed-loop fait gagner à votre atelier : gâche au calage, temps de calage, encre, papier et énergie, calculés à partir de vos propres chiffres de production.',
      de: 'Schätzen Sie, was Closed-Loop-Farbregelung Ihrer Druckerei spart: Makulatur und Zeit beim Einrichten, Farbe, Papier und Energie, berechnet aus Ihren eigenen Produktionszahlen.',
      it: 'Stimi quanto il controllo colore closed-loop fa risparmiare alla sua sala stampa: scarto e tempo di avviamento, inchiostro, carta ed energia, calcolati sui suoi dati di produzione.',
      es: 'Calcule cuánto ahorra el control del color closed-loop en su sala de prensa: desperdicio y tiempo de puesta a punto, tinta, papel y energía, a partir de sus propias cifras de producción.',
      pt: 'Estime o que o controlo de cor closed-loop poupa na sua gráfica: maculatura e tempo de acerto, tinta, papel e energia, calculados a partir dos seus próprios números de produção.',
    },
  },
  academy: {
    title: {
      en: 'Rutherford Academy: offset color management courses',
      fr: 'Rutherford Academy : formations en gestion de la couleur offset',
      de: 'Rutherford Academy: Kurse zum Farbmanagement im Offsetdruck',
      it: 'Rutherford Academy: corsi di gestione del colore offset',
      es: 'Rutherford Academy: cursos de gestión del color offset',
      pt: 'Rutherford Academy: cursos de gestão de cor offset',
    },
    description: {
      en: 'Online courses on closed-loop color, press-side measurement, standards and ColorLoop, built by Rutherford for offset printers, packaging converters and brand owners.',
      fr: 'Formations en ligne sur le closed-loop, la mesure en bord de presse, les standards et ColorLoop, conçues par Rutherford pour les imprimeurs offset, les converters packaging et les marques.',
      de: 'Online-Kurse zu Closed-Loop-Farbe, Messung an der Maschine, Standards und ColorLoop, von Rutherford für Offsetdruckereien, Verpackungsverarbeiter und Markeninhaber.',
      it: 'Corsi online su colore closed-loop, misura a bordo macchina, standard e ColorLoop, creati da Rutherford per stampatori offset, converter packaging e brand.',
      es: 'Cursos online sobre color closed-loop, medición a pie de prensa, estándares y ColorLoop, creados por Rutherford para impresores offset, convertidores y marcas.',
      pt: 'Cursos online sobre cor closed-loop, medição junto à máquina, normas e ColorLoop, criados pela Rutherford para impressores offset, transformadores de embalagem e marcas.',
    },
  },
  glossary: {
    title: {
      en: 'Offset printing glossary: 30+ color terms explained | Rutherford',
      fr: 'Glossaire de la gestion de la couleur en offset | Rutherford.fr',
      de: 'Glossar Farbmanagement im Offsetdruck | Rutherford.fr',
      it: 'Glossario della gestione del colore offset | Rutherford.fr',
      es: 'Glosario de gestión del color offset | Rutherford.fr',
      pt: 'Glossário de gestão da cor em offset | Rutherford.fr',
    },
    description: {
      en: 'Makeready, DeltaE, ink keys, G7, extended gamut, ISO 12647-2: 30+ offset color terms in plain words, written from the pressroom floor.',
      fr: 'Des définitions claires du vocabulaire du contrôle couleur offset : calage, DeltaE, vis d’encrier, G7, ISO 12647-2, closed-loop et plus, écrites depuis l’atelier.',
      de: 'Klare Definitionen rund um die Farbsteuerung im Offsetdruck: Einrichten, DeltaE, Farbzonenschrauben, G7, ISO 12647-2, Closed-Loop und mehr, aus der Praxis der Druckerei.',
      it: 'Definizioni chiare del vocabolario del controllo colore offset: avviamento, DeltaE, chiavi di inchiostro, G7, ISO 12647-2, closed-loop e altro, scritte da chi lavora in sala stampa.',
      es: 'Definiciones claras del vocabulario del control del color offset: puesta a punto, DeltaE, llaves de tinta, G7, ISO 12647-2, closed-loop y más, escritas desde la sala de prensa.',
      pt: 'Definições claras do vocabulário do controlo de cor offset: acerto, DeltaE, chaves de tinta, G7, ISO 12647-2, closed-loop e mais, escritas a partir da gráfica.',
    },
  },
  blog: {
    title: {
      en: 'Blog: offset color, makeready and print standards | Rutherford.fr',
      fr: 'Blog : couleur offset, calage et standards d’impression | Rutherford.fr',
      de: 'Blog: Offsetfarbe, Einrichten und Druckstandards | Rutherford.fr',
      it: 'Blog: colore offset, avviamento e standard di stampa | Rutherford.fr',
      es: 'Blog: color offset, puesta a punto y estándares de impresión | Rutherford.fr',
      pt: 'Blog: cor offset, acerto e normas de impressão | Rutherford.fr',
    },
    description: {
      en: 'Articles for offset printers and packaging converters on closed-loop color, makeready waste, ISO 12647-2, G7, PPWR and production data.',
      fr: 'Articles pour imprimeurs offset et converters packaging sur le closed-loop, la gâche au calage, l’ISO 12647-2, le G7, le PPWR et les données de production.',
      de: 'Artikel für Offsetdruckereien und Verpackungsverarbeiter zu Closed-Loop-Farbe, Makulatur beim Einrichten, ISO 12647-2, G7, PPWR und Produktionsdaten.',
      it: 'Articoli per stampatori offset e converter packaging su closed-loop, scarto di avviamento, ISO 12647-2, G7, PPWR e dati di produzione.',
      es: 'Artículos para impresores offset y convertidores sobre color closed-loop, desperdicio de puesta a punto, ISO 12647-2, G7, PPWR y datos de producción.',
      pt: 'Artigos para impressores offset e transformadores de embalagem sobre cor closed-loop, maculatura de acerto, ISO 12647-2, G7, PPWR e dados de produção.',
    },
  },
  support: {
    title: {
      en: 'Support | Rutherford.fr',
      fr: 'Support | Rutherford.fr',
      de: 'Support | Rutherford.fr',
      it: 'Assistenza | Rutherford.fr',
      es: 'Soporte | Rutherford.fr',
      pt: 'Suporte | Rutherford.fr',
    },
    description: {
      en: 'Technical support for Rutherford closed-loop color systems and ColorLoop: open a ticket and reach the team that knows your press.',
      fr: 'Support technique des systèmes closed-loop Rutherford et de ColorLoop : ouvrez un ticket et joignez l’équipe qui connaît votre presse.',
      de: 'Technischer Support für Rutherford Closed-Loop-Systeme und ColorLoop: Ticket eröffnen und das Team erreichen, das Ihre Maschine kennt.',
      it: 'Assistenza tecnica per i sistemi closed-loop Rutherford e ColorLoop: apra un ticket e contatti il team che conosce la sua macchina.',
      es: 'Soporte técnico para los sistemas closed-loop de Rutherford y ColorLoop: abra un ticket y contacte con el equipo que conoce su prensa.',
      pt: 'Suporte técnico para os sistemas closed-loop Rutherford e ColorLoop: abra um ticket e fale com a equipa que conhece a sua máquina.',
    },
  },
  contact: {
    title: {
      en: 'Contact Rutherford.fr | Talk to a color expert',
      fr: 'Contacter Rutherford.fr | Parlez à un expert couleur',
      de: 'Kontakt Rutherford.fr | Sprechen Sie mit einem Farbexperten',
      it: 'Contatti Rutherford.fr | Parli con un esperto del colore',
      es: 'Contacto Rutherford.fr | Hable con un experto en color',
      pt: 'Contacto Rutherford.fr | Fale com um especialista em cor',
    },
    description: {
      en: 'A question about closed-loop color, a press retrofit or ColorLoop? Send us a message, a Rutherford expert answers within one business day.',
      fr: 'Une question sur le closed-loop, un retrofit de presse ou ColorLoop ? Envoyez-nous un message, un expert Rutherford répond sous un jour ouvré.',
      de: 'Eine Frage zu Closed-Loop-Farbe, zur Nachrüstung einer Druckmaschine oder zu ColorLoop? Schreiben Sie uns, ein Rutherford-Experte antwortet innerhalb eines Werktags.',
      it: 'Una domanda sul closed-loop, sul retrofit di una macchina o su ColorLoop? Ci scriva, un esperto Rutherford risponde entro un giorno lavorativo.',
      es: '¿Una pregunta sobre closed-loop, el retrofit de una prensa o ColorLoop? Escríbanos, un experto de Rutherford responde en un día laborable.',
      pt: 'Uma questão sobre closed-loop, o retrofit de uma máquina ou o ColorLoop? Escreva-nos, um especialista Rutherford responde num dia útil.',
    },
  },
} satisfies Record<string, { title: Localized; description: Localized }>;

// Brand console pages: one template per locale.
export function brandConsoleSeo(name: string, consoles: string) {
  return {
    title: {
      en: `${name} console compatibility, closed-loop color control | Rutherford.fr`,
      fr: `Compatibilité console ${name}, contrôle couleur closed-loop | Rutherford.fr`,
      de: `Konsolenkompatibilität ${name}, Closed-Loop-Farbregelung | Rutherford.fr`,
      it: `Compatibilità console ${name}, controllo colore closed-loop | Rutherford.fr`,
      es: `Compatibilidad de consola ${name}, control del color closed-loop | Rutherford.fr`,
      pt: `Compatibilidade de consola ${name}, controlo de cor closed-loop | Rutherford.fr`,
    },
    description: {
      en: `Check for free whether your ${name} press (${consoles}) is eligible for Rutherford closed-loop color. A few photos, two minutes, an answer within one business day.`,
      fr: `Vérifiez gratuitement si votre presse ${name} (${consoles}) est éligible au closed-loop Rutherford. Quelques photos, deux minutes, une réponse sous un jour ouvré.`,
      de: `Prüfen Sie kostenlos, ob Ihre Druckmaschine von ${name} (${consoles}) für Rutherford Closed-Loop-Farbe geeignet ist. Ein paar Fotos, zwei Minuten, Antwort innerhalb eines Werktags.`,
      it: `Verifichi gratuitamente se la sua macchina ${name} (${consoles}) è idonea al closed-loop Rutherford. Qualche foto, due minuti, risposta entro un giorno lavorativo.`,
      es: `Compruebe gratis si su prensa ${name} (${consoles}) es apta para el closed-loop de Rutherford. Unas fotos, dos minutos, respuesta en un día laborable.`,
      pt: `Verifique gratuitamente se a sua máquina ${name} (${consoles}) é elegível para o closed-loop Rutherford. Algumas fotos, dois minutos, resposta num dia útil.`,
    },
  } satisfies { title: Localized; description: Localized };
}

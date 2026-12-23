'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLanguage, type Locale, type SiteLocale } from '@/components/language-provider';
import { SiteNav } from '@/components/site-nav';
import HOME_LAYOUT from '@/data/home/layout.json';
import { homeLink } from '@/lib/home-links';
import PPWR_COPY from '@/data/home/ppwr-section.json';
import { STORY_MARKUP } from '@/components/colorloop-story-markup';
import { HERO_BOOT, HERO_DOTS } from '@/components/colorloop-hero-markup';
import { ROI_MARKUP } from '@/components/colorloop-roi-markup';
import BLOG_COPY from '@/data/home/blog-preview-section.json';
import ARTICLES from '@/data/blog-articles.json';
import { DEMO_URL } from '@/lib/links';
import './colorloop-home.css';

// The current homepage's blocks, in the order of data/home/layout.json, so the
// team can keep, hide or reorder them from /dev/edit as before. Two of them are
// redrawn here (outcomes without pictograms, PPWR as plain text) and the old
// ColorLoop block is dropped: everything about ColorLoop now lives at the top.
const SECTIONS = {
  'brand-explainer-section': dynamic(() => import('@/components/brand-explainer-section').then((m) => m.BrandExplainerSection), { ssr: true }),
  'case-studies-showcase': dynamic(() => import('@/components/case-studies-showcase').then((m) => m.CaseStudiesShowcase), { ssr: true }),
  'ppwr-section': Regulation,
};
const SiteFooter = dynamic(() => import('@/components/site-footer').then((m) => m.SiteFooter), { ssr: true });

const IMG = '/images/colorloop-ai';
const MEET_URL = DEMO_URL;
const CRA_URL = 'https://eur-lex.europa.eu/eli/reg/2024/2847/oj';

// colorloop.ai has en / fr / de / es / it / pt.
const CL_LOCALES: Locale[] = ['fr', 'de', 'es', 'it', 'pt'];
function colorloopUrl(locale: Locale, page = '') {
  const prefix = CL_LOCALES.includes(locale) ? `/${locale}` : '';
  return `https://colorloop.ai${prefix}/${page}`;
}
function localPath(locale: SiteLocale, path: string) {
  return locale === 'en' ? path : `/${locale}${path}`;
}

const PRESSES = [
  ['heidelberg', 'Heidelberg'], ['komori', 'Komori'], ['koenig-bauer', 'Koenig & Bauer'], ['manroland', 'Manroland'],
  ['mitsubishi', 'Mitsubishi'], ['ryobi', 'Ryobi'], ['goss', 'Goss'], ['presstek', 'Presstek'],
] as const;

// Short films from colorloop.ai: a silent loop in the card, the YouTube Short on click.
const CLIPS = [
  { file: 'speedmaster-xl', yt: 'o5vBn7sEsWk', title: 'Speedmaster XL with ColorLoop', length: '0:26' },
  { file: 'press-loop-pink', yt: '1oJFkrJ7KZQ', title: 'ColorLoop on Manroland', length: '0:17' },
  { file: 'cylinder', yt: 'UvM4pLFD89M', title: 'ColorLoop on Heidelberg Speedmaster', length: '0:26' },
];
const FACES = ['r7_4EdplcdE', 'ut247z4ren8', 'yAZbtKzN_j0'];

type Copy = {
  title: [string, string];
  lead: string;
  promo3: string;
  primary: string;
  secondary: string;
  dotsAlt: string;
  pressesLabel: string;
  clipsTitle: string;
  clipsLead: string;
  clipsLink: string;
  playFilm: string;
  clipTitles?: [string, string, string];
  warnLabel: string;
  warnTitle: string;
  warnMark: string;
  warnBody: string;
  /** The answer to warnBody, on its own line and larger (FX, 8 Dec 2026). */
  warnAnswer: string;
  warn: [string, string][];
  warnNote: string;
  warnCta: string;
  cfgTitle: string;
  cfgLead: string;
  cfgPlan: string;
  cfgYearly: [string, string];
  cfgMonthly: [string, string];
  promo: string;
  cfgPc: string;
  cfgPcMine: [string, string];
  cfgPcOurs: [string, string];
  cfgPresses: string;
  cfgToday: string;
  cfgThenYear: string;
  cfgThenMonth: string;
  cfgLicense: string;
  orderCta: string;
  checkCta: string;
  orderNote: string;
  meetCta: string;
  regulationCta: string;
  articlesTitle: string;
  articlesAll: string;
  whoTitle: string;
  whoBody: string;
  whoStats: [string, string][];
  whoLink: string;
  /** Alt text of the ColorLoop PC photo and of the ColorLoop safe. */
  altPc: string;
  altSafe: string;
};

const EN: Copy = {
  title: ['Rutherford customer?', 'Switch to ColorLoop'],
  lead: 'Same press, same console.',
  promo3: '3 months free',
  primary: 'Switch to ColorLoop',
  secondary: 'New to Rutherford?',
  dotsAlt: 'The five ColorLoop ink dots: red, pink, blue, yellow and green',
  pressesLabel: 'Works on these presses',
  clipsTitle: 'On real presses.',
  clipsLead: '1,000+ systems in 30+ countries.',
  clipsLink: 'Watch the customer stories',
  playFilm: 'Play the film',
  warnLabel: 'Cyber Resilience Act',
  warnTitle: 'Cyberattacks: old software opens the door.',
  warnMark: 'Cyberattacks',
  warnBody: 'With AI, cyberattacks move faster. Neither EasySet‑EasyLoop nor IntelliSet‑IntelliLoop is protected.',
  warnAnswer: 'ColorLoop is, and stays up to date for your security.',
  warn: [
    ['Cyber Resilience Act', 'EU regulation 2024/2847 makes security a requirement for connected software: vulnerability reporting since September 11, 2026, main obligations from December 11, 2027.'],
    ['Updates included', 'Software, updates and support come with the subscription.'],
  ],
  warnNote: 'Built for the EU Cyber Resilience Act.',
  warnCta: 'Switch to ColorLoop',
  cfgTitle: 'Prepare your ColorLoop.',
  cfgLead: 'Three choices, then your console validation: Rutherford checks your setup and calls you to prepare the switch.',
  cfgPlan: 'Plan',
  cfgYearly: ['Yearly', '€5,300 per press and year'],
  cfgMonthly: ['Monthly', '€590 per press and month, no commitment'],
  promo: 'Promotion · 3 months free',
  cfgPc: 'PC',
  cfgPcMine: ['Keep my PC', 'Windows 10 or 11. ColorLoop is installed on it.'],
  cfgPcOurs: ['ColorLoop PC', 'Lenovo ThinkCentre M90a, Windows 11, ColorLoop installed. +€1,650 one-time.'],
  cfgPresses: 'Presses',
  cfgToday: 'Today, excl. VAT',
  cfgThenYear: 'then {x} a year',
  cfgThenMonth: 'then {x} a month',
  cfgLicense: 'Your Rutherford license stays yours.',
  orderCta: 'Order online',
  checkCta: 'Request console validation',
  orderNote: 'Ordering online reserves your offer. The installation is always prepared with us.',
  meetCta: 'Book a phone or video call',
  regulationCta: 'Discover PPWR Connect',
  articlesTitle: 'From the blog',
  articlesAll: 'See all articles',
  whoTitle: 'Closed-loop color control for offset, for 25 years.',
  whoBody: 'Rutherford connects offset press consoles to color measurement: Heidelberg Prinect and CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi, Ryobi.',
  whoStats: [['25+', 'years'], ['30+', 'countries'], ['1,000+', 'systems installed']],
  whoLink: 'Read the closed-loop guide',
  altPc: 'ColorLoop PC, a Lenovo ThinkCentre M90a delivered with ColorLoop installed',
  altSafe: 'The ColorLoop safe, locked',
};

const FR: Copy = {
  title: ['Client Rutherford ?', 'Passez à ColorLoop'],
  lead: 'Même presse, même pupitre.',
  promo3: '3 mois gratuits',
  primary: 'Passer à ColorLoop',
  secondary: 'Nouveau chez Rutherford ?',
  dotsAlt: 'Les cinq dots ColorLoop : rouge, rose, bleu, jaune et vert',
  pressesLabel: 'Compatible avec ces presses',
  clipsTitle: 'Sur de vraies presses.',
  clipsLead: '1 000+ systèmes dans 30+ pays.',
  clipsLink: 'Voir les témoignages clients',
  playFilm: 'Lancer le film',
  warnLabel: 'Cyber Resilience Act',
  warnTitle: 'Cyberattaques : un vieux logiciel ouvre la porte.',
  warnMark: 'Cyberattaques',
  warnBody: 'Avec l’IA, les cyberattaques vont plus vite. EasySet‑EasyLoop ou IntelliSet‑IntelliLoop ne sont pas protégés.',
  warnAnswer: 'ColorLoop l’est, et reste à jour pour votre sécurité.',
  warn: [
    ['Cyber Resilience Act', 'Le règlement UE 2024/2847 fait de la sécurité une exigence pour les logiciels connectés : signalement des vulnérabilités depuis le 11 septembre 2026, obligations principales au 11 décembre 2027.'],
    ['Mises à jour incluses', 'Logiciel, mises à jour et support sont compris dans l’abonnement.'],
  ],
  warnNote: 'Conçu pour le Cyber Resilience Act européen.',
  warnCta: 'Passer à ColorLoop',
  cfgTitle: 'Préparez votre ColorLoop.',
  cfgLead: 'Trois choix, puis la validation de votre console : Rutherford vérifie votre installation et vous rappelle pour préparer le passage à ColorLoop.',
  cfgPlan: 'Abonnement',
  cfgYearly: ['Annuel', '5 300 € HT par presse et par an'],
  cfgMonthly: ['Mensuel', '590 € HT par presse et par mois, sans engagement'],
  promo: 'Promotion · 3 mois gratuits',
  cfgPc: 'PC',
  cfgPcMine: ['Je garde mon PC', 'Windows 10 ou 11. ColorLoop s’y installe.'],
  cfgPcOurs: ['PC ColorLoop', 'Lenovo ThinkCentre M90a, Windows 11, ColorLoop installé. +1 650 € HT en une fois.'],
  cfgPresses: 'Presses',
  cfgToday: 'Aujourd’hui, HT',
  cfgThenYear: 'puis {x} par an',
  cfgThenMonth: 'puis {x} par mois',
  cfgLicense: 'Votre licence Rutherford reste la vôtre.',
  orderCta: 'Commander en ligne',
  checkCta: 'Demander une validation console',
  orderNote: 'La commande en ligne réserve votre offre. L’installation se prépare toujours avec nous.',
  meetCta: 'Prendre rendez-vous, par téléphone ou en visio',
  regulationCta: 'Découvrir PPWR Connect',
  articlesTitle: 'Le blog',
  articlesAll: 'Voir tous les articles',
  whoTitle: 'Le contrôle couleur closed-loop pour l’offset, depuis 25 ans.',
  whoBody: 'Rutherford relie les pupitres de presse offset à la mesure couleur : Heidelberg Prinect et CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi, Ryobi.',
  whoStats: [['25+', 'ans'], ['30+', 'pays'], ['1 000+', 'systèmes installés']],
  whoLink: 'Lire le guide du closed-loop',
  altPc: 'PC ColorLoop, un Lenovo ThinkCentre M90a livré avec ColorLoop installé',
  altSafe: 'Le coffre ColorLoop, verrouillé',
};

const DE: Copy = {
  title: ['Rutherford-Kunde?', 'Wechseln Sie zu ColorLoop'],
  lead: 'Gleiche Druckmaschine, gleiches Pult.',
  promo3: '3 Monate gratis',
  primary: 'Zu ColorLoop wechseln',
  secondary: 'Neu bei Rutherford?',
  dotsAlt: 'Die fünf ColorLoop-Dots: Rot, Rosa, Blau, Gelb und Grün',
  pressesLabel: 'Läuft auf diesen Druckmaschinen',
  clipsTitle: 'Auf echten Druckmaschinen.',
  clipsLead: '1.000+ Systeme in 30+ Ländern.',
  clipsLink: 'Kundenreferenzen ansehen',
  playFilm: 'Film abspielen',
  warnLabel: 'Cyber Resilience Act',
  warnTitle: 'Cyberangriffe: Alte Software öffnet die Tür.',
  warnMark: 'Cyberangriffe',
  warnBody: 'Mit KI werden Cyberangriffe schneller. Weder EasySet‑EasyLoop noch IntelliSet‑IntelliLoop ist geschützt.',
  warnAnswer: 'ColorLoop schon, und es bleibt für Ihre Sicherheit aktuell.',
  warn: [
    ['Cyber Resilience Act', 'Die EU-Verordnung 2024/2847 macht Sicherheit zur Pflicht für vernetzte Software: Meldung von Schwachstellen seit dem 11. September 2026, Hauptpflichten ab dem 11. Dezember 2027.'],
    ['Updates inklusive', 'Software, Updates und Support sind im Abonnement enthalten.'],
  ],
  warnNote: 'Entwickelt für den Cyber Resilience Act der EU.',
  warnCta: 'Zu ColorLoop wechseln',
  cfgTitle: 'Stellen Sie Ihr ColorLoop zusammen.',
  cfgLead: 'Drei Entscheidungen, dann die Konsolenvalidierung: Rutherford prüft Ihre Installation und ruft Sie an, um den Wechsel zu ColorLoop vorzubereiten.',
  cfgPlan: 'Abonnement',
  cfgYearly: ['Jährlich', '5.300 € pro Druckmaschine und Jahr'],
  cfgMonthly: ['Monatlich', '590 € pro Druckmaschine und Monat, ohne Bindung'],
  promo: 'Aktion · 3 Monate gratis',
  cfgPc: 'PC',
  cfgPcMine: ['Eigenen PC behalten', 'Windows 10 oder 11. ColorLoop wird darauf installiert.'],
  cfgPcOurs: ['ColorLoop-PC', 'Lenovo ThinkCentre M90a, Windows 11, ColorLoop installiert. +1.650 € einmalig.'],
  cfgPresses: 'Druckmaschinen',
  cfgToday: 'Heute, zzgl. MwSt.',
  cfgThenYear: 'danach {x} pro Jahr',
  cfgThenMonth: 'danach {x} pro Monat',
  cfgLicense: 'Ihre Rutherford-Lizenz bleibt Ihre.',
  orderCta: 'Online bestellen',
  checkCta: 'Konsolenvalidierung anfragen',
  orderNote: 'Die Online-Bestellung sichert Ihr Angebot. Die Installation bereiten wir immer gemeinsam mit Ihnen vor.',
  meetCta: 'Termin vereinbaren, per Telefon oder Video',
  regulationCta: 'PPWR Connect entdecken',
  articlesTitle: 'Aus dem Blog',
  articlesAll: 'Alle Artikel ansehen',
  whoTitle: 'Closed-Loop-Farbsteuerung für den Offsetdruck, seit 25 Jahren.',
  whoBody: 'Rutherford verbindet die Pulte von Offset-Druckmaschinen mit der Farbmessung: Heidelberg Prinect und CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi, Ryobi.',
  whoStats: [['25+', 'Jahre'], ['30+', 'Länder'], ['1.000+', 'installierte Systeme']],
  whoLink: 'Den Closed-Loop-Leitfaden lesen',
  altPc: 'ColorLoop-PC, ein Lenovo ThinkCentre M90a mit vorinstalliertem ColorLoop',
  altSafe: 'Der ColorLoop-Tresor, verriegelt',
};

const IT: Copy = {
  title: ['Cliente Rutherford?', 'Passi a ColorLoop'],
  lead: 'Stessa macchina, stesso pulpito.',
  promo3: '3 mesi gratis',
  primary: 'Passa a ColorLoop',
  secondary: 'Nuovo in Rutherford?',
  dotsAlt: 'I cinque dot ColorLoop: rosso, rosa, blu, giallo e verde',
  pressesLabel: 'Compatibile con queste macchine',
  clipsTitle: 'Su vere macchine da stampa.',
  clipsLead: '1.000+ sistemi in 30+ paesi.',
  clipsLink: 'Guardi le testimonianze dei clienti',
  playFilm: 'Avvia il video',
  warnLabel: 'Cyber Resilience Act',
  warnTitle: 'Cyberattacchi: un software datato apre la porta.',
  warnMark: 'Cyberattacchi',
  warnBody: 'Con l’IA, i cyberattacchi sono più rapidi. EasySet‑EasyLoop o IntelliSet‑IntelliLoop non sono protetti.',
  warnAnswer: 'ColorLoop sì, e resta aggiornato per la Sua sicurezza.',
  warn: [
    ['Cyber Resilience Act', 'Il regolamento UE 2024/2847 rende la sicurezza un requisito per il software connesso: segnalazione delle vulnerabilità dall’11 settembre 2026, obblighi principali dall’11 dicembre 2027.'],
    ['Aggiornamenti inclusi', 'Software, aggiornamenti e assistenza sono compresi nell’abbonamento.'],
  ],
  warnNote: 'Progettato per il Cyber Resilience Act europeo.',
  warnCta: 'Passa a ColorLoop',
  cfgTitle: 'Prepari il Suo ColorLoop.',
  cfgLead: 'Tre scelte, poi la validazione della Sua console: Rutherford verifica l’installazione e La richiama per preparare il passaggio a ColorLoop.',
  cfgPlan: 'Abbonamento',
  cfgYearly: ['Annuale', '5.300 € per macchina all’anno'],
  cfgMonthly: ['Mensile', '590 € per macchina al mese, senza vincoli'],
  promo: 'Promozione · 3 mesi gratis',
  cfgPc: 'PC',
  cfgPcMine: ['Tengo il mio PC', 'Windows 10 o 11. ColorLoop viene installato sul PC.'],
  cfgPcOurs: ['PC ColorLoop', 'Lenovo ThinkCentre M90a, Windows 11, ColorLoop installato. +1.650 € una tantum.'],
  cfgPresses: 'Macchine',
  cfgToday: 'Oggi, IVA esclusa',
  cfgThenYear: 'poi {x} all’anno',
  cfgThenMonth: 'poi {x} al mese',
  cfgLicense: 'La Sua licenza Rutherford resta Sua.',
  orderCta: 'Ordina online',
  checkCta: 'Richiedi validazione console',
  orderNote: 'L’ordine online riserva la Sua offerta. L’installazione si prepara sempre insieme a noi.',
  meetCta: 'Fissi un appuntamento, al telefono o in video',
  regulationCta: 'Scopri PPWR Connect',
  articlesTitle: 'Dal blog',
  articlesAll: 'Tutti gli articoli',
  whoTitle: 'Il controllo colore closed-loop per l’offset, da 25 anni.',
  whoBody: 'Rutherford collega i pulpiti delle macchine offset alla misura del colore: Heidelberg Prinect e CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi, Ryobi.',
  whoStats: [['25+', 'anni'], ['30+', 'paesi'], ['1.000+', 'sistemi installati']],
  whoLink: 'Legga la guida closed-loop',
  altPc: 'PC ColorLoop, un Lenovo ThinkCentre M90a consegnato con ColorLoop installato',
  altSafe: 'La cassaforte ColorLoop, chiusa',
};

const ES: Copy = {
  title: ['¿Cliente de Rutherford?', 'Pase a ColorLoop'],
  lead: 'Misma prensa, misma consola.',
  promo3: '3 meses gratis',
  primary: 'Pasar a ColorLoop',
  secondary: '¿Nuevo en Rutherford?',
  dotsAlt: 'Los cinco dots de ColorLoop: rojo, rosa, azul, amarillo y verde',
  pressesLabel: 'Compatible con estas prensas',
  clipsTitle: 'En prensas reales.',
  clipsLead: '1.000+ sistemas en 30+ países.',
  clipsLink: 'Ver los testimonios de clientes',
  playFilm: 'Ver el vídeo',
  warnLabel: 'Cyber Resilience Act',
  warnTitle: 'Ciberataques: un software antiguo abre la puerta.',
  warnMark: 'Ciberataques',
  warnBody: 'Con la IA, los ciberataques van más rápido. EasySet‑EasyLoop o IntelliSet‑IntelliLoop no están protegidos.',
  warnAnswer: 'ColorLoop sí, y se mantiene al día para su seguridad.',
  warn: [
    ['Cyber Resilience Act', 'El Reglamento UE 2024/2847 convierte la seguridad en un requisito para el software conectado: notificación de vulnerabilidades desde el 11 de septiembre de 2026, obligaciones principales a partir del 11 de diciembre de 2027.'],
    ['Actualizaciones incluidas', 'Software, actualizaciones y soporte están incluidos en la suscripción.'],
  ],
  warnNote: 'Diseñado para el Cyber Resilience Act europeo.',
  warnCta: 'Pasar a ColorLoop',
  cfgTitle: 'Prepare su ColorLoop.',
  cfgLead: 'Tres elecciones y, después, la validación de su consola: Rutherford comprueba su instalación y le llama para preparar el paso a ColorLoop.',
  cfgPlan: 'Suscripción',
  cfgYearly: ['Anual', '5.300 € por prensa y año'],
  cfgMonthly: ['Mensual', '590 € por prensa y mes, sin permanencia'],
  promo: 'Promoción · 3 meses gratis',
  cfgPc: 'PC',
  cfgPcMine: ['Conservo mi PC', 'Windows 10 u 11. ColorLoop se instala en él.'],
  cfgPcOurs: ['PC ColorLoop', 'Lenovo ThinkCentre M90a, Windows 11, ColorLoop instalado. +1.650 €, pago único.'],
  cfgPresses: 'Prensas',
  cfgToday: 'Hoy, sin IVA',
  cfgThenYear: 'después {x} al año',
  cfgThenMonth: 'después {x} al mes',
  cfgLicense: 'Su licencia Rutherford sigue siendo suya.',
  orderCta: 'Pedir en línea',
  checkCta: 'Solicitar validación de consola',
  orderNote: 'El pedido en línea reserva su oferta. La instalación se prepara siempre con nosotros.',
  meetCta: 'Reservar una llamada o videollamada',
  regulationCta: 'Descubrir PPWR Connect',
  articlesTitle: 'Del blog',
  articlesAll: 'Ver todos los artículos',
  whoTitle: 'Control del color closed-loop para offset, desde hace 25 años.',
  whoBody: 'Rutherford conecta las consolas de prensa offset con la medición del color: Heidelberg Prinect y CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi, Ryobi.',
  whoStats: [['25+', 'años'], ['30+', 'países'], ['1.000+', 'sistemas instalados']],
  whoLink: 'Leer la guía closed-loop',
  altPc: 'PC ColorLoop, un Lenovo ThinkCentre M90a entregado con ColorLoop instalado',
  altSafe: 'La caja fuerte ColorLoop, cerrada',
};

const PT: Copy = {
  title: ['Cliente Rutherford?', 'Mude para o ColorLoop'],
  lead: 'A mesma máquina, a mesma consola.',
  promo3: '3 meses grátis',
  primary: 'Mudar para o ColorLoop',
  secondary: 'Novo na Rutherford?',
  dotsAlt: 'Os cinco dots do ColorLoop: vermelho, rosa, azul, amarelo e verde',
  pressesLabel: 'Compatível com estas máquinas',
  clipsTitle: 'Em máquinas reais.',
  clipsLead: '1.000+ sistemas em 30+ países.',
  clipsLink: 'Ver os testemunhos de clientes',
  playFilm: 'Ver o vídeo',
  warnLabel: 'Cyber Resilience Act',
  warnTitle: 'Ciberataques: um software antigo abre a porta.',
  warnMark: 'Ciberataques',
  warnBody: 'Com a IA, os ciberataques são mais rápidos. EasySet‑EasyLoop ou IntelliSet‑IntelliLoop não estão protegidos.',
  warnAnswer: 'O ColorLoop está, e mantém‑se atualizado para a sua segurança.',
  warn: [
    ['Cyber Resilience Act', 'O Regulamento UE 2024/2847 torna a segurança um requisito para o software ligado à rede: notificação de vulnerabilidades desde 11 de setembro de 2026, obrigações principais a partir de 11 de dezembro de 2027.'],
    ['Atualizações incluídas', 'Software, atualizações e suporte estão incluídos na subscrição.'],
  ],
  warnNote: 'Concebido para o Cyber Resilience Act europeu.',
  warnCta: 'Mudar para o ColorLoop',
  cfgTitle: 'Prepare o seu ColorLoop.',
  cfgLead: 'Três escolhas e, depois, a validação da sua consola: a Rutherford verifica a sua instalação e liga-lhe para preparar a passagem para o ColorLoop.',
  cfgPlan: 'Subscrição',
  cfgYearly: ['Anual', '5.300 € por máquina e por ano'],
  cfgMonthly: ['Mensal', '590 € por máquina e por mês, sem fidelização'],
  promo: 'Promoção · 3 meses grátis',
  cfgPc: 'PC',
  cfgPcMine: ['Mantenho o meu PC', 'Windows 10 ou 11. O ColorLoop é instalado nele.'],
  cfgPcOurs: ['PC ColorLoop', 'Lenovo ThinkCentre M90a, Windows 11, ColorLoop instalado. +1.650 €, pagamento único.'],
  cfgPresses: 'Máquinas',
  cfgToday: 'Hoje, sem IVA',
  cfgThenYear: 'depois {x} por ano',
  cfgThenMonth: 'depois {x} por mês',
  cfgLicense: 'A sua licença Rutherford continua a ser sua.',
  orderCta: 'Encomendar online',
  checkCta: 'Pedir validação de consola',
  orderNote: 'A encomenda online reserva a sua oferta. A instalação prepara-se sempre connosco.',
  meetCta: 'Marcar uma chamada ou videochamada',
  regulationCta: 'Descobrir o PPWR Connect',
  articlesTitle: 'Do blog',
  articlesAll: 'Ver todos os artigos',
  whoTitle: 'Controlo de cor closed-loop para offset, há 25 anos.',
  whoBody: 'A Rutherford liga as consolas das máquinas offset à medição de cor: Heidelberg Prinect e CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi, Ryobi.',
  whoStats: [['25+', 'anos'], ['30+', 'países'], ['1.000+', 'sistemas instalados']],
  whoLink: 'Ler o guia closed-loop',
  altPc: 'PC ColorLoop, um Lenovo ThinkCentre M90a entregue com o ColorLoop instalado',
  altSafe: 'O cofre ColorLoop, fechado',
};

const ZH: Copy = {
  title: ['已在使用 Rutherford？', '升级到 ColorLoop'],
  lead: '沿用原有印刷机和控制台。',
  promo3: '免费使用 3 个月',
  primary: '升级到 ColorLoop',
  secondary: '初次了解 Rutherford？',
  dotsAlt: 'ColorLoop 的五个墨点，分别为红色、粉色、蓝色、黄色和绿色',
  pressesLabel: '兼容以下印刷机',
  clipsTitle: '走进印刷车间',
  clipsLead: '已在 30 多个国家安装 1,000 多套系统。',
  clipsLink: '观看客户分享',
  playFilm: '播放视频',
  clipTitles: ['Speedmaster XL 与 ColorLoop', '曼罗兰印刷机上的 ColorLoop', '海德堡速霸印刷机上的 ColorLoop'],
  warnLabel: '《网络韧性法案》',
  warnTitle: '网络攻击更容易利用旧版软件的漏洞',
  warnMark: '网络攻击',
  warnBody: '人工智能让网络攻击来得更快。EasySet‑EasyLoop 和 IntelliSet‑IntelliLoop 都缺少相应的防护。',
  warnAnswer: 'ColorLoop 内置安全防护，并持续更新。',
  warn: [
    ['《网络韧性法案》', '欧盟第 2024/2847 号法规对联网软件提出安全要求。漏洞报告义务自 2026 年 9 月 11 日起适用，主要义务自 2027 年 12 月 11 日起适用。'],
    ['包含软件更新', '订阅包含软件、更新和技术支持。'],
  ],
  warnNote: '按欧盟《网络韧性法案》的要求设计。',
  warnCta: '升级到 ColorLoop',
  cfgTitle: '配置您的 ColorLoop',
  cfgLead: '选好订阅方案、电脑和印刷机数量后，请提交控制台兼容性检查申请。Rutherford 将核对设备配置，并致电您安排升级。',
  cfgPlan: '订阅方案',
  cfgYearly: ['按年订阅', '每台印刷机每年 €5,300，未含税'],
  cfgMonthly: ['按月订阅', '每台印刷机每月 €590，未含税，可随时取消'],
  promo: '优惠 · 免费使用 3 个月',
  cfgPc: '电脑',
  cfgPcMine: ['使用现有电脑', '在您现有的 Windows 10 或 11 电脑上安装 ColorLoop。'],
  cfgPcOurs: ['ColorLoop 专用电脑', '联想 ThinkCentre M90a，搭载 Windows 11，预装 ColorLoop。每台一次性加收 €1,650。'],
  cfgPresses: '印刷机数量',
  cfgToday: '今日应付（未含税）',
  cfgThenYear: '之后每年 {x}',
  cfgThenMonth: '之后每月 {x}',
  cfgLicense: '您仍保留原有的 Rutherford 软件许可。',
  orderCta: '在线订购',
  checkCta: '申请检查控制台兼容性',
  orderNote: '在线订购可锁定优惠。我们会与您一起安排安装。',
  meetCta: '预约电话或视频会议',
  regulationCta: '了解 PPWR Connect',
  articlesTitle: '博客文章',
  articlesAll: '查看全部文章',
  whoTitle: '专注胶印闭环色彩控制 25 年',
  whoBody: 'Rutherford 将色彩测量设备与胶印机控制台连接起来，支持海德堡 Prinect 和 CP2000、小森、高宝 ErgoTronic、曼罗兰 ColorPilot、三菱和利优比。',
  whoStats: [['25+', '年经验'], ['30+', '个国家'], ['1,000+', '套系统已安装']],
  whoLink: '阅读闭环控制指南',
  altPc: '预装 ColorLoop 的 Lenovo ThinkCentre M90a 电脑',
  altSafe: '已上锁的 ColorLoop 保险箱',
};

const TH: Copy = {
  title: ['ใช้ Rutherford อยู่ใช่ไหม', 'เปลี่ยนมาใช้ ColorLoop'],
  lead: 'ใช้เครื่องพิมพ์และคอนโซลเดิมได้',
  promo3: 'ใช้ฟรี 3 เดือน',
  primary: 'เปลี่ยนมาใช้ ColorLoop',
  secondary: 'เพิ่งรู้จัก Rutherford ใช่ไหม',
  dotsAlt: 'จุดหมึกทั้งห้าของ ColorLoop สีแดง ชมพู น้ำเงิน เหลือง และเขียว',
  pressesLabel: 'เครื่องพิมพ์ที่รองรับ',
  clipsTitle: 'ดูการใช้งานบนเครื่องพิมพ์จริง',
  clipsLead: 'ติดตั้งแล้วกว่า 1,000 ระบบในกว่า 30 ประเทศ',
  clipsLink: 'ฟังประสบการณ์จากลูกค้า',
  playFilm: 'เล่นวิดีโอ',
  clipTitles: ['Speedmaster XL กับ ColorLoop', 'ColorLoop บนเครื่อง Manroland', 'ColorLoop บนเครื่อง Heidelberg Speedmaster'],
  warnLabel: 'กฎหมายว่าด้วยความมั่นคงปลอดภัยทางไซเบอร์ของสหภาพยุโรป',
  warnTitle: 'การโจมตีทางไซเบอร์ทำได้ง่ายขึ้นเมื่อใช้ซอฟต์แวร์เก่า',
  warnMark: 'การโจมตีทางไซเบอร์',
  warnBody: 'AI ช่วยให้การโจมตีทางไซเบอร์รวดเร็วขึ้น ทั้ง EasySet‑EasyLoop และ IntelliSet‑IntelliLoop ยังขาดการป้องกันภัยเหล่านี้',
  warnAnswer: 'ColorLoop มีระบบป้องกันและอัปเดตอย่างต่อเนื่องเพื่อความปลอดภัยของคุณ',
  warn: [
    ['Cyber Resilience Act', 'ข้อบังคับสหภาพยุโรป 2024/2847 กำหนดให้ซอฟต์แวร์ที่เชื่อมต่อเครือข่ายต้องมีความปลอดภัย โดยเริ่มรายงานช่องโหว่ตั้งแต่ 11 กันยายน ค.ศ. 2026 และปฏิบัติตามข้อกำหนดหลักตั้งแต่ 11 ธันวาคม ค.ศ. 2027'],
    ['รวมการอัปเดต', 'ค่าสมาชิกรวมซอฟต์แวร์ การอัปเดต และบริการช่วยเหลือ'],
  ],
  warnNote: 'ออกแบบตามกฎหมาย Cyber Resilience Act ของสหภาพยุโรป',
  warnCta: 'เปลี่ยนมาใช้ ColorLoop',
  cfgTitle: 'เลือกชุด ColorLoop ของคุณ',
  cfgLead: 'เลือกแผนสมาชิก คอมพิวเตอร์ และจำนวนเครื่องพิมพ์ จากนั้นส่งคำขอตรวจสอบคอนโซล ทีม Rutherford จะตรวจสอบอุปกรณ์และโทรกลับเพื่อนัดหมายการติดตั้ง',
  cfgPlan: 'แผนสมาชิก',
  cfgYearly: ['รายปี', '€5,300 ต่อเครื่องต่อปี ไม่รวมภาษีมูลค่าเพิ่ม'],
  cfgMonthly: ['รายเดือน', '€590 ต่อเครื่องต่อเดือน ไม่รวมภาษีมูลค่าเพิ่ม ยกเลิกได้ทุกเมื่อ'],
  promo: 'โปรโมชัน · ฟรี 3 เดือน',
  cfgPc: 'คอมพิวเตอร์',
  cfgPcMine: ['ใช้คอมพิวเตอร์เดิม', 'ติดตั้ง ColorLoop บนเครื่องเดิมที่ใช้ Windows 10 หรือ 11'],
  cfgPcOurs: ['คอมพิวเตอร์ ColorLoop', 'Lenovo ThinkCentre M90a พร้อม Windows 11 และ ColorLoop จ่ายเพิ่มครั้งเดียว €1,650 ต่อเครื่อง'],
  cfgPresses: 'จำนวนเครื่องพิมพ์',
  cfgToday: 'ชำระวันนี้ ไม่รวมภาษีมูลค่าเพิ่ม',
  cfgThenYear: 'จากนั้นจ่ายปีละ {x}',
  cfgThenMonth: 'จากนั้นจ่ายเดือนละ {x}',
  cfgLicense: 'คุณยังคงถือสิทธิ์ใช้งาน Rutherford เดิม',
  orderCta: 'สั่งซื้อออนไลน์',
  checkCta: 'ขอตรวจสอบคอนโซล',
  orderNote: 'สั่งซื้อออนไลน์เพื่อจองข้อเสนอ ทีมงานจะวางแผนการติดตั้งร่วมกับคุณทุกครั้ง',
  meetCta: 'นัดคุยทางโทรศัพท์หรือวิดีโอ',
  regulationCta: 'รู้จัก PPWR Connect',
  articlesTitle: 'บทความจากบล็อก',
  articlesAll: 'ดูบทความทั้งหมด',
  whoTitle: '25 ปีของการควบคุมสีแบบวงปิดในงานพิมพ์ออฟเซต',
  whoBody: 'Rutherford เชื่อมระบบวัดสีเข้ากับคอนโซลเครื่องพิมพ์ออฟเซต ทั้ง Heidelberg Prinect และ CP2000, Komori, Koenig & Bauer ErgoTronic, Manroland ColorPilot, Mitsubishi และ Ryobi',
  whoStats: [['25+', 'ปี'], ['30+', 'ประเทศ'], ['1,000+', 'ระบบที่ติดตั้ง']],
  whoLink: 'อ่านคู่มือระบบควบคุมสีแบบวงปิด',
  altPc: 'พีซี ColorLoop รุ่น Lenovo ThinkCentre M90a พร้อมติดตั้ง ColorLoop',
  altSafe: 'ตู้นิรภัย ColorLoop ที่ล็อกอยู่',
};

const COPY: Record<SiteLocale, Copy> = { en: EN, fr: FR, de: DE, it: IT, es: ES, pt: PT, zh: ZH, th: TH };

function useCopy() {
  const { locale, siteLocale } = useLanguage();
  return { locale: siteLocale, fallbackLocale: locale, t: COPY[siteLocale], upgradeUrl: colorloopUrl(locale, 'rutherford-customers#subscribe') };
}

/* ---------- colorloop.ai's scripts: plain script tags, appended once the markup is on the page ---------- */
function useScripts(srcs: string[]) {
  useEffect(() => {
    let cancelled = false;
    const added: HTMLScriptElement[] = [];
    (async () => {
      for (const src of srcs) {
        if (cancelled) return;
        await new Promise<void>((resolve) => {
          const el = document.createElement('script');
          el.src = src;
          el.onload = () => resolve();
          el.onerror = () => resolve();
          document.body.appendChild(el);
          added.push(el);
        });
      }
    })();
    return () => { cancelled = true; added.forEach((el) => el.remove()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/* ---------- The press films play on their own once in view ---------- */
function useClipsAutoplay() {
  useEffect(() => {
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('.clh-clip video'));
    if (!videos.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) {
          if (!v.src) v.src = v.dataset.src ?? '';
          v.play().catch(() => {});
        } else v.pause();
      });
    }, { threshold: 0.35 });
    videos.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, []);
}

/* ---------- The story: colorloop.ai's own section and script ---------- */
function Story({ locale }: { locale: Locale }) {
  const html = STORY_MARKUP[locale === 'fr' ? 'fr' : 'en'];
  useScripts(['/colorloop-story/motion.js', '/colorloop-story/home-story.js']);
  return (
    <>
      <link rel="stylesheet" href="/colorloop-story/home-story.css" />
      <div className="clh-story" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

/* ---------- Prepare your ColorLoop: plan, PC, presses, then order ---------- */
const PRICE = { yearly: 5300, monthly: 590, pc: 1650 };

function Configurator({ locale, t, upgradeUrl, checkUrl }: { locale: SiteLocale; t: Copy; upgradeUrl: string; checkUrl: string }) {
  const [plan, setPlan] = useState<'yearly' | 'monthly'>('yearly');
  const [pc, setPc] = useState<'mine' | 'ours'>('ours');
  const [presses, setPresses] = useState(1);
  const money = (n: number) => (locale === 'en' || locale === 'zh' || locale === 'th' ? `€${n.toLocaleString('en-US')}` : `${n.toLocaleString(locale === 'fr' ? 'fr-FR' : 'de-DE')} €`);
  const recurring = (plan === 'yearly' ? PRICE.yearly : PRICE.monthly) * presses;
  const today = recurring + (pc === 'ours' ? PRICE.pc * presses : 0);
  const then = (plan === 'yearly' ? t.cfgThenYear : t.cfgThenMonth).replace('{x}', money(recurring));
  // The console validation carries the offer chosen here, so the team sees it with the lead.
  const offer = [plan === 'yearly' ? t.cfgYearly[0] : t.cfgMonthly[0], pc === 'ours' ? t.cfgPcOurs[0] : t.cfgPcMine[0], `${t.cfgPresses} ${presses}`].join(' · ');
  const validationUrl = `${checkUrl}?offer=${encodeURIComponent(offer)}#submit`;

  const Option = ({ on, onClick, label, detail, promo }: { on: boolean; onClick: () => void; label: string; detail: string; promo?: string }) => (
    <button type="button" className="clh-opt" aria-pressed={on} onClick={onClick}>
      <span className="clh-opt-check" aria-hidden="true" />
      <span className="clh-opt-body">
        <strong>{label}{promo ? <em className="clh-promo">{promo}</em> : null}</strong>
        <span>{detail}</span>
      </span>
    </button>
  );

  return (
    <section className="clh-cfg" id="prepare" aria-labelledby="clh-cfg-title">
      <div className="clh-wrap clh-cfg-grid">
        <div className="clh-cfg-copy">
          <h2 id="clh-cfg-title" className="clh-h2">{t.cfgTitle}</h2>
          <p className="clh-body">{t.cfgLead}</p>
          <img className="clh-cfg-pc" src={`${IMG}/pc-colorloop.webp`} alt={t.altPc} width={1200} height={763} loading="lazy" />
        </div>
        <div className="clh-cfg-form">
          <p className="clh-cfg-k">{t.cfgPlan}</p>
          <div className="clh-opts">
            <Option on={plan === 'yearly'} onClick={() => setPlan('yearly')} label={t.cfgYearly[0]} detail={t.cfgYearly[1]} promo={t.promo} />
            <Option on={plan === 'monthly'} onClick={() => setPlan('monthly')} label={t.cfgMonthly[0]} detail={t.cfgMonthly[1]} />
          </div>
          <p className="clh-cfg-k">{t.cfgPc}</p>
          <div className="clh-opts">
            <Option on={pc === 'mine'} onClick={() => setPc('mine')} label={t.cfgPcMine[0]} detail={t.cfgPcMine[1]} />
            <Option on={pc === 'ours'} onClick={() => setPc('ours')} label={t.cfgPcOurs[0]} detail={t.cfgPcOurs[1]} />
          </div>
          <p className="clh-cfg-k">{t.cfgPresses}</p>
          <div className="clh-stepper" role="group" aria-label={t.cfgPresses}>
            <button type="button" aria-label="-" onClick={() => setPresses((n) => Math.max(1, n - 1))} disabled={presses <= 1}>−</button>
            <output>{presses}</output>
            <button type="button" aria-label="+" onClick={() => setPresses((n) => Math.min(10, n + 1))} disabled={presses >= 10}>+</button>
          </div>
          <div className="clh-total">
            <p><span>{t.cfgToday}</span><strong>{money(today)}</strong><span>{then}</span></p>
            <p className="clh-fine">{t.cfgLicense}</p>
            <div className="clh-actions clh-actions-left">
              <a className="clh-btn clh-btn-ink" href={validationUrl}>{t.checkCta}</a>
              <a className="clh-btn clh-btn-outline" href={upgradeUrl}>{t.orderCta}</a>
            </div>
            <p className="clh-fine">{t.orderNote}</p>
            <a className="clh-textlink" href={MEET_URL} target="_blank" rel="noopener">{t.meetCta}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- PPWR and DPP, as plain text ---------- */
function Regulation() {
  const { locale, t } = useCopy();
  const c = (PPWR_COPY as Record<SiteLocale, { title: string; tagline: string; ppwrTitle: string; ppwrBody: string; dppTitle: string; dppBody: string }>)[locale];
  return (
    <section className="clh-reg" id="ppwr" aria-labelledby="clh-reg-title">
      <div className="clh-wrap clh-reg-grid">
        <div>
          <h2 id="clh-reg-title" className="clh-h2">{c.title}</h2>
          <p className="clh-body">{c.tagline}</p>
          <a className="clh-btn clh-btn-outline" href={homeLink('ppwr-section.ppwrConnect')} target="_blank" rel="noreferrer">{t.regulationCta}</a>
        </div>
        <dl className="clh-reg-list">
          <div><dt>{c.ppwrTitle}</dt><dd>{c.ppwrBody}</dd></div>
          <div><dt>{c.dppTitle}</dt><dd>{c.dppBody}</dd></div>
        </dl>
      </div>
    </section>
  );
}

/* ---------- ROI: colorloop.ai's estimator (FX), verbatim ---------- */
function Roi({ locale, checkUrl }: { locale: SiteLocale; checkUrl: string }) {
  const html = ROI_MARKUP[locale].replace('https://rutherford.fr/console-validation', checkUrl);
  useScripts(['/colorloop-story/press-schematic.js', '/colorloop-story/pricing-roi.js']);
  return (
    <>
      <link rel="stylesheet" href="/colorloop-story/pricing-roi.css" />
      <div className="clh-roi" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

/* ---------- The latest articles, as a list ---------- */
type Article = { slug: string; title: string; excerpt: string; image: string; category: string; publishedAt?: string; review?: boolean; i18n?: Record<string, { title?: string; excerpt?: string }> };
// Every validated article, newest first; undated ones keep their order at the end.
const LATEST = (ARTICLES as Article[]).filter((a) => !a.review).sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

function Articles() {
  const { locale, t } = useCopy();
  const previews: Record<string, Pick<Article, 'category' | 'title' | 'excerpt'>> =
    locale === 'zh' || locale === 'th' ? BLOG_COPY[locale].previews : {};
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <section className="clh-articles" id="articles" aria-labelledby="clh-articles-title">
      <div className="clh-wrap">
        <h2 id="clh-articles-title" className="clh-h2">{t.articlesTitle}</h2>
        <div className="clh-posts">
          {LATEST.slice(0, 6).map((a) => (
            <article key={a.slug} className="clh-post">
              <a href={localPath(locale, `/blog/${a.slug}`)}>
                <img src={a.image} alt={a.i18n?.[locale]?.title ?? a.title} loading="lazy" width={240} height={160} />
                <div>
                  <p className="clh-post-meta">
                    <span>{previews[a.slug]?.category ?? a.category}</span>
                    {locale === 'zh' || locale === 'th' ? <span>{BLOG_COPY[locale].inEnglish}</span> : null}
                    {a.publishedAt ? <time dateTime={a.publishedAt}>{fmt.format(new Date(a.publishedAt))}</time> : null}
                  </p>
                  <h3>{previews[a.slug]?.title ?? a.i18n?.[locale]?.title ?? a.title}</h3>
                  <p className="clh-post-excerpt">{previews[a.slug]?.excerpt ?? a.i18n?.[locale]?.excerpt ?? a.excerpt}</p>
                </div>
              </a>
            </article>
          ))}
        </div>
        <a className="clh-btn clh-btn-outline clh-posts-all" href={localPath(locale, '/blog')}>{t.articlesAll}</a>
      </div>
    </section>
  );
}

// The Rutherford blocks that stay, in this order (4 Nov 2026, Hugues: unclog the page).
// Dropped: the old ColorLoop block, the ROI teaser, the audiences, the slim band, the outcomes, the team; who we are is redrawn. Hidden ids from /dev/edit still apply.
const ORDER = [
  'roi',
  'case-studies-showcase',
  'brand-explainer-section',
  'ppwr-section',
  'articles',
];

function WarnArt({ cta, href, alt }: { cta: string; href: string; alt: string }) {
  // The ColorLoop safe (FX, 8 Dec 2026: the safe rather than the padlock, the same safe as on the ColorConnect
  // page, engraved ColorLoop). Its wheel turns while the safe comes up the lower part of the screen, then it
  // locks with a short snap and a light sweep before it reaches the middle. The Switch to ColorLoop button sits
  // under it the whole time.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.setProperty('--open', '0');
      el.classList.add('is-locked', 'is-instant');
      return;
    }
    let first = true;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = (el.firstElementChild as HTMLElement).getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 while the safe's centre is at 95 % of the screen height, 1 (locked) once it is up at 62 %
      const p = Math.min(1, Math.max(0, (vh * 0.95 - (r.top + r.height / 2)) / (vh * 0.33)));
      el.style.setProperty('--open', String(Math.pow(1 - p, 3)));
      const locked = p >= 1;
      // page opened lower down: the safe is already locked, no snap; it plays again after scrolling back up
      if (first) el.classList.toggle('is-instant', locked);
      else if (!locked) el.classList.remove('is-instant');
      first = false;
      el.classList.toggle('is-locked', locked);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="clh-lockwrap" ref={ref}>
      <div className="clh-lock3d" aria-hidden="true">
        <img className="clh-lock3d-body" src="/images/security/safe-body-colorloop.webp" alt={alt} width={1000} height={1000} loading="lazy" />
        <img className="clh-safe-wheel" src="/images/colorconnect/safe-wheel-cc.webp" alt="" width={1000} height={1000} loading="lazy" />
        <span className="clh-lock3d-sheen" />
      </div>
      <a className="clh-btn clh-lock-cta" href={href}>{cta}</a>
    </div>
  );
}

export function ColorLoopHome({ tone = 'light' }: { tone?: 'night' | 'light' }) {
  const { locale, fallbackLocale, t, upgradeUrl } = useCopy();
  const discoverUrl = colorloopUrl(fallbackLocale);
  const checkUrl = localPath(locale, '/console-validation');
  const layout = HOME_LAYOUT as { order: string[]; hidden: string[] };
  const order = ORDER.filter((id) => !layout.hidden.includes(id));
  useClipsAutoplay();
  useScripts(['/colorloop-story/dots-hero.js']);

  return (
    <main className={`page-shell clh ${tone === 'light' ? 'clh-light' : ''}`} id="top">
      <SiteNav current="home" />

      <link rel="stylesheet" href="/colorloop-story/dots-hero.css" />
      <section className="clh-hero hero dots-hero" data-dh aria-labelledby="clh-title">
        <div className="dh-night">
          <div className="clh-raw" dangerouslySetInnerHTML={{ __html: HERO_BOOT }} />
          <img className="dh-wm clh-wordmark" src={`${IMG}/${tone === 'light' ? 'logo.png' : 'logo-white.png'}`} alt="ColorLoop" width={1207} height={268} />
          <div className="clh-copy">
            <h1 id="clh-title" className="clh-title">
              {t.title[0]}
              <br />
              {t.title[1]}
              <span className="clh-dot" aria-hidden="true">{locale === 'zh' ? '。' : '.'}</span>
            </h1>
            <p className="clh-lead">{t.lead} <span className="clh-promo clh-promo-hero">{t.promo3}</span></p>
            <div className="clh-actions">
              <a className="clh-btn" href="#prepare">{t.primary}</a>
              <a className="clh-textlink" href={discoverUrl}>{t.secondary}</a>
            </div>
          </div>
          <div className="clh-raw" dangerouslySetInnerHTML={{ __html: HERO_DOTS }} />
        </div>

        <div className="clh-presses">
          <div className="clh-marquee" aria-hidden="true">
            <ul>
              {[...PRESSES, ...PRESSES].map(([file, name], i) => (
                <li key={`${file}-${i}`}><img src={`${IMG}/presses/${file}.webp`} alt={i < PRESSES.length ? name : ''} loading="lazy" /></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="clh-clips-band">
          <div className="clh-wrap clh-clips">
            <div className="clh-clips-copy">
              <h2 className="clh-h2">{t.clipsTitle}</h2>
              <p className="clh-body">{t.clipsLead}</p>
              <a className="clh-faces-link" href="#cases">
                <span className="clh-faces" aria-hidden="true">
                  {FACES.map((id) => <img key={id} src={`${IMG}/faces/face-${id}.webp`} alt="" width={96} height={96} loading="lazy" />)}
                </span>
                <span>{t.clipsLink}</span>
              </a>
            </div>
            <ul className="clh-clip-list">
              {CLIPS.map((c, i) => (
                <li key={c.yt}>
                  <a className="clh-clip" href={`https://www.youtube.com/shorts/${c.yt}`} target="_blank" rel="noopener" aria-label={`${t.playFilm}: ${t.clipTitles?.[i] ?? c.title}, ${c.length}`}>
                    <video muted loop playsInline preload="none" poster={`${IMG}/clips/${c.file}-poster.webp`} data-src={`${IMG}/clips/${c.file}.mp4`} aria-hidden="true" tabIndex={-1} />
                    <span className="clh-clip-t"><i aria-hidden="true" /><b>{t.clipTitles?.[i] ?? c.title}</b><span>{c.length}</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>


      <section className="clh-warn clh-warn-calm" aria-labelledby="clh-warn-title" role="region">
        <div className="clh-wrap">
          <div className="clh-warn-grid">
            <div className="clh-warn-copy">
              <h2 id="clh-warn-title">
                {t.warnTitle.startsWith(t.warnMark) ? (
                  <>
                    <mark className="clh-mark">{t.warnMark}</mark>
                    {t.warnTitle.slice(t.warnMark.length)}
                  </>
                ) : (
                  t.warnTitle
                )}
              </h2>
              <p className="clh-warn-body">{t.warnBody}</p>
              <p className="clh-warn-answer">{t.warnAnswer}</p>
              <p className="clh-warn-cra">
                <a href={CRA_URL} rel="noopener">{t.warnNote}</a>
              </p>
            </div>
            <WarnArt cta={t.warnCta} href="#prepare" alt={t.altSafe} />
          </div>
        </div>
      </section>

      <Configurator locale={locale} t={t} upgradeUrl={upgradeUrl} checkUrl={checkUrl} />

      {order.map((id) => {
        if (id === 'roi') return <Roi key={locale} locale={locale} checkUrl={checkUrl} />;
        if (id === 'articles') return <Articles key={id} />;
        const Section = SECTIONS[id as keyof typeof SECTIONS];
        return Section ? <Section key={id} /> : null;
      })}

      <SiteFooter />
    </main>
  );
}

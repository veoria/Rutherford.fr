'use client';

import { ChangeEvent, DragEvent, FormEvent, useEffect, useState } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';
import { type SiteLocale, useLanguage } from '@/components/language-provider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { SUPPORT_COUNTRIES, type SupportCountry } from '@/lib/support-countries';
import { localizeHref } from '@/lib/home-links';

type SupportUploadId = 'support1' | 'support2' | 'support3';
type FileMap = Record<SupportUploadId, File | null>;
type PreviewMap = Record<SupportUploadId, string>;

const emptyFiles: FileMap = { support1: null, support2: null, support3: null };
const emptyPreviews: PreviewMap = { support1: '', support2: '', support3: '' };

// Map a free-form country (IP geo / profile) onto the Asana Country options.
const COUNTRY_ALIASES: Record<string, string> = {
  'united states': 'USA',
  'united states of america': 'USA',
  us: 'USA',
  usa: 'USA',
  'united kingdom': 'UK',
  'great britain': 'UK',
  england: 'UK',
  gb: 'UK',
  uk: 'UK',
  deutschland: 'Germany',
  allemagne: 'Germany',
  germany: 'Germany',
  espagne: 'Spain',
  'españa': 'Spain',
  italie: 'Italy',
  italia: 'Italy',
  japon: 'Japan',
  chine: 'China',
  inde: 'India',
  mexique: 'Mexico',
  russie: 'Russia',
  'arabie saoudite': 'Saudi Arabia',
  'afrique du sud': 'South Africa',
  emirats: 'UAE',
  'united arab emirates': 'UAE',
};

function mapCountry(raw?: string | null): string | null {
  if (!raw) return null;
  const v = raw.trim();
  if (!v) return null;
  const exact = (SUPPORT_COUNTRIES as readonly string[]).find((c) => c.toLowerCase() === v.toLowerCase());
  if (exact) return exact;
  return COUNTRY_ALIASES[v.toLowerCase()] ?? null;
}

type PhotoCard = { title: string; desc: string };
type FaqItem = { q: string; a: string };

type Copy = {
  kicker: string;
  title: string;
  tagline: string;
  phoneLine: string;
  ctaPrimary: string;
  ctaSecondary: string;
  reassure: string[];
  formTitle: string;
  signedInPrefix: string;
  loginPrompt: string;
  emailLabel: string;
  emailPh: string;
  companyLabel: string;
  companyPh: string;
  anydeskLabel: string;
  anydeskPh: string;
  countryLabel: string;
  countryPlaceholder: string;
  countries?: Record<SupportCountry, string>;
  errEmail?: string;
  subjectLabel: string;
  subjectPh: string;
  anydeskHelpTitle: string;
  anydeskHelp: string;
  problemLabel: string;
  problemPh: string;
  photosTitle: string;
  dropHint: string;
  photoAdded: string;
  replace: string;
  photoCards: [PhotoCard, PhotoCard, PhotoCard];
  submit: string;
  sending: string;
  submitHint: string;
  errFields: string;
  errGeneric: string;
  nextTitle: string;
  nextSteps: [string, string, string];
  faqTitle: string;
  faq: FaqItem[];
  successTitle: string;
  successRefPre: string;
  successBody: string;
  copyLabel: string;
  copiedLabel: string;
  trackCta: string;
  backHome: string;
};

const COPY: Record<SiteLocale, Copy> = {
  zh: {
    kicker: '技术支持',
    title: '我们来帮您解决问题',
    tagline: '为您的印刷车间提供远程支持。',
    phoneLine: '用手机拍下现场照片，直接发送给我们。',
    ctaPrimary: '提交工单',
    ctaSecondary: '联系技术专家',
    reassure: ['专业技术团队', '1 个工作日内回复', '经您同意后才会连接', '无需签约'],
    formTitle: '您遇到了什么问题？',
    signedInPrefix: '当前登录账户',
    loginPrompt: '已有 Rutherford 账户？登录后可自动填写您的信息。',
    emailLabel: '电子邮箱',
    emailPh: 'name@example.com',
    companyLabel: '公司',
    companyPh: '公司名称',
    anydeskLabel: 'AnyDesk 地址',
    anydeskPh: '例如 123 456 789',
    countryLabel: '国家或地区',
    countryPlaceholder: '请选择所在国家或地区',
    countries: {
      Mexico: '墨西哥', Chile: '智利', India: '印度', China: '中国', France: '法国', UK: '英国',
      USA: '美国', Italy: '意大利', Spain: '西班牙', Russia: '俄罗斯', Thailand: '泰国', Japan: '日本',
      Germany: '德国', Uruguay: '乌拉圭', 'South Africa': '南非', 'Saudi Arabia': '沙特阿拉伯',
      UAE: '阿拉伯联合酋长国', Indonesia: '印度尼西亚', Nouméa: '努美阿', Other: '其他',
    },
    subjectLabel: '主题',
    subjectPh: '请简述问题',
    anydeskHelpTitle: '什么是 AnyDesk？',
    anydeskHelp: 'AnyDesk 可让技术人员查看您的屏幕，帮助排查问题。请从 anydesk.com 免费下载并打开软件，复制“此工作台”下方的 9 位数字地址。您在本机接受请求后，连接才会建立。',
    problemLabel: '问题描述',
    problemPh: '哪台印刷机或哪款软件出现了什么问题？问题从何时开始？您可以用中文描述，如用英文，我们通常能更快回复。',
    photosTitle: '添加照片（选填）',
    dropHint: '拍照或将照片拖到此处',
    photoAdded: '已添加照片',
    replace: '更换',
    photoCards: [
      { title: '完整屏幕', desc: '请拍下整个屏幕，保留周围的界面信息。' },
      { title: '错误提示', desc: '如出现红色提示框，请点开并拍下完整的错误信息。' },
      { title: '补充照片', desc: '可添加有助于我们了解问题的其他照片。' },
    ],
    submit: '提交支持请求',
    sending: '正在发送…',
    submitHint: '您可以直接用手机拍照上传。',
    errFields: '请填写电子邮箱、主题和问题描述。',
    errEmail: '请输入有效的电子邮箱地址。',
    errGeneric: '提交失败，请重试。',
    nextTitle: '提交后会发生什么？',
    nextSteps: [
      '技术团队会查看您的问题描述和照片。',
      '我们会与您联系。经您同意后，才会通过 AnyDesk 连接。',
      '我们会持续跟进，直到问题解决。您可以登录账户查看进度。',
    ],
    faqTitle: '常见问题',
    faq: [
      { q: 'AnyDesk 是什么？使用安全吗？', a: 'AnyDesk 是一款远程访问工具。技术人员可以查看印刷机控制台的屏幕，帮助您排查问题。只有您在本机接受请求后才会建立连接，您随时可以断开。可在 anydesk.com 免费下载。' },
      { q: '在哪里查看 AnyDesk 地址？', a: '在控制台电脑上打开 AnyDesk，将“此工作台”下方的 9 位数字地址复制到表单中。' },
      { q: '多久能收到回复？', a: '我们会在 1 个工作日内回复，通常会更快。请保留工单编号，方便后续查询。' },
      { q: '如何跟踪工单进度？', a: '登录 Rutherford 账户，在“我的账户 → 技术支持”中查看所有工单及其状态。每次状态更新时，我们也会发送邮件通知您。' },
    ],
    successTitle: '已收到您的请求，感谢您。',
    successRefPre: '工单编号',
    successBody: '确认邮件已发送。技术团队会尽快与您联系。',
    copyLabel: '复制',
    copiedLabel: '已复制',
    trackCta: '查看工单进度',
    backHome: '返回 rutherford.fr 首页',
  },
  th: {
    kicker: 'ฝ่ายช่วยเหลือ',
    title: 'เราพร้อมช่วยคุณ',
    tagline: 'บริการช่วยเหลือทางไกลสำหรับโรงพิมพ์ของคุณ',
    phoneLine: 'ถ่ายรูปแล้วส่งจากมือถือได้ทันที',
    ctaPrimary: 'แจ้งปัญหา',
    ctaSecondary: 'คุยกับผู้เชี่ยวชาญ',
    reassure: ['ทีมผู้เชี่ยวชาญ', 'ตอบกลับภายใน 1 วันทำการ', 'เชื่อมต่อเมื่อคุณอนุญาตเท่านั้น', 'ไม่มีข้อผูกมัด'],
    formTitle: 'ให้เราช่วยเรื่องอะไรดี',
    signedInPrefix: 'เข้าสู่ระบบด้วย',
    loginPrompt: 'มีบัญชี Rutherford แล้วใช่ไหม เข้าสู่ระบบเพื่อกรอกข้อมูลให้อัตโนมัติ',
    emailLabel: 'อีเมล',
    emailPh: 'name@example.com',
    companyLabel: 'บริษัท',
    companyPh: 'ชื่อบริษัทของคุณ',
    anydeskLabel: 'หมายเลข AnyDesk',
    anydeskPh: 'เช่น 123 456 789',
    countryLabel: 'ประเทศหรือภูมิภาค',
    countryPlaceholder: 'เลือกประเทศหรือภูมิภาค',
    countries: {
      Mexico: 'เม็กซิโก', Chile: 'ชิลี', India: 'อินเดีย', China: 'จีน', France: 'ฝรั่งเศส', UK: 'สหราชอาณาจักร',
      USA: 'สหรัฐอเมริกา', Italy: 'อิตาลี', Spain: 'สเปน', Russia: 'รัสเซีย', Thailand: 'ไทย', Japan: 'ญี่ปุ่น',
      Germany: 'เยอรมนี', Uruguay: 'อุรุกวัย', 'South Africa': 'แอฟริกาใต้', 'Saudi Arabia': 'ซาอุดีอาระเบีย',
      UAE: 'สหรัฐอาหรับเอมิเรตส์', Indonesia: 'อินโดนีเซีย', Nouméa: 'นูเมอา', Other: 'อื่น ๆ',
    },
    subjectLabel: 'หัวข้อ',
    subjectPh: 'สรุปปัญหาสั้น ๆ',
    anydeskHelpTitle: 'AnyDesk คืออะไร',
    anydeskHelp: 'AnyDesk ช่วยให้ทีมงานเห็นหน้าจอของคุณและแก้ปัญหาได้เร็วขึ้น ดาวน์โหลดฟรีจาก anydesk.com เปิดโปรแกรม แล้วคัดลอกหมายเลข 9 หลักใต้ “Your Desk” การเชื่อมต่อจะเริ่มเมื่อคุณกดยอมรับคำขอบนเครื่องเท่านั้น',
    problemLabel: 'อธิบายปัญหาที่พบ',
    problemPh: 'เกิดอะไรขึ้นกับเครื่องพิมพ์หรือซอฟต์แวร์ใด และเริ่มเป็นตั้งแต่เมื่อไร เขียนเป็นภาษาไทยได้ หากเขียนเป็นภาษาอังกฤษ เราจะตอบกลับได้เร็วขึ้น',
    photosTitle: 'เพิ่มรูปภาพ (ไม่บังคับ)',
    dropHint: 'ถ่ายรูปหรือลากรูปมาวาง',
    photoAdded: 'เพิ่มรูปแล้ว',
    replace: 'เปลี่ยนรูป',
    photoCards: [
      { title: 'ภาพเต็มหน้าจอ', desc: 'ถ่ายให้เห็นทั้งหน้าจอและบริเวณรอบจุดที่มีปัญหา' },
      { title: 'ข้อความแจ้งข้อผิดพลาด', desc: 'หากเห็นกรอบสีแดง ให้แตะเพื่อเปิดและถ่ายรูปข้อความทั้งหมด' },
      { title: 'รูปเพิ่มเติม', desc: 'เพิ่มรูปอื่นที่ช่วยให้เราเข้าใจปัญหาได้เร็วขึ้น' },
    ],
    submit: 'ส่งคำขอความช่วยเหลือ',
    sending: 'กำลังส่ง…',
    submitHint: 'ถ่ายรูปและอัปโหลดจากมือถือได้โดยตรง',
    errFields: 'โปรดกรอกอีเมล หัวข้อ และรายละเอียดของปัญหา',
    errEmail: 'โปรดกรอกอีเมลที่ถูกต้อง',
    errGeneric: 'ส่งคำขอไม่สำเร็จ โปรดลองอีกครั้ง',
    nextTitle: 'หลังจากส่งคำขอแล้วจะเป็นอย่างไร',
    nextSteps: [
      'ทีมงานจะตรวจสอบคำขอและรูปภาพของคุณ',
      'เราจะติดต่อกลับและเชื่อมต่อผ่าน AnyDesk เมื่อคุณอนุญาตเท่านั้น',
      'เราจะติดตามจนกว่าจะแก้ปัญหาได้ คุณดูความคืบหน้าได้ในบัญชีของคุณ',
    ],
    faqTitle: 'คำถามที่พบบ่อย',
    faq: [
      { q: 'AnyDesk คืออะไร ปลอดภัยไหม', a: 'AnyDesk เป็นโปรแกรมเข้าถึงเครื่องจากระยะไกล ช่วยให้ทีมงานเห็นหน้าจอคอนโซลและแก้ปัญหาได้เร็วขึ้น คุณต้องกดยอมรับบนเครื่องก่อนจึงจะเริ่มเชื่อมต่อ และยุติการเชื่อมต่อได้ทุกเมื่อ ดาวน์โหลดฟรีที่ anydesk.com' },
      { q: 'ดูหมายเลข AnyDesk ได้ที่ไหน', a: 'เปิด AnyDesk บนคอมพิวเตอร์ที่คอนโซล แล้วคัดลอกหมายเลข 9 หลักใต้ “Your Desk” มาวางในแบบฟอร์ม' },
      { q: 'จะได้รับคำตอบเมื่อไร', a: 'เราตอบกลับภายใน 1 วันทำการ และมักตอบได้เร็วกว่านั้น โปรดเก็บเลขที่คำขอไว้เพื่อติดตามผล' },
      { q: 'ติดตามคำขอได้ไหม', a: 'ได้ เข้าสู่ระบบบัญชี Rutherford แล้วไปที่ “บัญชีของฉัน → ช่วยเหลือ” เพื่อดูคำขอทั้งหมดและสถานะของแต่ละรายการ เราจะส่งอีเมลแจ้งทุกครั้งที่สถานะเปลี่ยน' },
    ],
    successTitle: 'ขอบคุณที่แจ้งปัญหา',
    successRefPre: 'เลขที่คำขอของคุณ',
    successBody: 'เราส่งอีเมลยืนยันแล้ว ทีมงานจะติดต่อกลับโดยเร็วที่สุด',
    copyLabel: 'คัดลอก',
    copiedLabel: 'คัดลอกแล้ว',
    trackCta: 'ติดตามคำขอ',
    backHome: 'กลับไปที่ rutherford.fr',
  },
  en: {
    kicker: 'Support',
    title: 'We’re here to help you.',
    tagline: 'Remote support for your pressroom.',
    phoneLine: 'Snap a photo and send it straight from your phone.',
    ctaPrimary: 'Open a ticket',
    ctaSecondary: 'Talk to an expert',
    reassure: ['Expert team', 'Reply within 1 business day', 'We connect only with your permission', 'No commitment'],
    formTitle: 'How can we help?',
    signedInPrefix: 'Signed in as',
    loginPrompt: 'Have a Rutherford account? Log in to prefill your details.',
    emailLabel: 'Email',
    emailPh: 'name@example.com',
    companyLabel: 'Company',
    companyPh: 'Your company',
    anydeskLabel: 'AnyDesk support number',
    anydeskPh: 'e.g. 123 456 789',
    countryLabel: 'Country',
    countryPlaceholder: 'Select your country',
    subjectLabel: 'Subject',
    subjectPh: 'Short summary of the problem',
    anydeskHelpTitle: 'What is AnyDesk?',
    anydeskHelp:
      'AnyDesk lets our team see your screen to help faster. Download it free from anydesk.com, open it, and copy the 9-digit address shown under “Your Desk”. We connect only when you accept the request on your machine.',
    problemLabel: 'Explain your problem',
    problemPh:
      'What happens, on which press / software, and since when? You can write in your own language — English helps us answer faster.',
    photosTitle: 'Add photos (optional)',
    dropHint: 'Take a photo or drag & drop',
    photoAdded: 'Photo added',
    replace: 'Replace',
    photoCards: [
      { title: 'Full screen', desc: 'One picture of the whole screen, not just a detail.' },
      { title: 'Error message', desc: 'If you see a red error box, tap it and capture the message.' },
      { title: 'Anything else', desc: 'Any extra picture that helps us understand faster.' },
    ],
    submit: 'Send support request',
    sending: 'Sending…',
    submitHint: 'Mobile friendly — take and upload photos straight from your phone.',
    errFields: 'Please fill in the required fields (email, subject and description).',
    errGeneric: 'Something went wrong, please retry.',
    nextTitle: 'What happens next',
    nextSteps: [
      'Our team reviews your request and photos.',
      'We reach out — and connect via AnyDesk only with your permission.',
      'We follow up until it’s solved. Track everything from your account.',
    ],
    faqTitle: 'Frequently asked questions',
    faq: [
      {
        q: 'What is AnyDesk and is it safe?',
        a: 'AnyDesk is a remote-access tool that lets our team see your console screen to help faster. The connection starts only when you accept it on your machine, and you can end it at any time. Download it free at anydesk.com.',
      },
      {
        q: 'Where do I find my AnyDesk number?',
        a: 'Open AnyDesk on the console computer. Your 9-digit address is shown under “Your Desk” — copy it into the form.',
      },
      {
        q: 'How fast will you reply?',
        a: 'We reply within one business day, usually much sooner. Keep your ticket reference for any follow-up.',
      },
      {
        q: 'Can I follow my ticket?',
        a: 'Yes. With a Rutherford account, every ticket and its status appears under My account → Support, and we email you whenever the status changes.',
      },
    ],
    successTitle: 'Thank you for your request.',
    successRefPre: 'Your ticket reference',
    successBody: 'We’ve emailed you a confirmation. Our team will get back to you as quickly as possible.',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    trackCta: 'Track my ticket',
    backHome: 'Back to rutherford.fr',
  },
  fr: {
    kicker: 'Support',
    title: 'Nous sommes là pour vous aider.',
    tagline: 'Une assistance à distance pour votre atelier.',
    phoneLine: 'Prenez une photo et envoyez-la directement depuis votre téléphone.',
    ctaPrimary: 'Ouvrir un ticket',
    ctaSecondary: 'Parlez à un expert',
    reassure: ['Équipe experte', 'Réponse sous 1 jour ouvré', 'Connexion uniquement avec votre accord', 'Sans engagement'],
    formTitle: 'Comment pouvons-nous vous aider ?',
    signedInPrefix: 'Connecté en tant que',
    loginPrompt: 'Vous avez un compte Rutherford ? Connectez-vous pour pré-remplir vos informations.',
    emailLabel: 'E-mail',
    emailPh: 'nom@exemple.com',
    companyLabel: 'Société',
    companyPh: 'Votre société',
    anydeskLabel: 'Numéro de support AnyDesk',
    anydeskPh: 'ex. 123 456 789',
    countryLabel: 'Pays',
    countryPlaceholder: 'Sélectionnez votre pays',
    subjectLabel: 'Objet',
    subjectPh: 'Résumé court du problème',
    anydeskHelpTitle: 'Qu’est-ce qu’AnyDesk ?',
    anydeskHelp:
      'AnyDesk permet à notre équipe de voir votre écran pour vous aider plus vite. Téléchargez-le gratuitement sur anydesk.com, ouvrez-le et copiez l’adresse à 9 chiffres affichée sous « Votre poste ». La connexion ne démarre que lorsque vous l’acceptez sur votre machine.',
    problemLabel: 'Expliquez votre problème',
    problemPh:
      'Que se passe-t-il, sur quelle presse / quel logiciel, et depuis quand ? Vous pouvez écrire dans votre langue — l’anglais nous aide à répondre plus vite.',
    photosTitle: 'Ajoutez des photos (facultatif)',
    dropHint: 'Prenez une photo ou glissez-déposez',
    photoAdded: 'Photo ajoutée',
    replace: 'Remplacer',
    photoCards: [
      { title: 'Écran complet', desc: 'Une photo de tout l’écran, pas seulement d’un détail.' },
      { title: 'Message d’erreur', desc: 'Si une fenêtre d’erreur rouge s’affiche, touchez-la et capturez le message.' },
      { title: 'Autre chose', desc: 'Toute photo supplémentaire qui nous aide à comprendre plus vite.' },
    ],
    submit: 'Envoyer la demande',
    sending: 'Envoi…',
    submitHint: 'Compatible mobile — prenez et envoyez les photos directement depuis votre téléphone.',
    errFields: 'Veuillez remplir les champs obligatoires (e-mail, objet et description).',
    errGeneric: 'Une erreur est survenue, veuillez réessayer.',
    nextTitle: 'Et après ?',
    nextSteps: [
      'Notre équipe examine votre demande et vos photos.',
      'Nous vous contactons — la connexion AnyDesk ne se fait qu’avec votre accord.',
      'Nous assurons le suivi jusqu’à la résolution. Suivez tout depuis votre compte.',
    ],
    faqTitle: 'Questions fréquentes',
    faq: [
      {
        q: 'Qu’est-ce qu’AnyDesk et est-ce sûr ?',
        a: 'AnyDesk est un outil d’accès à distance qui permet à notre équipe de voir l’écran de votre console pour vous aider plus vite. La connexion ne démarre que lorsque vous l’acceptez sur votre machine, et vous pouvez y mettre fin à tout moment. Téléchargement gratuit sur anydesk.com.',
      },
      {
        q: 'Où trouver mon numéro AnyDesk ?',
        a: 'Ouvrez AnyDesk sur l’ordinateur de la console. Votre adresse à 9 chiffres s’affiche sous « Votre poste » — copiez-la dans le formulaire.',
      },
      {
        q: 'Sous quel délai répondez-vous ?',
        a: 'Nous répondons sous un jour ouvré, généralement bien plus vite. Conservez la référence de votre ticket pour tout suivi.',
      },
      {
        q: 'Puis-je suivre mon ticket ?',
        a: 'Oui. Avec un compte Rutherford, chaque ticket et son statut apparaissent dans Mon compte → Support, et nous vous envoyons un e-mail à chaque changement de statut.',
      },
    ],
    successTitle: 'Merci pour votre demande.',
    successRefPre: 'Référence de votre ticket',
    successBody: 'Nous vous avons envoyé une confirmation par e-mail. Notre équipe vous répondra dans les plus brefs délais.',
    copyLabel: 'Copier',
    copiedLabel: 'Copié',
    trackCta: 'Suivre mon ticket',
    backHome: 'Retour à rutherford.fr',
  },
  de: {
    kicker: 'Support',
    title: 'Wir sind für Sie da.',
    tagline: 'Fernsupport für Ihre Druckerei.',
    phoneLine: 'Foto machen und direkt vom Smartphone senden.',
    ctaPrimary: 'Ticket öffnen',
    ctaSecondary: 'Sprechen Sie mit einem Experten',
    reassure: ['Experten-Team', 'Antwort innerhalb von 1 Werktag', 'Verbindung nur mit Ihrer Zustimmung', 'Unverbindlich'],
    formTitle: 'Wie können wir helfen?',
    signedInPrefix: 'Angemeldet als',
    loginPrompt: 'Haben Sie ein Rutherford-Konto? Melden Sie sich an, um Ihre Angaben vorauszufüllen.',
    emailLabel: 'E-Mail',
    emailPh: 'name@beispiel.com',
    companyLabel: 'Unternehmen',
    companyPh: 'Ihr Unternehmen',
    anydeskLabel: 'AnyDesk-Supportnummer',
    anydeskPh: 'z. B. 123 456 789',
    countryLabel: 'Land',
    countryPlaceholder: 'Land auswählen',
    subjectLabel: 'Betreff',
    subjectPh: 'Kurze Zusammenfassung des Problems',
    anydeskHelpTitle: 'Was ist AnyDesk?',
    anydeskHelp:
      'Mit AnyDesk kann unser Team Ihren Bildschirm sehen, um schneller zu helfen. Laden Sie es kostenlos unter anydesk.com herunter, öffnen Sie es und kopieren Sie die 9-stellige Adresse unter „Dieser Arbeitsplatz“. Die Verbindung startet erst, wenn Sie sie an Ihrem Rechner bestätigen.',
    problemLabel: 'Erklären Sie Ihr Problem',
    problemPh:
      'Was passiert, an welcher Druckmaschine / Software und seit wann? Sie können in Ihrer Sprache schreiben — Englisch hilft uns, schneller zu antworten.',
    photosTitle: 'Fotos hinzufügen (optional)',
    dropHint: 'Foto aufnehmen oder hierher ziehen',
    photoAdded: 'Foto hinzugefügt',
    replace: 'Ersetzen',
    photoCards: [
      { title: 'Ganzer Bildschirm', desc: 'Ein Foto des gesamten Bildschirms, nicht nur eines Details.' },
      { title: 'Fehlermeldung', desc: 'Wenn ein rotes Fehlerfenster erscheint, tippen Sie darauf und erfassen Sie die Meldung.' },
      { title: 'Sonstiges', desc: 'Jedes weitere Foto, das uns hilft, schneller zu verstehen.' },
    ],
    submit: 'Anfrage senden',
    sending: 'Senden…',
    submitHint: 'Mobilfreundlich — Fotos direkt vom Smartphone aufnehmen und senden.',
    errFields: 'Bitte füllen Sie die Pflichtfelder aus (E-Mail, Betreff und Beschreibung).',
    errGeneric: 'Etwas ist schiefgelaufen, bitte erneut versuchen.',
    nextTitle: 'Wie geht es weiter?',
    nextSteps: [
      'Unser Team prüft Ihre Anfrage und Ihre Fotos.',
      'Wir melden uns — die AnyDesk-Verbindung erfolgt nur mit Ihrer Zustimmung.',
      'Wir bleiben dran, bis es gelöst ist. Verfolgen Sie alles in Ihrem Konto.',
    ],
    faqTitle: 'Häufige Fragen',
    faq: [
      {
        q: 'Was ist AnyDesk und ist es sicher?',
        a: 'AnyDesk ist ein Fernzugriffstool, mit dem unser Team Ihren Konsolenbildschirm sehen kann, um schneller zu helfen. Die Verbindung startet erst, wenn Sie sie an Ihrem Rechner bestätigen, und Sie können sie jederzeit beenden. Kostenlos unter anydesk.com.',
      },
      {
        q: 'Wo finde ich meine AnyDesk-Nummer?',
        a: 'Öffnen Sie AnyDesk auf dem Konsolencomputer. Ihre 9-stellige Adresse erscheint unter „Dieser Arbeitsplatz“ — kopieren Sie sie in das Formular.',
      },
      {
        q: 'Wie schnell antworten Sie?',
        a: 'Wir antworten innerhalb eines Werktags, meist deutlich schneller. Bewahren Sie Ihre Ticket-Referenz für Rückfragen auf.',
      },
      {
        q: 'Kann ich mein Ticket verfolgen?',
        a: 'Ja. Mit einem Rutherford-Konto sehen Sie jedes Ticket und seinen Status unter Mein Konto → Support, und bei jeder Statusänderung senden wir Ihnen eine E-Mail.',
      },
    ],
    successTitle: 'Vielen Dank für Ihre Anfrage.',
    successRefPre: 'Ihre Ticket-Referenz',
    successBody: 'Wir haben Ihnen eine Bestätigung per E-Mail gesendet. Unser Team meldet sich schnellstmöglich.',
    copyLabel: 'Kopieren',
    copiedLabel: 'Kopiert',
    trackCta: 'Mein Ticket verfolgen',
    backHome: 'Zurück zu rutherford.fr',
  },
  it: {
    kicker: 'Supporto',
    title: 'Siamo qui per aiutarla.',
    tagline: 'Assistenza da remoto per la sua sala stampa.',
    phoneLine: 'Scatti una foto e la invii direttamente dal telefono.',
    ctaPrimary: 'Apri un ticket',
    ctaSecondary: 'Parla con un esperto',
    reassure: ['Team di esperti', 'Risposta entro 1 giorno lavorativo', 'Connessione solo con il suo consenso', 'Senza impegno'],
    formTitle: 'Come possiamo aiutarla?',
    signedInPrefix: 'Accesso come',
    loginPrompt: 'Ha un account Rutherford? Acceda per precompilare i suoi dati.',
    emailLabel: 'E-mail',
    emailPh: 'nome@esempio.com',
    companyLabel: 'Azienda',
    companyPh: 'La sua azienda',
    anydeskLabel: 'Numero di supporto AnyDesk',
    anydeskPh: 'es. 123 456 789',
    countryLabel: 'Paese',
    countryPlaceholder: 'Selezioni il suo paese',
    subjectLabel: 'Oggetto',
    subjectPh: 'Breve riassunto del problema',
    anydeskHelpTitle: 'Cos’è AnyDesk?',
    anydeskHelp:
      'AnyDesk permette al nostro team di vedere il suo schermo per aiutarla più velocemente. Lo scarichi gratuitamente su anydesk.com, lo apra e copi l’indirizzo a 9 cifre mostrato sotto “Questa postazione”. La connessione si avvia solo quando la accetta sulla sua macchina.',
    problemLabel: 'Spieghi il suo problema',
    problemPh:
      'Cosa succede, su quale macchina da stampa / software e da quando? Può scrivere nella sua lingua — l’inglese ci aiuta a rispondere più in fretta.',
    photosTitle: 'Aggiunga foto (facoltativo)',
    dropHint: 'Scatti una foto o trascini qui',
    photoAdded: 'Foto aggiunta',
    replace: 'Sostituisci',
    photoCards: [
      { title: 'Schermo intero', desc: 'Una foto di tutto lo schermo, non solo di un dettaglio.' },
      { title: 'Messaggio di errore', desc: 'Se compare un riquadro di errore rosso, lo tocchi e catturi il messaggio.' },
      { title: 'Altro', desc: 'Qualsiasi foto in più che ci aiuti a capire più in fretta.' },
    ],
    submit: 'Invia la richiesta',
    sending: 'Invio…',
    submitHint: 'Ottimizzato per mobile — scatti e invii le foto direttamente dal telefono.',
    errFields: 'Compili i campi obbligatori (e-mail, oggetto e descrizione).',
    errGeneric: 'Qualcosa è andato storto, riprovi.',
    nextTitle: 'Cosa succede dopo',
    nextSteps: [
      'Il nostro team esamina la sua richiesta e le foto.',
      'La contattiamo — la connessione AnyDesk avviene solo con il suo consenso.',
      'Seguiamo il caso fino alla risoluzione. Segua tutto dal suo account.',
    ],
    faqTitle: 'Domande frequenti',
    faq: [
      {
        q: 'Cos’è AnyDesk ed è sicuro?',
        a: 'AnyDesk è uno strumento di accesso remoto che permette al nostro team di vedere lo schermo della sua console per aiutarla più velocemente. La connessione si avvia solo quando la accetta sulla sua macchina e può interromperla in qualsiasi momento. Gratuito su anydesk.com.',
      },
      {
        q: 'Dove trovo il mio numero AnyDesk?',
        a: 'Apra AnyDesk sul computer della console. Il suo indirizzo a 9 cifre compare sotto “Questa postazione” — lo copi nel modulo.',
      },
      {
        q: 'In quanto tempo rispondete?',
        a: 'Rispondiamo entro un giorno lavorativo, di solito molto prima. Conservi il riferimento del ticket per ogni contatto successivo.',
      },
      {
        q: 'Posso seguire il mio ticket?',
        a: 'Sì. Con un account Rutherford, ogni ticket e il suo stato compaiono in Il mio account → Supporto, e le inviamo un’e-mail a ogni cambio di stato.',
      },
    ],
    successTitle: 'Grazie per la sua richiesta.',
    successRefPre: 'Riferimento del suo ticket',
    successBody: 'Le abbiamo inviato una conferma via e-mail. Il nostro team le risponderà il prima possibile.',
    copyLabel: 'Copia',
    copiedLabel: 'Copiato',
    trackCta: 'Segui il mio ticket',
    backHome: 'Torna a rutherford.fr',
  },
  es: {
    kicker: 'Soporte',
    title: 'Estamos aquí para ayudarle.',
    tagline: 'Asistencia remota para su sala de prensa.',
    phoneLine: 'Haga una foto y envíela directamente desde su teléfono.',
    ctaPrimary: 'Abrir un ticket',
    ctaSecondary: 'Hable con un experto',
    reassure: ['Equipo experto', 'Respuesta en menos de 1 día laborable', 'Conexión solo con su permiso', 'Sin compromiso'],
    formTitle: '¿Cómo podemos ayudarle?',
    signedInPrefix: 'Sesión iniciada como',
    loginPrompt: '¿Tiene una cuenta Rutherford? Inicie sesión para rellenar sus datos.',
    emailLabel: 'Correo electrónico',
    emailPh: 'nombre@ejemplo.com',
    companyLabel: 'Empresa',
    companyPh: 'Su empresa',
    anydeskLabel: 'Número de soporte AnyDesk',
    anydeskPh: 'ej. 123 456 789',
    countryLabel: 'País',
    countryPlaceholder: 'Seleccione su país',
    subjectLabel: 'Asunto',
    subjectPh: 'Resumen breve del problema',
    anydeskHelpTitle: '¿Qué es AnyDesk?',
    anydeskHelp:
      'AnyDesk permite a nuestro equipo ver su pantalla para ayudarle más rápido. Descárguelo gratis en anydesk.com, ábralo y copie la dirección de 9 cifras que aparece bajo «Este escritorio». La conexión solo se inicia cuando usted la acepta en su máquina.',
    problemLabel: 'Explique su problema',
    problemPh:
      '¿Qué ocurre, en qué prensa / software y desde cuándo? Puede escribir en su idioma — el inglés nos ayuda a responder más rápido.',
    photosTitle: 'Añada fotos (opcional)',
    dropHint: 'Haga una foto o arrastre aquí',
    photoAdded: 'Foto añadida',
    replace: 'Reemplazar',
    photoCards: [
      { title: 'Pantalla completa', desc: 'Una foto de toda la pantalla, no solo de un detalle.' },
      { title: 'Mensaje de error', desc: 'Si aparece un recuadro de error rojo, tóquelo y capture el mensaje.' },
      { title: 'Cualquier otra cosa', desc: 'Cualquier foto adicional que nos ayude a entender más rápido.' },
    ],
    submit: 'Enviar la solicitud',
    sending: 'Enviando…',
    submitHint: 'Compatible con móvil — haga y envíe las fotos directamente desde su teléfono.',
    errFields: 'Complete los campos obligatorios (correo, asunto y descripción).',
    errGeneric: 'Se ha producido un error, inténtelo de nuevo.',
    nextTitle: '¿Y después?',
    nextSteps: [
      'Nuestro equipo revisa su solicitud y sus fotos.',
      'Le contactamos — la conexión AnyDesk solo se realiza con su permiso.',
      'Hacemos seguimiento hasta resolverlo. Sígalo todo desde su cuenta.',
    ],
    faqTitle: 'Preguntas frecuentes',
    faq: [
      {
        q: '¿Qué es AnyDesk y es seguro?',
        a: 'AnyDesk es una herramienta de acceso remoto que permite a nuestro equipo ver la pantalla de su consola para ayudarle más rápido. La conexión solo se inicia cuando usted la acepta en su máquina, y puede finalizarla en cualquier momento. Gratis en anydesk.com.',
      },
      {
        q: '¿Dónde encuentro mi número AnyDesk?',
        a: 'Abra AnyDesk en el ordenador de la consola. Su dirección de 9 cifras aparece bajo «Este escritorio»: cópiela en el formulario.',
      },
      {
        q: '¿En cuánto tiempo responden?',
        a: 'Respondemos en un día laborable, normalmente mucho antes. Conserve la referencia de su ticket para cualquier seguimiento.',
      },
      {
        q: '¿Puedo seguir mi ticket?',
        a: 'Sí. Con una cuenta Rutherford, cada ticket y su estado aparecen en Mi cuenta → Soporte, y le enviamos un correo cada vez que cambia el estado.',
      },
    ],
    successTitle: 'Gracias por su solicitud.',
    successRefPre: 'Referencia de su ticket',
    successBody: 'Le hemos enviado una confirmación por correo. Nuestro equipo le responderá lo antes posible.',
    copyLabel: 'Copiar',
    copiedLabel: 'Copiado',
    trackCta: 'Seguir mi ticket',
    backHome: 'Volver a rutherford.fr',
  },
  pt: {
    kicker: 'Suporte',
    title: 'Estamos aqui para o ajudar.',
    tagline: 'Assistência remota para a sua gráfica.',
    phoneLine: 'Tire uma foto e envie-a diretamente do seu telemóvel.',
    ctaPrimary: 'Abrir um pedido',
    ctaSecondary: 'Fale com um especialista',
    reassure: ['Equipa de especialistas', 'Resposta em 1 dia útil', 'Ligação apenas com a sua autorização', 'Sem compromisso'],
    formTitle: 'Como podemos ajudar?',
    signedInPrefix: 'Sessão iniciada como',
    loginPrompt: 'Tem uma conta Rutherford? Inicie sessão para preencher os seus dados.',
    emailLabel: 'E-mail',
    emailPh: 'nome@exemplo.com',
    companyLabel: 'Empresa',
    companyPh: 'A sua empresa',
    anydeskLabel: 'Número de suporte AnyDesk',
    anydeskPh: 'ex. 123 456 789',
    countryLabel: 'País',
    countryPlaceholder: 'Selecione o seu país',
    subjectLabel: 'Assunto',
    subjectPh: 'Resumo breve do problema',
    anydeskHelpTitle: 'O que é o AnyDesk?',
    anydeskHelp:
      'O AnyDesk permite à nossa equipa ver o seu ecrã para o ajudar mais depressa. Descarregue-o gratuitamente em anydesk.com, abra-o e copie o endereço de 9 dígitos apresentado em « Este posto ». A ligação só começa quando a aceita na sua máquina.',
    problemLabel: 'Explique o seu problema',
    problemPh:
      'O que acontece, em que máquina de impressão / software e desde quando? Pode escrever na sua língua. O inglês ajuda-nos a responder mais depressa.',
    photosTitle: 'Adicione fotos (opcional)',
    dropHint: 'Tire uma foto ou arraste para aqui',
    photoAdded: 'Foto adicionada',
    replace: 'Substituir',
    photoCards: [
      { title: 'Ecrã completo', desc: 'Uma foto de todo o ecrã, não apenas de um pormenor.' },
      { title: 'Mensagem de erro', desc: 'Se aparecer uma caixa de erro vermelha, toque nela e capture a mensagem.' },
      { title: 'Qualquer outra coisa', desc: 'Qualquer foto adicional que nos ajude a compreender mais depressa.' },
    ],
    submit: 'Enviar o pedido',
    sending: 'A enviar…',
    submitHint: 'Compatível com telemóvel. Tire e envie as fotos diretamente do seu telemóvel.',
    errFields: 'Preencha os campos obrigatórios (e-mail, assunto e descrição).',
    errGeneric: 'Ocorreu um erro, tente novamente.',
    nextTitle: 'E depois?',
    nextSteps: [
      'A nossa equipa analisa o seu pedido e as suas fotos.',
      'Entramos em contacto e a ligação AnyDesk só se faz com a sua autorização.',
      'Acompanhamos até estar resolvido. Acompanhe tudo a partir da sua conta.',
    ],
    faqTitle: 'Perguntas frequentes',
    faq: [
      {
        q: 'O que é o AnyDesk e é seguro?',
        a: 'O AnyDesk é uma ferramenta de acesso remoto que permite à nossa equipa ver o ecrã da sua consola para o ajudar mais depressa. A ligação só começa quando a aceita na sua máquina e pode terminá-la a qualquer momento. Gratuito em anydesk.com.',
      },
      {
        q: 'Onde encontro o meu número AnyDesk?',
        a: 'Abra o AnyDesk no computador da consola. O seu endereço de 9 dígitos aparece em « Este posto ». Copie-o para o formulário.',
      },
      {
        q: 'Em quanto tempo respondem?',
        a: 'Respondemos no prazo de um dia útil, normalmente muito antes. Guarde a referência do seu pedido para qualquer acompanhamento.',
      },
      {
        q: 'Posso acompanhar o meu pedido?',
        a: 'Sim. Com uma conta Rutherford, cada pedido e o respetivo estado aparecem em A minha conta → Suporte, e enviamos-lhe um e-mail sempre que o estado muda.',
      },
    ],
    successTitle: 'Obrigado pelo seu pedido.',
    successRefPre: 'Referência do seu pedido',
    successBody: 'Enviámos-lhe uma confirmação por e-mail. A nossa equipa responder-lhe-á o mais depressa possível.',
    copyLabel: 'Copiar',
    copiedLabel: 'Copiado',
    trackCta: 'Acompanhar o meu pedido',
    backHome: 'Voltar a rutherford.fr',
  },
};

function Caret() {
  return (
    <svg className="cv-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8.5h3l1.2-2h7.6L17 8.5h3v10H4v-10z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 11v5M12 8h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SupportUploadField({
  id,
  card,
  dropHint,
  photoAdded,
  replace,
  preview,
  onChange,
}: {
  id: SupportUploadId;
  card: PhotoCard;
  dropHint: string;
  photoAdded: string;
  replace: string;
  preview: string;
  onChange: (field: SupportUploadId, file: File | null) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const accept = (f: File | null | undefined) => {
    if (f && f.type.startsWith('image/')) onChange(id, f);
  };
  return (
    <div
      className={`console-simple-upload-card${dragging ? ' is-dragging' : ''}`}
      onDragOver={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e: DragEvent<HTMLDivElement>) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragging(false);
      }}
      onDrop={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragging(false);
        accept(e.dataTransfer.files?.[0] ?? null);
      }}
    >
      <div className="console-simple-upload-copy">
        <h3>{card.title}</h3>
        <p>{card.desc}</p>
      </div>
      <div className="cv-drop">
        <input
          className="cv-drop-input"
          type="file"
          accept="image/*"
          aria-label={card.title}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            accept(e.target.files?.[0] ?? null);
            e.currentTarget.value = '';
          }}
        />
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="cv-drop-thumb" src={preview} alt="" />
            <b>{photoAdded}</b>
            <span className="cv-drop-replace">{replace}</span>
          </>
        ) : (
          <>
            <CameraIcon />
            {dropHint}
          </>
        )}
      </div>
    </div>
  );
}

// Support opened from a press (Mon atelier): the linked-press card.
const PRESS_LINKED: Record<SiteLocale, { title: string; note: string }> = {
  zh: { title: '相关印刷机', note: '提交请求时，技术团队也会收到这台印刷机的配置和配套设备信息。' },
  th: { title: 'เครื่องพิมพ์ที่เกี่ยวข้อง', note: 'ทีมงานจะได้รับข้อมูลการตั้งค่าและอุปกรณ์ของเครื่องพิมพ์นี้พร้อมกับคำขอของคุณ' },
  en: { title: 'Press concerned', note: 'Our team receives this press’s configuration and equipment with your request.' },
  fr: { title: 'Presse concernée', note: 'Notre équipe reçoit la configuration et l’équipement de cette presse avec votre demande.' },
  de: { title: 'Betroffene Druckmaschine', note: 'Unser Team erhält Konfiguration und Ausstattung dieser Maschine mit Ihrer Anfrage.' },
  it: { title: 'Macchina interessata', note: 'Il nostro team riceve configurazione e dotazione di questa macchina insieme alla richiesta.' },
  es: { title: 'Prensa afectada', note: 'Nuestro equipo recibe la configuración y el equipamiento de esta prensa con su solicitud.' },
  pt: { title: 'Máquina em causa', note: 'A nossa equipa recebe a configuração e o equipamento desta máquina com o seu pedido.' },
};

type LinkedPress = {
  pressId: string;
  title: string;
  machine: string;
  config: string;
  siteName: string | null;
  company: string | null;
  anydesk: string | null;
  equipment: string[];
};

export function SupportPage() {
  const { siteLocale: locale } = useLanguage();
  const t = COPY[locale];

  const [files, setFiles] = useState<FileMap>(emptyFiles);
  const [previews, setPreviews] = useState<PreviewMap>(emptyPreviews);
  const [email, setEmail] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [company, setCompany] = useState('');
  const [anydesk, setAnydesk] = useState('');
  const [country, setCountry] = useState('');
  const [subject, setSubject] = useState('');
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [started, setStarted] = useState(false);

  const authConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  // Prefill from the URL — the per-press "Support" button in the account passes
  // ?subject=<machine>&company=<company>, plus ?press=<id> (Mon atelier: files
  // the ticket in that press's support history) and ?anydesk=<id>. Never
  // clobbers a value already typed.
  const [pressId, setPressId] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const s = params.get('subject');
    const c = params.get('company');
    const p = params.get('press');
    const a = params.get('anydesk');
    if (s) setSubject((v) => v || s.slice(0, 200));
    if (c) setCompany((v) => v || c.slice(0, 200));
    if (p && /^[0-9a-f-]{36}$/i.test(p)) setPressId(p);
    if (a) setAnydesk((v) => v || a.slice(0, 60));
  }, []);

  // Press context (signed-in client): fill the subject, AnyDesk and company so
  // the client only has to describe the problem.
  const [linkedPress, setLinkedPress] = useState<LinkedPress | null>(null);
  useEffect(() => {
    if (!pressId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/account/presses/context?id=${encodeURIComponent(pressId)}`);
        if (!res.ok || !active) return;
        const { press } = (await res.json()) as { press?: LinkedPress };
        if (!press || !active) return;
        setLinkedPress(press);
        setSubject((v) => v || press.title.slice(0, 200));
        if (press.anydesk) setAnydesk((v) => v || press.anydesk!.slice(0, 60));
        // The organization name is the source of truth for the company.
        if (press.company) setCompany(press.company.slice(0, 200));
      } catch {
        /* keep the URL prefill */
      }
    })();
    return () => {
      active = false;
    };
  }, [pressId]);

  // Prefill from the signed-in profile, then fall back to IP geo for the country.
  useEffect(() => {
    let active = true;
    (async () => {
      let countryResolved = false;
      if (authConfigured) {
        try {
          const supabase = createSupabaseBrowserClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user?.email && active) {
            setEmail(user.email);
            setSignedIn(true);
          }
          if (user) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('company, country')
              .eq('id', user.id)
              .maybeSingle();
            if (profile && active) {
              if (profile.company) setCompany((v) => v || (profile.company as string));
              const pc = mapCountry(profile.country as string | null);
              if (pc) {
                setCountry((v) => v || pc);
                countryResolved = true;
              }
            }
          }
        } catch {
          /* anonymous */
        }
      }
      if (!countryResolved && active) {
        try {
          const res = await fetch('/api/geo');
          if (res.ok) {
            const { country: geoCountry } = await res.json();
            const gc = mapCountry(geoCountry);
            if (gc && active) setCountry((v) => v || gc);
          }
        } catch {
          /* no geo */
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [authConfigured]);

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((value) => value && URL.revokeObjectURL(value));
    };
  }, [previews]);

  // Deep-link straight to the open form (e.g. /support#support-form).
  useEffect(() => {
    if (window.location.hash === '#support-form') setStarted(true);
  }, []);

  const handleFileChange = (field: SupportUploadId, file: File | null) => {
    setFiles((current) => ({ ...current, [field]: file }));
    setPreviews((current) => {
      if (current[field]) URL.revokeObjectURL(current[field]);
      return { ...current, [field]: file ? URL.createObjectURL(file) : '' };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !subject.trim() || !problem.trim()) {
      setError(t.errFields);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const photos: { field: string; path: string }[] = [];
      const chosen = (Object.keys(files) as SupportUploadId[])
        .map((field) => ({ field, file: files[field] }))
        .filter((x) => x.file);
      if (authConfigured && chosen.length) {
        const supabase = createSupabaseBrowserClient();
        const uploadId = (
          (typeof crypto !== 'undefined' && crypto.randomUUID?.()) ||
          Math.random().toString(36).slice(2)
        ).replace(/[^a-z0-9-]/gi, '');
        for (const { field, file } of chosen) {
          const ext = (file!.name.split('.').pop() || 'jpg').toLowerCase();
          const urlRes = await fetch('/api/console-validation/upload-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ field, uploadId, ext }),
          });
          if (!urlRes.ok) continue;
          const { path, token } = await urlRes.json();
          const { error: upErr } = await supabase.storage
            .from('console-validations')
            .uploadToSignedUrl(path, token, file!);
          if (!upErr) photos.push({ field, path });
        }
      }

      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          company: company.trim(),
          anydesk: anydesk.trim(),
          country,
          subject: subject.trim(),
          description: problem.trim(),
          photos,
          pressId,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        throw new Error(b?.error ?? t.errGeneric);
      }
      const b = await res.json().catch(() => null);
      setReference(b?.reference ?? null);
      (window as any).gtag?.('event', 'support_request_submit', { event_category: 'support' });
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const message = err instanceof Error ? err.message : t.errGeneric;
      if (locale === 'zh' || locale === 'th') {
        if (message === 'A valid email address is required') setError(t.errEmail ?? t.errFields);
        else if (message === 'Please describe the problem') setError(t.errFields);
        else setError(t.errGeneric);
      } else setError(message);
    } finally {
      setSending(false);
    }
  };

  const NextBlock = (
    <div className="cv-next">
      <div className="cv-next-h">{t.nextTitle}</div>
      <ol className="cv-next-list">
        {t.nextSteps.map((step, i) => (
          <li key={i}>
            <span className="cv-next-n">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <main className="page-shell console-simple-page">
      <SiteNav current="support" />

      <section className="section console-simple-section">
        <div className="container console-simple-shell">
          {submitted ? (
            <div className="cv-page">
              <div className="cv-wrap">
                <div className="cv-success">
                  <div className="cv-seal-wrap">
                    <span className="cv-seal-burst" />
                    <div className="cv-seal">
                      <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
                        <path d="M4 12.5l5 5L20 6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>
                  <div className="cv-suc-eyebrow">{t.kicker}</div>
                  <h1 className="cv-suc-title">{t.successTitle}</h1>
                  <p className="cv-suc-p">{t.successBody}</p>
                  {reference ? (
                    <div className="cv-refbox">
                      <div className="cv-ref-k">{t.successRefPre}</div>
                      <div className="cv-ref-v">#{reference}</div>
                      <button
                        type="button"
                        className="cv-ref-copy"
                        onClick={() => {
                          navigator.clipboard?.writeText(`#${reference}`).then(
                            () => {
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1800);
                            },
                            () => {}
                          );
                        }}
                      >
                        {copied ? t.copiedLabel : t.copyLabel}
                      </button>
                    </div>
                  ) : null}
                  {NextBlock}
                  <div className="cv-suc-actions">
                    <a className="cv-btn-primary" href={signedIn ? '/account/support' : '/account/sign-in?next=/account/support'}>
                      {t.trackCta} →
                    </a>
                    <a className="cv-btn-ghost" href={localizeHref('/', locale)}>
                      {t.backHome}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className={`console-simple-intro${started ? ' is-started' : ''}`}>
                <p className="section-kicker">{t.kicker}</p>
                <h1>{t.title}</h1>
                <p className="console-simple-tagline">{t.tagline}</p>
                <p className="console-simple-phone">{t.phoneLine}</p>
                {!started ? (
                  <>
                    <div className="console-simple-cta-row">
                      <button type="button" className="button button-accent" onClick={() => setStarted(true)}>
                        {t.ctaPrimary} ↓
                      </button>
                      <a className="button button-light" href="mailto:contact@rutherford.fr">
                        {t.ctaSecondary}
                      </a>
                    </div>
                    <div className="cv-reassure">
                      {t.reassure.map((item) => (
                        <span key={item} className="cv-rea">
                          <CheckIcon />
                          {item}
                        </span>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>

              {started ? (
                <>
                  <div className="cv-page cv-stage-form" id="support-form">
                <div className="cv-wrap">
                  <form className="cv-stepcard" onSubmit={handleSubmit}>
                    <div className="cv-step-h">{t.formTitle}</div>

                    {authConfigured ? (
                      signedIn ? (
                        <div className="cv-login is-signed">
                          <span className="cv-login-ic">
                            <CheckIcon />
                          </span>
                          <span>
                            {t.signedInPrefix} <strong>{email}</strong>
                          </span>
                        </div>
                      ) : (
                        <a className="cv-login" href={`/account/sign-in?next=${localizeHref('/support', locale)}`}>
                          <span className="cv-login-ic">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                              <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.7" />
                              <path d="M5 19c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                            </svg>
                          </span>
                          <span>{t.loginPrompt}</span>
                          <span className="cv-login-arrow">→</span>
                        </a>
                      )
                    ) : null}

                    {linkedPress ? (
                      <div className="sp-press">
                        <span className="sp-press-k">{PRESS_LINKED[locale].title}</span>
                        <strong>{linkedPress.title}</strong>
                        <span>
                          {[linkedPress.title !== linkedPress.machine ? linkedPress.machine : null, linkedPress.config, linkedPress.siteName]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        {linkedPress.equipment.length ? <span>{linkedPress.equipment.join(' — ')}</span> : null}
                        <small>{PRESS_LINKED[locale].note}</small>
                      </div>
                    ) : null}

                    <div className="cv-grid2">
                      <label className="cv-field">
                        <span className="cv-label">
                          {t.emailLabel} <em>*</em>
                        </span>
                        <input
                          className="cv-input"
                          type="email"
                          placeholder={t.emailPh}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={sending || signedIn}
                        />
                      </label>
                      <label className="cv-field">
                        <span className="cv-label">{t.companyLabel}</span>
                        <input
                          className="cv-input"
                          type="text"
                          placeholder={t.companyPh}
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          disabled={sending}
                        />
                      </label>
                      <label className="cv-field">
                        <span className="cv-label">{t.anydeskLabel}</span>
                        <input
                          className="cv-input"
                          type="text"
                          inputMode="numeric"
                          placeholder={t.anydeskPh}
                          value={anydesk}
                          onChange={(e) => setAnydesk(e.target.value)}
                          disabled={sending}
                        />
                      </label>
                      <label className="cv-field">
                        <span className="cv-label">{t.countryLabel}</span>
                        <span className="cv-selwrap">
                          <select
                            className="cv-input cv-select"
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            disabled={sending}
                          >
                            <option value="">{t.countryPlaceholder}</option>
                            {SUPPORT_COUNTRIES.map((c) => (
                              <option key={c} value={c}>
                                {t.countries?.[c] ?? c}
                              </option>
                            ))}
                          </select>
                          <Caret />
                        </span>
                      </label>
                      <label className="cv-field cv-field-full">
                        <span className="cv-label">
                          {t.subjectLabel} <em>*</em>
                        </span>
                        <input
                          className="cv-input"
                          type="text"
                          maxLength={200}
                          placeholder={t.subjectPh}
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          disabled={sending}
                        />
                      </label>
                    </div>

                    <div className="cv-hint">
                      <InfoIcon />
                      <span>
                        <b>{t.anydeskHelpTitle}</b> {t.anydeskHelp}
                      </span>
                    </div>

                    <label className="cv-field cv-field-full cv-notes">
                      <span className="cv-label">
                        {t.problemLabel} <em>*</em>
                      </span>
                      <textarea
                        className="cv-input"
                        rows={6}
                        placeholder={t.problemPh}
                        value={problem}
                        onChange={(e) => setProblem(e.target.value)}
                        disabled={sending}
                      />
                    </label>

                    <div className="cv-step-p">{t.photosTitle}</div>
                    <div className="console-simple-uploads">
                      {(Object.keys(emptyFiles) as SupportUploadId[]).map((id, i) => (
                        <SupportUploadField
                          key={id}
                          id={id}
                          card={t.photoCards[i]}
                          dropHint={t.dropHint}
                          photoAdded={t.photoAdded}
                          replace={t.replace}
                          preview={previews[id]}
                          onChange={handleFileChange}
                        />
                      ))}
                    </div>

                    {error ? (
                      <p className="cv-error" role="alert">
                        {error}
                      </p>
                    ) : null}

                    <div className="cv-stepnav">
                      <span />
                      <button type="submit" className="cv-btn-primary" disabled={sending}>
                        {sending ? t.sending : `${t.submit} →`}
                      </button>
                    </div>
                    <div className="cv-stepnote">{t.submitHint}</div>
                  </form>
                </div>
                  </div>

                  {NextBlock}
                </>
              ) : null}
            </>
          )}
        </div>
      </section>

      {!submitted ? (
        <section className="section console-faq-section" aria-label={t.faqTitle}>
          <div className="container console-faq-shell">
            <h2 className="console-faq-title">{t.faqTitle}</h2>
            <dl className="console-faq-list">
              {t.faq.map((item) => (
                <div className="console-faq-item" key={item.q}>
                  <dt>{item.q}</dt>
                  <dd>{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}

      <SiteFooter />
    </main>
  );
}

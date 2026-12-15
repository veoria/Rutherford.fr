'use client';

import { useId, useState, type FormEvent } from 'react';
import { useLanguage, type SiteLocale } from '@/components/language-provider';
import { trackConversion } from '@/lib/track';

// "The Pressroom Letter": newsletter signup, synced to Pipedrive
// (marketing status "subscribed") for Pipedrive Campaigns. Explicit consent
// checkbox, honeypot field, no double opt-in on our side.

type Copy = {
  kicker: string;
  title: string;
  lead: string;
  placeholder: string;
  submit: string;
  sending: string;
  consent: string;
  privacy: string;
  success: string;
  errorEmail: string;
  errorConsent: string;
  errorGeneric: string;
};

// In the consent lines, « e\u2011mail » takes a non-breaking hyphen (U+2011, drawn like a hyphen): on a narrow
// phone the balanced line breaks used to leave « e- » alone at the end of a line. Same idea for « le\u00a0contrôle »
// in the French lead, so that « le » never ends a line on its own. Other non-breaking spaces keep a word group on
// one line, so that the balanced breaks fall where the sense does: « impression offset » in the fr, es and pt leads,
// « control del color » and « controlo de cor » in the es and pt leads, « darse de baja » in the es consent,
// « de l’univers » and « sul mondo » in the fr and it titles.
const COPY: Record<SiteLocale, Copy> = {
  en: {
    kicker: 'The Pressroom Letter',
    title: 'Stay up to date with the offset world.',
    lead: 'Regular news on offset printing, color control and the pressroom.',
    placeholder: 'Your work email',
    submit: 'Subscribe',
    sending: 'Sending…',
    consent: 'I agree to receive the Rutherford.fr newsletter. Unsubscribe in one click from any email.',
    privacy: 'Privacy policy',
    success: 'You are subscribed. Our next news will reach your inbox.',
    errorEmail: 'Please enter a valid email address.',
    errorConsent: 'Please tick the consent box to subscribe.',
    errorGeneric: 'Something went wrong, please retry.',
  },
  fr: {
    kicker: 'The Pressroom Letter',
    title: 'Restez au courant de\u00a0l’univers de l’offset.',
    lead: 'Des nouvelles régulières sur l’impression\u00a0offset, le\u00a0contrôle couleur et l’atelier.',
    placeholder: 'Votre e-mail professionnel',
    submit: 'S’inscrire',
    sending: 'Envoi…',
    consent: 'J’accepte de recevoir la newsletter Rutherford.fr. Désinscription en un clic depuis chaque e\u2011mail.',
    privacy: 'Politique de confidentialité',
    success: 'Inscription confirmée. Vous recevrez nos prochaines nouvelles.',
    errorEmail: 'Merci de saisir une adresse e-mail valide.',
    errorConsent: 'Merci de cocher la case de consentement.',
    errorGeneric: 'Une erreur est survenue, merci de réessayer.',
  },
  de: {
    kicker: 'The Pressroom Letter',
    title: 'Bleiben Sie in der Offsetwelt auf dem Laufenden.',
    lead: 'Regelmäßige News zu Offsetdruck, Farbsteuerung und aus dem Drucksaal.',
    placeholder: 'Ihre geschäftliche E-Mail',
    submit: 'Abonnieren',
    sending: 'Wird gesendet…',
    consent: 'Ich möchte den Rutherford.fr-Newsletter erhalten. Abmeldung mit einem Klick in jeder E\u2011Mail.',
    privacy: 'Datenschutz',
    success: 'Sie sind angemeldet. Unsere nächsten News kommen direkt in Ihr Postfach.',
    errorEmail: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
    errorConsent: 'Bitte bestätigen Sie die Einwilligung.',
    errorGeneric: 'Ein Fehler ist aufgetreten, bitte erneut versuchen.',
  },
  it: {
    kicker: 'The Pressroom Letter',
    title: 'Resti aggiornato sul\u00a0mondo dell’offset.',
    lead: 'Notizie regolari su stampa offset, controllo colore e sala stampa.',
    placeholder: 'La sua e-mail di lavoro',
    submit: 'Iscriviti',
    sending: 'Invio…',
    consent: 'Accetto di ricevere la newsletter Rutherford.fr. Disiscrizione con un clic da ogni e\u2011mail.',
    privacy: 'Informativa privacy',
    success: 'Iscrizione confermata. Riceverà le nostre prossime notizie.',
    errorEmail: 'Inserisca un indirizzo e-mail valido.',
    errorConsent: 'Selezioni la casella del consenso.',
    errorGeneric: 'Si è verificato un errore, riprovi.',
  },
  es: {
    kicker: 'The Pressroom Letter',
    title: 'Manténgase al día del mundo offset.',
    lead: 'Noticias regulares sobre impresión\u00a0offset, control\u00a0del\u00a0color y sala de prensa.',
    placeholder: 'Su e-mail profesional',
    submit: 'Suscribirse',
    sending: 'Enviando…',
    consent: 'Acepto recibir la newsletter de Rutherford.fr. Puede darse\u00a0de\u00a0baja con un clic desde cualquier e\u2011mail.',
    privacy: 'Política de privacidad',
    success: 'Suscripción confirmada. Recibirá nuestras próximas noticias.',
    errorEmail: 'Introduzca una dirección de e-mail válida.',
    errorConsent: 'Marque la casilla de consentimiento.',
    errorGeneric: 'Se ha producido un error, inténtelo de nuevo.',
  },
  zh: {
    kicker: '印刷车间通讯', title: '掌握胶印行业动态。', lead: '定期了解胶印、色彩控制和车间生产方面的最新资讯。',
    placeholder: '工作邮箱', submit: '订阅', sending: '发送中…',
    consent: '我同意接收 Rutherford.fr 的电子通讯。可随时通过邮件一键退订。', privacy: '隐私政策',
    success: '订阅成功。下一期通讯将发送至您的邮箱。', errorEmail: '请输入有效的电子邮箱地址。',
    errorConsent: '请勾选同意框以订阅。', errorGeneric: '出现错误，请重试。',
  },
  th: {
    kicker: 'จดหมายข่าวจากโรงพิมพ์', title: 'ติดตามข่าวสารวงการพิมพ์ออฟเซต', lead: 'รับข่าวสารด้านการพิมพ์ออฟเซต การควบคุมสี และการผลิตในโรงพิมพ์',
    placeholder: 'อีเมลที่ทำงาน', submit: 'สมัครรับข่าวสาร', sending: 'กำลังส่ง…',
    consent: 'ฉันยินยอมรับจดหมายข่าวจาก Rutherford.fr และสามารถยกเลิกได้ในคลิกเดียวจากอีเมลทุกฉบับ', privacy: 'นโยบายความเป็นส่วนตัว',
    success: 'สมัครเรียบร้อยแล้ว เราจะส่งข่าวฉบับถัดไปให้ทางอีเมล', errorEmail: 'กรุณากรอกอีเมลที่ถูกต้อง',
    errorConsent: 'กรุณาติ๊กช่องยินยอมเพื่อสมัครรับข่าวสาร', errorGeneric: 'เกิดข้อผิดพลาด โปรดลองอีกครั้ง',
  },
  pt: {
    kicker: 'The Pressroom Letter',
    title: 'Mantenha-se a par do mundo do offset.',
    lead: 'Notícias regulares sobre impressão\u00a0offset, controlo\u00a0de\u00a0cor e a gráfica.',
    placeholder: 'O seu e-mail profissional',
    submit: 'Subscrever',
    sending: 'A enviar…',
    consent: 'Aceito receber a newsletter Rutherford.fr. Cancelamento com um clique em cada e\u2011mail.',
    privacy: 'Política de privacidade',
    success: 'Subscrição confirmada. Vai receber as nossas próximas notícias.',
    errorEmail: 'Introduza um endereço de e-mail válido.',
    errorConsent: 'Assinale a caixa de consentimento.',
    errorGeneric: 'Ocorreu um erro, tente novamente.',
  },
};

export function NewsletterSignup({ variant = 'inline', source }: { variant?: 'footer' | 'inline'; source: string }) {
  const { siteLocale: locale } = useLanguage();
  const t = COPY[locale] ?? COPY.en;
  const uid = useId();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(t.errorEmail);
    if (!consent) return setError(t.errorConsent);
    setStatus('sending');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), consent, locale, source, website }),
      });
      if (!res.ok) throw new Error('request failed');
      trackConversion('newsletter_signup', { source, locale });
      setStatus('sent');
    } catch {
      setStatus('idle');
      setError(t.errorGeneric);
    }
  };

  return (
    <section className={`newsletter-signup newsletter-signup-${variant}`} aria-labelledby={`${uid}-title`}>
      <div className="newsletter-signup-copy">
        <p className="newsletter-signup-kicker">{t.kicker}</p>
        <h2 id={`${uid}-title`} className="newsletter-signup-title">
          {t.title}
        </h2>
        <p className="newsletter-signup-lead">{t.lead}</p>
      </div>

      {status === 'sent' ? (
        <p className="newsletter-signup-success" role="status">
          {t.success}
        </p>
      ) : (
        <form className="newsletter-signup-form" onSubmit={handleSubmit} noValidate>
          <div className="newsletter-signup-row">
            <label className="sr-only" htmlFor={`${uid}-email`}>
              {t.placeholder}
            </label>
            <input
              id={`${uid}-email`}
              className="newsletter-signup-input"
              type="email"
              autoComplete="email"
              placeholder={t.placeholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === 'sending'}
              required
            />
            <button type="submit" className="newsletter-signup-button" disabled={status === 'sending'}>
              {status === 'sending' ? t.sending : t.submit}
            </button>
          </div>
          <label className="newsletter-signup-consent" htmlFor={`${uid}-consent`}>
            <input
              id={`${uid}-consent`}
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              disabled={status === 'sending'}
            />
            <span>
              {t.consent} <a href="/confidentialite">{t.privacy}</a>
            </span>
          </label>
          <input
            className="footer-honeypot"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          {error ? (
            <p className="newsletter-signup-error" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}

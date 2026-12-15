'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { type SiteLocale, useLanguage } from '@/components/language-provider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { ACADEMY_ENABLED } from '@/lib/features';
import { colorloopProductUrl } from '@/lib/group-sites';



type SiteNavProps = {
  current?: 'home' | 'colorconnect' | 'roi' | 'blog' | 'console-validation' | 'support' | 'academy' | 'account' | 'admin';
  // 'colorloop' swaps the brandmark for the ColorLoop wordmark (NA landings).
  brand?: 'rutherford' | 'colorloop';
};


// Initials for the account chip — prefer the profile name, fall back to email.
const initials = (name: string | null, email: string): string => {
  const base = (name ?? '').trim();
  if (base) {
    const parts = base.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || base.slice(0, 2).toUpperCase();
  }
  return email.trim().slice(0, 2).toUpperCase();
};

export function SiteNav({ current = 'home', brand = 'rutherford' }: SiteNavProps) {
  const { siteLocale: locale } = useLanguage();
  // Prefix internal marketing links with the current locale so navigation stays in-language.
  const lhref = (path: string) =>
    locale === 'en' || !path.startsWith('/') ? path : `/${locale}${path === '/' ? '' : path}`;
  const [open, setOpen] = useState(false);
  const [authedEmail, setAuthedEmail] = useState<string | null>(null);
  const [authedName, setAuthedName] = useState<string | null>(null);
  // Affordance « Admin » permanente pour l'équipe Rutherford : le back-office
  // doit être à un clic depuis n'importe quelle page (l'accès réel reste gardé
  // côté serveur par /admin — ceci n'est qu'un raccourci d'affichage).
  const [isTeam, setIsTeam] = useState(false);
  const academyEnabled = ACADEMY_ENABLED;

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createSupabaseBrowserClient();
    let active = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      setAuthedEmail(data.user?.email ?? null);
      if (data.user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('full_name, account_type, is_admin')
          .eq('id', data.user.id)
          .maybeSingle();
        if (active) {
          setAuthedName((prof?.full_name as string | null) ?? null);
          setIsTeam(prof?.account_type === 'team' || prof?.is_admin === true);
        }
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthedEmail(session?.user?.email ?? null);
      if (!session) {
        setAuthedName(null);
        setIsTeam(false);
      }
    });
    return () => {
      active = false;
      sub?.subscription.unsubscribe();
    };
  }, []);

  const navLabels: Record<
    SiteLocale,
    {
      home: string;
      colorloop: string;
      roi: string;
      cases: string;
      blog: string;
      academy: string;
      support: string;
      console: string;
      contact: string;
      openNav: string;
      mainNav: string;
      signIn: string;
      account: string;
    }
  > = {
    en: {
      home: 'Home', colorloop: 'ColorLoop', roi: 'ROI', cases: 'Case Studies', blog: 'Blog',
      academy: 'Academy', support: 'Support', console: 'Console Validation', contact: 'Contact',
      openNav: 'Open navigation', mainNav: 'Main navigation', signIn: 'Sign in', account: 'My account',
    },
    fr: {
      home: 'Accueil', colorloop: 'ColorLoop', roi: 'ROI', cases: 'Cas clients', blog: 'Blog',
      academy: 'Academy', support: 'Support', console: 'Validation console', contact: 'Contact',
      openNav: 'Ouvrir la navigation', mainNav: 'Navigation principale', signIn: 'Se connecter', account: 'Mon compte',
    },
    de: {
      home: 'Startseite', colorloop: 'ColorLoop', roi: 'ROI', cases: 'Referenzen', blog: 'Blog',
      academy: 'Academy', support: 'Support', console: 'Konsolenvalidierung', contact: 'Kontakt',
      openNav: 'Navigation öffnen', mainNav: 'Hauptnavigation', signIn: 'Anmelden', account: 'Mein Konto',
    },
    it: {
      home: 'Home', colorloop: 'ColorLoop', roi: 'ROI', cases: 'Case Study', blog: 'Blog',
      academy: 'Academy', support: 'Supporto', console: 'Validazione console', contact: 'Contatti',
      openNav: 'Apri navigazione', mainNav: 'Navigazione principale', signIn: 'Accedi', account: 'Account',
    },
    es: {
      home: 'Inicio', colorloop: 'ColorLoop', roi: 'ROI', cases: 'Casos prácticos', blog: 'Blog',
      academy: 'Academy', support: 'Soporte', console: 'Validación de consola', contact: 'Contacto',
      openNav: 'Abrir navegación', mainNav: 'Navegación principal', signIn: 'Iniciar sesión', account: 'Mi cuenta',
    },
    zh: {
      home: '首页', colorloop: 'ColorLoop', roi: '投资回报', cases: '客户案例', blog: '博客',
      academy: '学院', support: '技术支持', console: '控制台兼容性', contact: '联系我们',
      openNav: '打开导航', mainNav: '主导航', signIn: '登录', account: '我的账户',
    },
    th: {
      home: 'หน้าแรก', colorloop: 'ColorLoop', roi: 'ROI', cases: 'กรณีศึกษา', blog: 'บทความ',
      academy: 'บทเรียน', support: 'ช่วยเหลือ', console: 'ตรวจสอบคอนโซล', contact: 'ติดต่อ',
      openNav: 'เปิดเมนู', mainNav: 'เมนูหลัก', signIn: 'เข้าสู่ระบบ', account: 'บัญชีของฉัน',
    },
    pt: {
      home: 'Início', colorloop: 'ColorLoop', roi: 'ROI', cases: 'Casos de sucesso', blog: 'Blog',
      academy: 'Academy', support: 'Suporte', console: 'Validação de consola', contact: 'Contacto',
      openNav: 'Abrir navegação', mainNav: 'Navegação principal', signIn: 'Iniciar sessão', account: 'A minha conta',
    },
  };

  const labels = navLabels[locale];

  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener('resize', close);
    return () => window.removeEventListener('resize', close);
  }, []);

  return (
    <header className="site-header">
      <div className="container header-inner">
        {brand === 'colorloop' ? (
          <a className="brandmark" href={lhref('/')} aria-label="ColorLoop">
            <Image src="/images/colorloop-logo-black.png" alt="ColorLoop" width={300} height={67} sizes="184px" priority />
          </a>
        ) : (
          <a className="brandmark" href={lhref('/')} aria-label="Rutherford.fr">
            <Image src="/images/rutherford-logo-black.png" alt="Rutherford.fr" width={300} height={58} sizes="184px" priority />
          </a>
        )}

        <button
          type="button"
          className={`menu-toggle ${open ? 'is-open' : ''}`}
          aria-label={labels.openNav}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span />
          <span />
          <span />
        </button>

        <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label={labels.mainNav}>
          {/* Prominent account link — burger only (hidden on desktop) */}
          <a
            className={`mobile-nav-link ${authedEmail ? 'mobile-nav-link-dark' : 'mobile-nav-link-accent'} ${current === 'account' ? 'is-current' : ''}`}
            href={authedEmail ? '/account' : '/account/sign-in'}
            onClick={() => setOpen(false)}
          >
            {authedEmail ? labels.account : labels.signIn}
          </a>
          <a className={current === 'home' ? 'is-current' : undefined} href={lhref('/')} onClick={() => setOpen(false)}>
            {labels.home}
          </a>
          <a href={colorloopProductUrl(locale)} onClick={() => setOpen(false)}>
            {labels.colorloop}
          </a>
          {/* ColorConnect, launched in December 2026. Drop the badge once the launch is behind us. */}
          <a
            className={`nav-has-badge ${current === 'colorconnect' ? 'is-current' : ''}`}
            href={lhref('/colorconnect')}
            onClick={() => setOpen(false)}
          >
            ColorConnect
            <span className="nav-badge-new">{locale === 'zh' ? '新' : locale === 'th' ? 'ใหม่' : 'New'}</span>
          </a>
          <a className={current === 'roi' ? 'is-current' : undefined} href={lhref('/roi')} onClick={() => setOpen(false)}>
            {labels.roi}
          </a>
          <a className={current === 'blog' ? 'is-current' : undefined} href={lhref('/blog')} onClick={() => setOpen(false)}>
            {labels.blog}
          </a>
          {academyEnabled ? (
            <a className={current === 'academy' ? 'is-current' : undefined} href={lhref('/academy')} onClick={() => setOpen(false)}>
              {labels.academy}
            </a>
          ) : null}
          <a className={current === 'support' ? 'is-current' : undefined} href={lhref('/support')} onClick={() => setOpen(false)}>
            {labels.support}
          </a>
          {/* Contact — burger only (also in the footer); dropped from the desktop bar to save width */}
          <a className="mobile-nav-link mobile-nav-contact" href="mailto:contact@rutherford.fr" onClick={() => setOpen(false)}>
            {labels.contact}
          </a>
          {/* Console — burger only (desktop shows the button in header-actions) */}
          <a className="mobile-nav-link mobile-nav-link-dark" href={lhref('/console-validation')} onClick={() => setOpen(false)}>
            {labels.console}
          </a>
          {/* Admin — burger, équipe Rutherford uniquement */}
          {isTeam ? (
            <a
              className={`mobile-nav-link mobile-nav-link-dark ${current === 'admin' ? 'is-current' : ''}`}
              href="/admin"
              onClick={() => setOpen(false)}
            >
              Admin
            </a>
          ) : null}
        </nav>

        <div className="header-actions">
          <a
            className={`button button-dark header-button ${current === 'console-validation' ? 'is-current' : ''}`}
            href={lhref('/console-validation')}
          >
            {labels.console}
          </a>

          <span className="header-divider" aria-hidden="true" />

          {/* Équipe Rutherford : back-office à un clic depuis toutes les pages. */}
          {isTeam ? (
            <a className={`header-admin-link ${current === 'admin' ? 'is-current' : ''}`} href="/admin">
              Admin
            </a>
          ) : null}

          {authedEmail ? (
            <a className={`header-account-chip ${current === 'account' ? 'is-current' : ''}`} href="/account" aria-label={labels.account}>
              <span className="header-account-avatar">
                {initials(authedName, authedEmail)}
                <span className="header-account-dot" aria-hidden="true" />
              </span>
              <span className="header-account-name">{labels.account}</span>
              <span className="header-account-caret" aria-hidden="true">⌄</span>
            </a>
          ) : (
            <a className="header-account-cta" href="/account/sign-in">
              <svg
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-4.4 3.6-8 8-8s8 3.6 8 8" />
              </svg>
              <span className="header-account-cta-label">{labels.signIn}</span>
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

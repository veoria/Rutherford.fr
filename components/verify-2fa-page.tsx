'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';
import { type Locale, useLanguage } from '@/components/language-provider';
import { sessionExpired } from '@/lib/password-session';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

type Copy = {
  kicker: string;
  title: string;
  subtitle: string;
  codeLabel: string;
  codePlaceholder: string;
  verify: string;
  verifying: string;
  noFactor: string;
  enable: string;
  errGeneric: string;
  invalidCode: string;
  retry: string;
};

const COPY: Record<Locale, Copy> = {
  en: {
    kicker: 'Security check',
    title: 'Confirm it’s you',
    subtitle: 'Enter the 6-digit code from your authenticator app to continue.',
    codeLabel: '6-digit code',
    codePlaceholder: '123456',
    verify: 'Verify',
    verifying: 'Verifying…',
    noFactor: 'You need two-factor authentication to access this area.',
    enable: 'Enable two-factor',
    invalidCode: 'Incorrect or expired code. Enter the latest code from your app.',
    retry: 'Try again',
    errGeneric: 'Something went wrong. Please try again.',
  },
  fr: {
    kicker: 'Vérification de sécurité',
    title: 'Confirmez votre identité',
    subtitle: 'Saisissez le code à 6 chiffres de votre application d’authentification pour continuer.',
    codeLabel: 'Code à 6 chiffres',
    codePlaceholder: '123456',
    verify: 'Vérifier',
    verifying: 'Vérification…',
    noFactor: 'La double authentification est requise pour accéder à cet espace.',
    enable: 'Activer la double authentification',
    invalidCode: 'Code incorrect ou expiré. Saisissez le nouveau code affiché par votre application.',
    retry: 'Réessayer',
    errGeneric: 'Une erreur est survenue. Veuillez réessayer.',
  },
  de: {
    kicker: 'Sicherheitsprüfung',
    title: 'Bestätigen Sie, dass Sie es sind',
    subtitle: 'Geben Sie den 6-stelligen Code aus Ihrer Authenticator-App ein, um fortzufahren.',
    codeLabel: '6-stelliger Code',
    codePlaceholder: '123456',
    verify: 'Prüfen',
    verifying: 'Wird geprüft…',
    noFactor: 'Für diesen Bereich ist eine Zwei-Faktor-Authentifizierung erforderlich.',
    enable: 'Zwei-Faktor aktivieren',
    invalidCode: 'Der Code ist falsch oder abgelaufen. Geben Sie den aktuellen Code aus Ihrer App ein.',
    retry: 'Erneut versuchen',
    errGeneric: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
  },
  it: {
    kicker: 'Verifica di sicurezza',
    title: 'Confermi la sua identità',
    subtitle: 'Inserisca il codice a 6 cifre della sua app di autenticazione per continuare.',
    codeLabel: 'Codice a 6 cifre',
    codePlaceholder: '123456',
    verify: 'Verifica',
    verifying: 'Verifica…',
    noFactor: 'Per accedere a quest’area è necessaria l’autenticazione a due fattori.',
    enable: 'Attiva la doppia autenticazione',
    invalidCode: 'Codice errato o scaduto. Inserisca il nuovo codice mostrato dall’app.',
    retry: 'Riprova',
    errGeneric: 'Si è verificato un errore. Riprovi.',
  },
  es: {
    kicker: 'Comprobación de seguridad',
    title: 'Confirme que es usted',
    subtitle: 'Introduzca el código de 6 dígitos de su app de autenticación para continuar.',
    codeLabel: 'Código de 6 dígitos',
    codePlaceholder: '123456',
    verify: 'Verificar',
    verifying: 'Verificando…',
    noFactor: 'Necesita autenticación de dos factores para acceder a esta área.',
    enable: 'Activar doble factor',
    invalidCode: 'El código es incorrecto o ha caducado. Introduzca el nuevo código de la aplicación.',
    retry: 'Reintentar',
    errGeneric: 'Algo salió mal. Inténtelo de nuevo.',
  },
  pt: {
    kicker: 'Verificação de segurança',
    title: 'Confirme que é você',
    subtitle: 'Introduza o código de 6 dígitos da sua aplicação de autenticação para continuar.',
    codeLabel: 'Código de 6 dígitos',
    codePlaceholder: '123456',
    verify: 'Verificar',
    verifying: 'A verificar…',
    noFactor: 'É necessária a autenticação de dois fatores para aceder a esta área.',
    enable: 'Ativar dois fatores',
    invalidCode: 'Código incorreto ou expirado. Introduza o novo código apresentado na aplicação.',
    retry: 'Tentar novamente',
    errGeneric: 'Ocorreu um erro. Tente novamente.',
  },
};

function safeNext(value: string | null): string {
  // Reject protocol-relative ("//", "/\") and absolute URLs, not just "//".
  if (value && /^\/(?![/\\])/.test(value)) return value;
  return '/account';
}

export function AuthenticatorForm({ factorId, onVerified, onExpired }: {
  factorId: string;
  onVerified: () => void;
  onExpired: () => void;
}) {
  const { locale } = useLanguage();
  const t = COPY[locale];
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || code.length !== 6) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      // Start a fresh challenge on each attempt, including after a mistyped code.
      const { error } = await createSupabaseBrowserClient().auth.mfa.challengeAndVerify({ factorId, code });
      if (!error) return onVerified();
      const invalid = error.code === 'mfa_verification_failed' || error.code === 'mfa_challenge_expired';
      if (!invalid && sessionExpired(error)) return onExpired();
      setErrorMsg(invalid ? t.invalidCode : t.errGeneric);
    } catch {
      setErrorMsg(t.errGeneric);
    }
    setCode('');
    setBusy(false);
  };

  return (
    <form className="signin-form" onSubmit={submit}>
      <label htmlFor="v2fa-code" className="signin-label">
        {t.codeLabel}
      </label>
      <input
        id="v2fa-code"
        className="signin-input ph-no-capture"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        placeholder={t.codePlaceholder}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        required
        autoFocus
        disabled={busy}
      />
      <button
        type="submit"
        className="button button-accent signin-submit"
        disabled={busy || code.length < 6}
      >
        {busy ? t.verifying : t.verify}
      </button>
      {errorMsg ? (
        <p role="alert" className="signin-message signin-message-error">{errorMsg}</p>
      ) : null}
    </form>
  );
}

export function Verify2faPage() {
  const { locale } = useLanguage();
  const t = COPY[locale];
  const search = useSearchParams();
  const next = safeNext(search.get('next'));
  const [factorId, setFactorId] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'nofactor' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    createSupabaseBrowserClient().auth.mfa.listFactors().then(({ data, error }) => {
      if (!active) return;
      if (error) setStatus('error');
      else if (data.totp[0]) setFactorId(data.totp[0].id);
      else setStatus('nofactor');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, []);

  return (
    <main className="page-shell" id="top">
      <SiteNav current="account" />

      <section className="signin-section section">
        <div className="container signin-shell">
          <header className="signin-head">
            <p className="section-kicker">{t.kicker}</p>
            <h1>{t.title}</h1>
            <p>{status === 'nofactor' ? t.noFactor : t.subtitle}</p>
          </header>

          <div className="signin-card">
            {factorId ? (
              <AuthenticatorForm
                factorId={factorId}
                onVerified={() => window.location.replace(next)}
                onExpired={() => window.location.replace('/account/sign-in')}
              />
            ) : status === 'nofactor' ? (
              <a className="button button-accent signin-submit" href={`/account/security?next=${encodeURIComponent(next)}`}>
                {t.enable}
              </a>
            ) : status === 'error' ? (
              <>
                <p role="alert" className="signin-message signin-message-error">{t.errGeneric}</p>
                <button className="button button-accent signin-submit" onClick={() => window.location.reload()}>
                  {t.retry}
                </button>
              </>
            ) : null}
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

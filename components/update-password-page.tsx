'use client';

import { useEffect, useState } from 'react';
import { AuthenticatorForm } from '@/components/verify-2fa-page';
import { passwordSession, requiresMfa, sessionExpired, type PasswordSession } from '@/lib/password-session';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';
import { type Locale, useLanguage } from '@/components/language-provider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const MIN_PASSWORD = 8;

type Copy = {
  title: string;
  subtitle: string;
  verifyFirst: string;
  retry: string;
  samePassword: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  confirmLabel: string;
  confirmPlaceholder: string;
  submit: string;
  saving: string;
  saved: string;
  tooShort: string;
  mismatch: string;
  errorGeneric: string;
  expiredTitle: string;
  expiredText: string;
  backToSignin: string;
};

const COPY: Record<Locale, Copy> = {
  en: {
    title: 'Set a new password',
    subtitle: 'Choose a password to sign in with next time — no email link needed.',
    verifyFirst: 'Enter the 6-digit code from your authenticator app before choosing a new password.',
    retry: 'Try again',
    samePassword: 'Choose a password different from your current one.',
    passwordLabel: 'New password',
    passwordPlaceholder: 'At least 8 characters',
    confirmLabel: 'Confirm password',
    confirmPlaceholder: 'Re-enter your password',
    submit: 'Save password',
    saving: 'Saving…',
    saved: 'Password saved. Redirecting…',
    tooShort: 'Password must be at least 8 characters.',
    mismatch: 'The two passwords don’t match.',
    errorGeneric: 'Something went wrong. Please try again.',
    expiredTitle: 'Link expired',
    expiredText: 'This password link is no longer valid. Request a new one from the sign-in page.',
    backToSignin: 'Back to sign in',
  },
  fr: {
    title: 'Définir un nouveau mot de passe',
    subtitle: 'Choisissez un mot de passe pour vos prochaines connexions — sans lien e-mail.',
    verifyFirst: 'Avant de choisir un nouveau mot de passe, saisissez le code à 6 chiffres de votre application d’authentification.',
    retry: 'Réessayer',
    samePassword: 'Choisissez un mot de passe différent de votre mot de passe actuel.',
    passwordLabel: 'Nouveau mot de passe',
    passwordPlaceholder: 'Au moins 8 caractères',
    confirmLabel: 'Confirmez le mot de passe',
    confirmPlaceholder: 'Saisissez à nouveau le mot de passe',
    submit: 'Enregistrer le mot de passe',
    saving: 'Enregistrement…',
    saved: 'Mot de passe enregistré. Redirection…',
    tooShort: 'Le mot de passe doit comporter au moins 8 caractères.',
    mismatch: 'Les deux mots de passe ne correspondent pas.',
    errorGeneric: 'Une erreur est survenue. Veuillez réessayer.',
    expiredTitle: 'Lien expiré',
    expiredText: 'Ce lien de mot de passe n’est plus valide. Demandez-en un nouveau depuis la page de connexion.',
    backToSignin: 'Retour à la connexion',
  },
  de: {
    title: 'Neues Passwort festlegen',
    subtitle: 'Wählen Sie ein Passwort für die nächste Anmeldung — ohne E-Mail-Link.',
    verifyFirst: 'Geben Sie den 6-stelligen Code aus Ihrer Authenticator-App ein, bevor Sie ein neues Passwort festlegen.',
    retry: 'Erneut versuchen',
    samePassword: 'Wählen Sie ein anderes Passwort als Ihr aktuelles.',
    passwordLabel: 'Neues Passwort',
    passwordPlaceholder: 'Mindestens 8 Zeichen',
    confirmLabel: 'Passwort bestätigen',
    confirmPlaceholder: 'Passwort erneut eingeben',
    submit: 'Passwort speichern',
    saving: 'Wird gespeichert…',
    saved: 'Passwort gespeichert. Weiterleitung…',
    tooShort: 'Das Passwort muss mindestens 8 Zeichen lang sein.',
    mismatch: 'Die beiden Passwörter stimmen nicht überein.',
    errorGeneric: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
    expiredTitle: 'Link abgelaufen',
    expiredText: 'Dieser Passwort-Link ist nicht mehr gültig. Fordern Sie auf der Anmeldeseite einen neuen an.',
    backToSignin: 'Zurück zur Anmeldung',
  },
  it: {
    title: 'Imposta una nuova password',
    subtitle: 'Scelga una password per i prossimi accessi — senza link via e-mail.',
    verifyFirst: 'Prima di scegliere una nuova password, inserisca il codice a 6 cifre della sua app di autenticazione.',
    retry: 'Riprova',
    samePassword: 'Scelga una password diversa da quella attuale.',
    passwordLabel: 'Nuova password',
    passwordPlaceholder: 'Almeno 8 caratteri',
    confirmLabel: 'Conferma password',
    confirmPlaceholder: 'Reinserisca la password',
    submit: 'Salva password',
    saving: 'Salvataggio…',
    saved: 'Password salvata. Reindirizzamento…',
    tooShort: 'La password deve contenere almeno 8 caratteri.',
    mismatch: 'Le due password non corrispondono.',
    errorGeneric: 'Si è verificato un errore. Riprovi.',
    expiredTitle: 'Link scaduto',
    expiredText: 'Questo link per la password non è più valido. Ne richieda uno nuovo dalla pagina di accesso.',
    backToSignin: 'Torna all’accesso',
  },
  es: {
    title: 'Establecer una nueva contraseña',
    subtitle: 'Elija una contraseña para sus próximos inicios de sesión — sin enlace por correo.',
    verifyFirst: 'Antes de elegir una nueva contraseña, introduzca el código de 6 dígitos de su aplicación de autenticación.',
    retry: 'Reintentar',
    samePassword: 'Elija una contraseña distinta de la actual.',
    passwordLabel: 'Nueva contraseña',
    passwordPlaceholder: 'Al menos 8 caracteres',
    confirmLabel: 'Confirme la contraseña',
    confirmPlaceholder: 'Vuelva a introducir la contraseña',
    submit: 'Guardar contraseña',
    saving: 'Guardando…',
    saved: 'Contraseña guardada. Redirigiendo…',
    tooShort: 'La contraseña debe tener al menos 8 caracteres.',
    mismatch: 'Las dos contraseñas no coinciden.',
    errorGeneric: 'Algo salió mal. Inténtelo de nuevo.',
    expiredTitle: 'Enlace caducado',
    expiredText: 'Este enlace de contraseña ya no es válido. Solicite uno nuevo desde la página de inicio de sesión.',
    backToSignin: 'Volver al inicio de sesión',
  },
  pt: {
    title: 'Defina uma nova palavra-passe',
    subtitle: 'Escolha uma palavra-passe para iniciar sessão da próxima vez, sem ligação por email.',
    verifyFirst: 'Antes de escolher uma nova palavra-passe, introduza o código de 6 dígitos da sua aplicação de autenticação.',
    retry: 'Tentar novamente',
    samePassword: 'Escolha uma palavra-passe diferente da atual.',
    passwordLabel: 'Nova palavra-passe',
    passwordPlaceholder: 'Pelo menos 8 caracteres',
    confirmLabel: 'Confirmar palavra-passe',
    confirmPlaceholder: 'Volte a introduzir a palavra-passe',
    submit: 'Guardar palavra-passe',
    saving: 'A guardar…',
    saved: 'Palavra-passe guardada. A redirecionar…',
    tooShort: 'A palavra-passe deve ter pelo menos 8 caracteres.',
    mismatch: 'As duas palavras-passe não coincidem.',
    errorGeneric: 'Ocorreu um erro. Tente novamente.',
    expiredTitle: 'Ligação expirada',
    expiredText: 'Esta ligação de palavra-passe já não é válida. Solicite uma nova a partir da página de início de sessão.',
    backToSignin: 'Voltar ao início de sessão',
  },
};

export function UpdatePasswordPage() {
  const { locale } = useLanguage();
  const t = COPY[locale];
  const [session, setSession] = useState<PasswordSession | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // The email callback and signed-in password changes share this page.
  useEffect(() => {
    let active = true;
    passwordSession(createSupabaseBrowserClient().auth).then(result => {
      if (active) setSession(result);
    });
    return () => { active = false; };
  }, []);

  const verifySession = async (userId: string) => {
    setSession(null);
    const checked = await passwordSession(createSupabaseBrowserClient().auth, userId);
    setSession(checked.step === 'verify' ? { step: 'unavailable' } : checked);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (session?.step !== 'password' || status === 'saving' || status === 'saved') return;
    if (password.length < MIN_PASSWORD) {
      setStatus('error');
      setErrorMsg(t.tooShort);
      return;
    }
    if (password !== confirm) {
      setStatus('error');
      setErrorMsg(t.mismatch);
      return;
    }
    setStatus('saving');
    setErrorMsg(null);
    const { auth } = createSupabaseBrowserClient();
    const leaveForm = (next: PasswordSession) => {
      setPassword('');
      setConfirm('');
      setStatus('idle');
      setSession(next);
    };
    // A login in another tab may have replaced the recovery session.
    const checked = await passwordSession(auth, session.userId);
    if (checked.step !== 'password') return leaveForm(checked);
    try {
      const { error } = await auth.updateUser({ password });
      if (error) {
        if (requiresMfa(error)) return leaveForm(await passwordSession(auth, session.userId, true));
        if (sessionExpired(error)) return leaveForm({ step: 'expired' });
        setStatus('error');
        setErrorMsg(error.code === 'same_password' ? t.samePassword : t.errorGeneric);
        return;
      }
    } catch {
      setStatus('error');
      setErrorMsg(t.errorGeneric);
      return;
    }
    setPassword('');
    setConfirm('');
    setStatus('saved');
    setTimeout(() => {
      window.location.href = '/account';
    }, 1200);
  };

  const expired = session?.step === 'expired';
  const busy = status === 'saving' || status === 'saved';
  return (
    <main className="page-shell" id="top">
      <SiteNav current="account" />

      <section className="signin-section section">
        <div className="container signin-shell">
          <header className="signin-head">
            <p className="section-kicker">Rutherford</p>
            <h1>{expired ? t.expiredTitle : t.title}</h1>
            <p aria-live="polite">
              {expired ? t.expiredText : session?.step === 'verify' ? t.verifyFirst :
                session?.step === 'password' ? t.subtitle : null}
            </p>
          </header>

          <div className="signin-card">
            {!session ? null : session.step === 'verify' ? (
              <AuthenticatorForm
                factorId={session.factorId}
                onVerified={() => verifySession(session.userId)}
                onExpired={() => setSession({ step: 'expired' })}
              />
            ) : session.step === 'unavailable' ? (
              <>
                <p role="alert" className="signin-message signin-message-error">{t.errorGeneric}</p>
                <button className="button button-accent signin-submit" onClick={() => window.location.reload()}>
                  {t.retry}
                </button>
              </>
            ) : expired ? (
              <a className="button button-accent signin-submit" href="/account/sign-in">
                {t.backToSignin}
              </a>
            ) : (
              <>
                <form className="signin-form" onSubmit={handleSubmit}>
                  <label htmlFor="pw-new" className="signin-label">
                    {t.passwordLabel}
                  </label>
                  <input
                    id="pw-new"
                    type="password"
                    className="signin-input"
                    placeholder={t.passwordPlaceholder}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={MIN_PASSWORD}
                    autoComplete="new-password"
                    disabled={busy}
                  />

                  <label htmlFor="pw-confirm" className="signin-label">
                    {t.confirmLabel}
                  </label>
                  <input
                    id="pw-confirm"
                    type="password"
                    className="signin-input"
                    placeholder={t.confirmPlaceholder}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    minLength={MIN_PASSWORD}
                    autoComplete="new-password"
                    disabled={busy}
                  />

                  <button
                    type="submit"
                    className="button button-accent signin-submit"
                    disabled={busy}
                  >
                    {status === 'saving' ? t.saving : t.submit}
                  </button>
                </form>

                {status === 'saved' ? (
                  <p className="signin-message signin-message-success">{t.saved}</p>
                ) : null}
                {status === 'error' && errorMsg ? (
                  <p role="alert" className="signin-message signin-message-error">{errorMsg}</p>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

'use client';

import { useId, useRef, useState } from 'react';
import { useLanguage } from '@/components/language-provider';
import { checkConsoleEmail } from '@/lib/console-email';

const messages = {
  en: ['Check the email address, including the domain ending.', 'Use'],
  fr: ['Vérifiez l’adresse e-mail, notamment la fin du domaine.', 'Utiliser'],
  de: ['Prüfen Sie die E-Mail-Adresse, insbesondere die Domainendung.', 'Übernehmen'],
  it: ['Verifichi l’indirizzo e-mail, in particolare l’estensione del dominio.', 'Usa'],
  es: ['Revise el correo electrónico, en especial la extensión del dominio.', 'Usar'],
  pt: ['Verifique o endereço de e-mail, em especial a extensão do domínio.', 'Usar'],
  zh: ['请检查电子邮箱地址，尤其是域名后缀。', '使用'],
  th: ['โปรดตรวจสอบที่อยู่อีเมล โดยเฉพาะส่วนท้ายของโดเมน', 'ใช้'],
};

type Props = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (email: string) => void;
  attempted: boolean;
  disabled?: boolean;
  invitation?: boolean;
};

export function ConsoleEmailField({ label, placeholder, value, onChange, attempted, disabled, invitation }: Props) {
  const { siteLocale } = useLanguage();
  const [message, use] = messages[siteLocale];
  const [blurred, setBlurred] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const prefix = invitation ? 'cvi' : 'cv';
  const check = checkConsoleEmail(value);
  const showError = !check.valid && (attempted || (blurred && !!value));
  return (
    <div className={prefix + '-field cv-email-field'}>
      <label className={prefix + '-label'} htmlFor={id}>
        {label} {!invitation && <em>*</em>}
      </label>
      <input
        ref={input}
        id={id}
        className={prefix + '-input'}
        type="email"
        autoComplete={invitation ? 'off' : 'email'}
        autoCapitalize="none"
        spellCheck={false}
        required
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setBlurred(true)}
        aria-invalid={showError}
        aria-describedby={showError ? id + '-error' : undefined}
      />
      {showError && (
        <div className="cv-email-error" id={id + '-error'} role="alert">
          {message}
          {check.suggestion && (
            <button type="button" disabled={disabled} onClick={() => {
              onChange(check.suggestion!);
              input.current?.focus();
            }}>
              {use} <bdi>{check.suggestion}</bdi>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

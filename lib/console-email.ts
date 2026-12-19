import tlds from 'tlds';

// Compare DNS labels in ASCII form so international domains work both as
// Unicode and as punycode. No lookup or transmission of the address.
const extensions = new Set(tlds.map((tld) => new URL('https://x.' + tld).hostname.slice(2)));

type EmailCheck = { valid: true } | { valid: false; suggestion?: string };
const invalid = { valid: false } as const;

export function checkConsoleEmail(value: string): EmailCheck {
  const email = value.trim();
  if (email.length > 200) return invalid;
  const [local, domain, extra] = email.split('@');
  if (!local || !domain || extra !== undefined || local.length > 64) return invalid;
  if (!/^[\p{L}\p{M}\p{N}.!#$%&'*+/=?^_`{|}~-]+$/u.test(local) ||
      local.startsWith('.') || local.endsWith('.') || local.includes('..')) return invalid;
  if (!/^[\p{L}\p{M}\p{N}.-]+$/u.test(domain)) return invalid;

  let host: string;
  try {
    host = new URL('https://' + domain).hostname;
  } catch {
    return invalid;
  }
  const labels = host.split('.');
  if (labels.length < 2 || labels.some((label) =>
    !label || label.length > 63 || label.startsWith('-') || label.endsWith('-')
  )) return invalid;

  const extension = labels[labels.length - 1];
  if (extensions.has(extension)) return { valid: true };

  // Only offer a correction for unassigned endings. Never change .co,
  // .cm, .com.au or another valid domain based on a similarity score.
  if (/^(?:com[a-z]|con|cmo|ocm|omc|c0m)$/.test(extension)) {
    return { valid: false, suggestion: local + '@' + domain.slice(0, domain.lastIndexOf('.') + 1) + 'com' };
  }
  return invalid;
}

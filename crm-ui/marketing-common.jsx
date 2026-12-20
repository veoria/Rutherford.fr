import { networkNames, mediaAllowed } from '../lib/crm/marketing-content';

export const names = { R: 'Rutherford', V: 'VEORIA' };
export const states = {
  draft: 'Brouillon',
  approved: 'Validée',
  scheduled: 'Programmée',
  published: 'Publiée',
  sending: 'Envoi à vérifier',
  failed: 'Échec',
  cancelled: 'Archivée',
};
const artwork = {
  linkedin: (
    <>
      <circle cx="6" cy="6" r="1.7" />
      <path d="M4.6 9h3v10.5h-3zm5 0h3v1.4c1.9-2.9 7-2.3 7 2.8v6.3h-3.1v-5.7c0-3.4-3.8-3.3-3.8.2v5.5h-3.1z" />
    </>
  ),
  tiktok: (
    <path d="M13 3h3c.4 3 2 4.4 4.7 4.7v3.2a8 8 0 0 1-4.7-1.6v6a5.9 5.9 0 1 1-7-5.8v3.3a2.7 2.7 0 1 0 4 2.5z" />
  ),
  instagram: (
    <>
      <g fill="none" stroke="white" strokeWidth="1.9">
        <rect x="4" y="4" width="16" height="16" rx="5" />
        <circle cx="12" cy="12" r="4" />
      </g>
      <circle cx="17.1" cy="6.9" r="1" />
    </>
  ),
  facebook: <path d="M10 22v-8H7v-3.5h3V8c0-4.9 3.2-5.5 7.5-4.8v3.3c-3.3-.3-3.5.2-3.5 2v2h3.5L17 14h-3v8z" />,
  youtube: <path d="m9 6 10 6-10 6z" />,
  x: (
    <path
      fillRule="evenodd"
      d="M3 4h5.7l4.6 6.1L18.6 4H21l-6.6 7.6L21 20h-5.6l-5.1-6.7L4.6 20H2.2l7-8.1zm3.3 1.6 10 12.8h1.5L8 5.6z"
    />
  ),
};
export function Channel({ channel, compact = false }) {
  return (
    <span className="mk-channel" title={networkNames[channel]}>
      <svg
        viewBox="0 0 24 24"
        fill="white"
        data-channel={channel}
        aria-hidden={!compact}
        role="img"
        aria-label={networkNames[channel]}
      >
        {artwork[channel]}
      </svg>
      {!compact && networkNames[channel]}
    </span>
  );
}
export function Status({ status }) {
  return (
    <span className="mk-status" data-state={status}>
      {states[status]}
    </span>
  );
}
export function Media({ url, thumb = false }) {
  if (!url || !mediaAllowed(url)) return null;
  if (!url.startsWith('https://rutherford.fr/images/'))
    return (
      <a className="mk-external" href={url} target="_blank" rel="noopener noreferrer">
        Vérifier le média ↗
      </a>
    );
  const src = new URL(url).pathname;
  if (/\.mp4$/i.test(src)) {
    const poster = src.startsWith('/images/colorloop-ai/clips/') ? src.replace(/\.mp4$/, '-poster.webp') : '';
    if (thumb && poster) return <img alt="" src={poster} />;
    return <video src={src} controls playsInline preload="metadata" poster={poster || undefined} />;
  }
  return <img src={src} alt={thumb ? '' : 'Visuel de la publication'} />;
}

const cover = 'https://rutherford.fr/images/blog/covers/';
export const ideas = {
  R: [
    {
      title: 'Le pupitre est-il compatible ?',
      channel: 'linkedin',
      mediaUrl: cover + 'press-console-closed-loop-compatibility-86f1c289.jpg',
      fr: 'Peut-on automatiser les corrections d’encrage sur une presse offset déjà installée ?\n\nLe modèle de la presse est un premier indice. Les photos du pupitre permettent à notre équipe de vérifier la configuration. Demandez votre Console Validation.',
      en: 'Can you automate ink adjustments on the offset press you already run?\n\nThe press model is a starting point. Photos of the console help our team check your configuration. Send us your Console Validation request.',
    },
    {
      title: 'Dans l’atelier · Speedmaster XL',
      channel: 'tiktok',
      mediaUrl: 'https://rutherford.fr/images/colorloop-ai/clips/speedmaster-xl.mp4',
      fr: 'Sur votre presse, combien de feuilles faut-il pour obtenir le bon à tirer ?\n\n#Imprimerie #Offset #Speedmaster',
      en: 'How many sheets does it take your team to get to the first approved sheet?\n\n#PrintShop #OffsetPrinting #Speedmaster',
    },
    {
      title: 'Imprimer en sept couleurs',
      channel: 'instagram',
      mediaUrl: cover + 'extended-gamut-ecg-when-7-color-pays-off-f3b9ea8d.jpg',
      fr: 'Noir, cyan, magenta, jaune, orange, vert, violet. Sur quels travaux utilisez-vous la gamme étendue pour limiter les changements d’encre ?\n\n#Offset #Packaging #ECG',
      en: 'Black, cyan, magenta, yellow, orange, green, violet. Which jobs do you run with an extended gamut to reduce ink changes?\n\n#OffsetPrinting #Packaging #ECG',
    },
  ],
  V: [
    {
      title: 'Découvrir DeltaOne',
      channel: 'linkedin',
      mediaUrl: 'https://rutherford.fr/images/veoria-deltaone-1.jpg',
      fr: 'Comment votre équipe vérifie-t-elle la couleur au quotidien ? Découvrez DeltaOne et échangez avec VEORIA sur vos besoins en atelier.',
      en: 'How does your team check colour every day? Explore DeltaOne and tell the VEORIA team about your workflow.',
    },
    {
      title: 'Le geste de mesure',
      channel: 'instagram',
      mediaUrl: 'https://rutherford.fr/images/veoria-deltaone-2.jpg',
      fr: 'À quel moment mesurez-vous la couleur pendant le tirage ? Partagez votre méthode en commentaire.\n\n#DeltaOne #Imprimerie',
      en: 'When do you measure colour during a print run? Tell us about your method in the comments.\n\n#DeltaOne #Print',
    },
    {
      title: 'Démonstration DeltaOne',
      channel: 'facebook',
      mediaUrl: 'https://rutherford.fr/images/veoria-deltaone-3.jpg',
      fr: 'Une question sur DeltaOne ? Dites-nous ce que vous souhaitez voir lors d’une démonstration de VEORIA.',
      en: 'Have a question about DeltaOne? Let us know what you would like to see in a VEORIA demonstration.',
    },
  ],
};
export const languages = {
  en: 'Anglais',
  fr: 'Français',
  de: 'Allemand',
  es: 'Espagnol',
  it: 'Italien',
  pt: 'Portugais',
  other: 'Autre',
};
export const fields = {
  views: 'Vues',
  impressions: 'Impressions',
  clicks: 'Clics',
  likes: 'Réactions',
  comments: 'Commentaires',
  shares: 'Partages',
};
export const formatTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
export const refFor = ({ id, revision }) => ({ id, revision });
export const contentFor = ({ channel, title, text, mediaUrl, language, scheduledAt, track }) => ({
  channel,
  title,
  text,
  mediaUrl,
  language,
  scheduledAt,
  track,
});

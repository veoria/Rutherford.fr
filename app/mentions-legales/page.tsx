import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';

export const metadata: Metadata = {
  title: 'Mentions légales | Rutherford',
};

// Same company details as colorloop.ai/legal-notice.
export default function MentionsLegalesPage() {
  return (
    <main className="page-shell" id="top">
      <SiteNav />
      <section className="section legal-page">
        <div className="container legal-prose">
          <p className="section-kicker">Rutherford.fr</p>
          <h1>Mentions légales</h1>

          <h2>Éditeur du site</h2>
          <p>
            RUTHERFORD SASU (société par actions simplifiée unipersonnelle), au capital de 31 338 €. Siège social : 45 Grande
            Rue, 72450 Montfort-le-Gesnois, France. RCS Le Mans 938 980 877. TVA intracommunautaire : FR78938980877.
            Directeur de la publication : François-Xavier David. Contact :{' '}
            <a href="mailto:contact@rutherford.fr">contact@rutherford.fr</a>, +33 6 07 04 84 38.
          </p>

          <h2>Hébergement</h2>
          <p>
            Site hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis, +1 559 288 7060,{' '}
            <a href="https://vercel.com/contact" target="_blank" rel="noreferrer">vercel.com/contact</a>. Comptes et fichiers : Supabase, Inc., données
            conservées à Londres, au Royaume-Uni.
          </p>

          <h2>Propriété intellectuelle</h2>
          <p>
            L’ensemble des contenus de ce site (marques, logos, textes, visuels) est la propriété de RUTHERFORD SASU ou
            de ses partenaires, et est protégé par le droit de la propriété intellectuelle. Toute reproduction sans
            autorisation est interdite.
          </p>

          <h2>Données personnelles</h2>
          <p>
            Le traitement de vos données est décrit dans notre{' '}
            <a href="/confidentialite">politique de confidentialité</a>.
          </p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

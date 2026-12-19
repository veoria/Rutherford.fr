import { notFound, redirect } from 'next/navigation';
import { getAdminAccess } from '@/lib/admin-access';
import { activityReview } from '@/lib/reseller-activity-server';
import { ResellerReview } from '@/components/reseller-review';
import { SiteNav } from '@/components/site-nav';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bilans revendeurs · Rutherford', robots: { index: false, follow: false } };

export default async function ReviewPage() {
  const access = await getAdminAccess();
  if (!access.ok) {
    const next = '/admin/reseller-activity';
    if (access.reason === 'unauthenticated') redirect('/account/sign-in?next=' + next);
    if (access.reason === 'needs_2fa_challenge') redirect('/account/verify-2fa?next=' + next);
    if (access.reason === 'needs_2fa_setup') redirect('/account/security?next=' + next);
    notFound();
  }
  const history = await activityReview().catch(() => null);
  return (
    <main className="page-shell">
      <SiteNav current="admin" />
      <section className="admin-section section">
        <div className="container">
          <a href="/admin">← Tableau de bord</a>
          {!history ? (
            <p role="alert">Historique indisponible.</p>
          ) : !history.asOf ? (
            <p>Aucun historique importé.</p>
          ) : (
            <ResellerReview
              initial={history.rows}
              partners={history.partners}
              asOf={history.asOf}
              canManage={access.canManage}
            />
          )}
        </div>
      </section>
    </main>
  );
}

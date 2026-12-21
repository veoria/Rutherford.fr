import type { Metadata } from 'next';
import { OG_IMAGE } from '@/lib/seo';
import { notFound } from 'next/navigation';
import { ACCOUNT_ENABLED } from '@/lib/features';
import { Suspense } from 'react';
import { SignInPage } from '@/components/sign-in-page';

export const metadata: Metadata = {
  title: 'Your partner account | Rutherford',
  description: 'Sign in or create your free account: presses, validations and clients in one place.',
  openGraph: {
    title: 'Your partner account | Rutherford',
    description: 'Sign in or create your free account: presses, validations and clients in one place.',
    url: 'https://rutherford.fr/account/sign-in',
    siteName: 'Rutherford.fr',
    images: [OG_IMAGE],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Your partner account | Rutherford',
    description: 'Sign in or create your free account: presses, validations and clients in one place.',
    images: [OG_IMAGE.url],
  },
};

export const dynamic = 'force-dynamic';

export default function SignInRoute() {
  if (!ACCOUNT_ENABLED) notFound();
  return (
    <Suspense>
      <SignInPage />
    </Suspense>
  );
}

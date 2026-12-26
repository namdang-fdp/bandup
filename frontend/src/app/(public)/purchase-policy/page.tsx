import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { site } from '@/config/site';
import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { PolicyPage } from '@/features/legal/components/policy-page';
import { hasSessionCookie } from '@/lib/auth/session';
import { showsPolicy } from '@/lib/billing/server';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('purchasePolicy');
    return {
        metadataBase: new URL(site.url),
        title: t('title'),
        description: t('description'),
        alternates: { canonical: '/purchase-policy' },
    };
}

export default async function Page() {
    if (!(await showsPolicy())) notFound();
    const signedIn = await hasSessionCookie();
    return (
        <PolicyPage
            name="purchasePolicy"
            language={<LocaleSwitcher signedIn={signedIn} />}
        />
    );
}

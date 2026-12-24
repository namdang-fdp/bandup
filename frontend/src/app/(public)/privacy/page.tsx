import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { site } from '@/config/site';
import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { PolicyPage } from '@/features/legal/components/policy-page';
import { hasSessionCookie } from '@/lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('privacy');
    return {
        metadataBase: new URL(site.url),
        title: t('title'),
        description: t('description'),
        alternates: { canonical: '/privacy' },
    };
}

export default async function Page() {
    const signedIn = await hasSessionCookie();
    return <PolicyPage language={<LocaleSwitcher signedIn={signedIn} />} />;
}

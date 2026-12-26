import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { site } from '@/config/site';
import { BlogShelf } from '@/features/blog/components/blog-shelf';
import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { Landing } from '@/features/marketing/components/landing';
import { hasSessionCookie } from '@/lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('landing');
    const [title, description] = [t('title'), t('description')];
    return {
        metadataBase: new URL(site.url),
        title: { absolute: title },
        description,
        alternates: { canonical: '/' },
        openGraph: {
            type: 'website',
            siteName: site.name,
            url: '/',
            locale: (await getLocale()) === 'en' ? 'en_US' : 'vi_VN',
            title,
            description,
            images: [{ url: '/landing/share.jpg', width: 1200, height: 630 }],
        },
        twitter: { card: 'summary_large_image' },
    };
}

export default async function Page() {
    const signedIn = await hasSessionCookie();
    return (
        <Landing
            signedIn={signedIn}
            language={<LocaleSwitcher signedIn={signedIn} />}
            blog={
                // Comes later in the same answer: the page does not wait for it.
                <Suspense>
                    <BlogShelf />
                </Suspense>
            }
        />
    );
}

import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PublicPage } from '@/features/identity/components/public-page';

export async function generateMetadata(): Promise<Metadata> {
    return {
        title: (await getTranslations('identity'))('publicPage.title'),
        // Shown to learners who are signed in, not to the whole web.
        robots: { index: false, follow: false },
    };
}

export default async function Page({
    params,
}: {
    params: Promise<{ handle: string }>;
}) {
    return <PublicPage handle={(await params).handle} />;
}

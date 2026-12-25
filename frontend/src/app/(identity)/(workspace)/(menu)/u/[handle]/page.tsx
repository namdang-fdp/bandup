import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Learner } from './learner';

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
    return <Learner handle={(await params).handle} />;
}

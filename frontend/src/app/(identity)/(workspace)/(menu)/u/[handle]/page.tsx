import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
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
    return (
        <Texts
            names={[
                'identity.close',
                'identity.working',
                'identity.joined',
                'identity.publicPage.title',
                'identity.publicPage.edit',
                'identity.publicPage.report',
                'identity.publicPage.reportSubject',
                'identity.publicPage.takeDown',
                'identity.publicPage.takeDownText',
                'community',
                'blog.featured',
                'blog.someone',
                'blog.minutes',
                'blog.reactionCount',
                'blog.commentCount',
                'blog.postsOf',
            ]}
        >
            <Learner handle={(await params).handle} />
        </Texts>
    );
}

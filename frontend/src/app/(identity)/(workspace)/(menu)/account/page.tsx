import { getTranslations } from 'next-intl/server';
import { PersonalPage } from '@/features/identity/components/personal-page';
import { AttemptCount } from '@/features/practice/components/attempt-count';
import { RecentAttempts } from '@/features/practice/components/recent-attempts';
import { WordCount } from '@/features/vocabulary/components/word-count';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('profile') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.examHint',
                'identity.avatar',
                'identity.cover',
                'identity.publicPage.open',
                'identity.*',
                'content.cancel',
                'content.list',
                'practice.title',
                'practice.resume',
                'practice.today',
                'practice.onDay',
                'practice.abandon',
                'practice.list.skill',
                'practice.marks',
                'practice.estimate',
                'practice.notGraded',
                'practice.notGradedSkill',
                'practice.history',
                'practice.removed.title',
                'vocabulary.stats',
            ]}
        >
            <PersonalPage
                results={
                    <>
                        <AttemptCount />
                        <WordCount />
                    </>
                }
            >
                <RecentAttempts />
            </PersonalPage>
        </Texts>
    );
}

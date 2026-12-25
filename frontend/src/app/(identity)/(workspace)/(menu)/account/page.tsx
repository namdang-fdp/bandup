import { getTranslations } from 'next-intl/server';
import { TodayCard } from '@/features/engagement/components/today-card';
import { PersonalPage } from '@/features/identity/components/personal-page';
import { AttemptCount } from '@/features/practice/components/attempt-count';
import { RecentAttempts } from '@/features/practice/components/recent-attempts';
import { WordCount } from '@/features/vocabulary/components/word-count';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('profile') };
}

export default function Page() {
    return (
        <PersonalPage
            results={
                <>
                    <AttemptCount />
                    <WordCount />
                </>
            }
        >
            <TodayCard linked />
            <RecentAttempts />
        </PersonalPage>
    );
}

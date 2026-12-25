import { getTranslations } from 'next-intl/server';
import { NextPractice } from '@/features/analytics/components/next-practice';
import { SkillScores } from '@/features/analytics/components/skill-scores';
import { LeagueCard } from '@/features/engagement/components/league-card';
import { TodayCard } from '@/features/engagement/components/today-card';
import { HomePage } from '@/features/identity/components/home-page';
import { ContinueAttempt } from '@/features/practice/components/continue-attempt';
import { DueWords } from '@/features/vocabulary/components/due-words';
import { RecentMissing } from '@/features/vocabulary/components/recent-missing';

export async function generateMetadata() {
    return { title: (await getTranslations('home'))('title') };
}

export default function Page() {
    return (
        <HomePage
            tasks={[
                <ContinueAttempt key="open" />,
                <DueWords key="words" />,
                <NextPractice key="next" />,
            ]}
            today={<TodayCard linked />}
        >
            <SkillScores />
            <LeagueCard />
            <RecentMissing />
        </HomePage>
    );
}

import { getTranslations } from 'next-intl/server';
import { NextPractice } from '@/features/analytics/components/next-practice';
import { SkillScores } from '@/features/analytics/components/skill-scores';
import { WeakParts } from '@/features/analytics/components/weak-parts';
import { AchievementsTile } from '@/features/engagement/components/achievements-tile';
import { LeagueCard } from '@/features/engagement/components/league-card';
import { TodayCard } from '@/features/engagement/components/today-card';
import { HomePage } from '@/features/identity/components/home-page';
import { ContinueAttempt } from '@/features/practice/components/continue-attempt';
import { LatestAttempts } from '@/features/practice/components/latest-attempts';
import { DueWords } from '@/features/vocabulary/components/due-words';
import { RecentMissing } from '@/features/vocabulary/components/recent-missing';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('home'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'identity.setGoal',
                'identity.daysLeft',
                'home',
                'practice.today',
                'practice.onDay',
                'practice.marks',
                'practice.estimate',
                'practice.notGraded',
                'practice.history.emptyTitle',
                'practice.history.recent',
                'practice.history.all',
                'practice.removed.title',
                'engagement',
                'achievements.title',
                'achievements.xp.title',
                'achievements.xp.amount',
                'achievements.badges',
                'analytics.goal.noScore',
                'analytics.progress',
                'league.gap',
                'league.lead',
                'league.begin',
                'league.out.join',
                'league.waiting.text',
                'league.placing.title',
                'league.yours',
                'league.row',
                'league.failed',
                'league.open',
                'league.place',
                'league.invite',
                'ideas.missing',
                'ideas.save',
                'ideas.saving',
                'ideas.saved',
                'ideas.saveTerm',
                'ideas.openDeck',
            ]}
        >
            <HomePage
                scores={<SkillScores />}
                tasks={[
                    <ContinueAttempt key="open" />,
                    <DueWords key="words" />,
                    <NextPractice key="next" />,
                ]}
                today={<TodayCard linked />}
                weak={<WeakParts />}
                league={<LeagueCard />}
                attempts={<LatestAttempts />}
                achievements={<AchievementsTile />}
            >
                <RecentMissing />
            </HomePage>
        </Texts>
    );
}

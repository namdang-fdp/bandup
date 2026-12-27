'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { OldScores } from '@/features/analytics/components/old-scores';
import { WelcomeHabit } from '@/features/engagement/components/welcome-habit';
import { Loading } from '@/features/identity/components/session-gate';
import { WelcomeGoal } from '@/features/identity/components/welcome-goal';
import { WelcomeStart } from '@/features/practice/components/welcome-start';
import {
    WelcomeTask,
    type Weakest,
} from '@/features/practice/components/welcome-task';
import { nextWelcome, useMark } from '@/lib/auth/profile';
import { useAccount } from '@/lib/auth/use-account';

const first = { GOAL: 1, HABIT: 3, START: 4 } as const;

/** The questions of the first visit. Each answer is saved on the way, so leaving loses nothing. */
export function Welcome() {
    const { profile } = useAccount();
    const router = useRouter();
    const mark = useMark();
    const [weakest, setWeakest] = useState<Weakest>();
    const [step, go] = useState<1 | 2 | 3 | 4 | 5 | undefined>(() => {
        const next = nextWelcome(profile);
        return next && first[next];
    });
    useEffect(() => {
        if (!step) router.replace('/home');
    }, [step, router]);
    const finish = (lowest?: Weakest) => {
        mark('START');
        setWeakest(lowest);
        go(5);
    };
    switch (step) {
        case undefined:
            return <Loading />;
        case 1:
        case 2:
            return <WelcomeGoal step={step} onStep={go} onDone={() => go(3)} />;
        case 3:
            return (
                <WelcomeHabit
                    onBack={() => go(profile.targetExam ? 2 : 1)}
                    onDone={() => go(4)}
                />
            );
        case 4:
            return (
                <WelcomeStart
                    onBack={() => go(3)}
                    onLater={() => finish()}
                    scores={
                        <OldScores
                            onSaved={({ exam, scores }) => {
                                const { skill } = scores.reduce((low, next) =>
                                    next.score < low.score ? next : low,
                                );
                                finish({ exam, skill });
                            }}
                        />
                    }
                />
            );
        case 5:
            return <WelcomeTask weakest={weakest} onBack={() => go(4)} />;
    }
}

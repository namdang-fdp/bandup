'use client';

import { BookOpenCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { StatTile } from '@/components/stat-tile';
import { useAttempts } from '../hooks/use-attempts';

/** How many attempts the learner handed in, with or without a grade yet. */
export function AttemptCount() {
    const t = useTranslations('practice.history');
    const list = useAttempts({
        status: ['SUBMITTED', 'GRADING', 'GRADED'],
        size: 1,
    });
    return (
        <ListState query={list} rows={1}>
            {({ meta: { total } }) =>
                total ? (
                    <StatTile
                        href="/attempts"
                        icon={BookOpenCheck}
                        value={total}
                        text={t('handedIn')}
                    />
                ) : (
                    <StatTile
                        href="/practice"
                        icon={BookOpenCheck}
                        text={t('first')}
                    />
                )
            }
        </ListState>
    );
}

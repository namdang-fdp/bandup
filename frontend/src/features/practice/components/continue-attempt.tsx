'use client';

import { useTranslations } from 'next-intl';
import { kindLooks, skillLooks } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { TaskRow } from '@/components/task-row';
import { useAttempts } from '../hooks/use-attempts';
import { scopeOf } from '../utils/scope';

/** The newest attempt that was not handed in. Nothing when there is none. */
export function ContinueAttempt() {
    const t = useTranslations('home');
    return (
        <ListState
            query={useAttempts({ status: ['IN_PROGRESS'], size: 1 })}
            rows={1}
        >
            {({ data: [attempt] }) => {
                if (!attempt) return null;
                const scope = scopeOf(attempt.examCode, attempt.partCodes);
                return (
                    <TaskRow
                        look={
                            scope.length === 1
                                ? skillLooks[scope[0].skill]
                                : kindLooks.FULL
                        }
                        title={attempt.testTitle}
                        text={t('open')}
                        href={`/attempts/${attempt.id}`}
                        action={t('resume')}
                    />
                );
            }}
        </ListState>
    );
}

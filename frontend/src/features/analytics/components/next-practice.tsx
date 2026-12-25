'use client';

import { useTranslations } from 'next-intl';
import {
    kindLooks,
    skillLooks,
    useExamText,
} from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { TaskRow } from '@/components/task-row';
import { useGoalProgress } from '../hooks/use-analytics';
import { weakestOf } from '../utils/weakest';

/** What to practise next: the weakest part, or any test while that is not known. */
export function NextPractice() {
    const t = useTranslations('home');
    const { part } = useExamText();
    const { exam, query } = useGoalProgress();
    return (
        <ListState query={query} rows={1}>
            {({ skills }) => {
                const weakest = weakestOf(skills);
                return weakest ? (
                    <TaskRow
                        look={skillLooks[weakest.skill]}
                        title={part(weakest.partCode)}
                        text={t('weakest')}
                        href={`/practice?exam=${exam}&skill=${weakest.skill}`}
                        action={t('practise')}
                    />
                ) : (
                    <TaskRow
                        look={kindLooks.FULL}
                        title={t('anyTest', { exam })}
                        href={`/practice?exam=${exam}`}
                        action={t('choose')}
                    />
                );
            }}
        </ListState>
    );
}

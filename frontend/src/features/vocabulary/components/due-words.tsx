'use client';

import { Brain } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { TaskRow } from '@/components/task-row';
import { useToday } from '../hooks/use-reviews';

const look = { icon: Brain, color: 'bg-brand-soft text-brand-text' };

/** The words to review today, both ways together. Nothing when there are none. */
export function DueWords() {
    const t = useTranslations('home');
    return (
        <ListState query={useToday()} rows={1}>
            {(today) => {
                const count = today.reduce((sum, one) => sum + one.dueCount, 0);
                return (
                    count > 0 && (
                        <TaskRow
                            look={look}
                            title={t('words', { count })}
                            href="/review"
                            action={t('review')}
                        />
                    )
                );
            }}
        </ListState>
    );
}

'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAttempts } from '../hooks/use-attempts';
import { periodOf } from '../utils/periods';
import { AttemptRow } from './attempt-history';

/** The newest five. Nothing at all before the first one. */
export function RecentAttempts() {
    const t = useTranslations('practice.history');
    const list = useAttempts({ size: 5 });
    if (list.data?.data.length === 0) return null;
    return (
        <section aria-labelledby="recent-attempts" className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
                <h2 id="recent-attempts" className="text-2xl">
                    {t('recent')}
                </h2>
                <Button variant="link" className="px-0" asChild>
                    <Link href="/attempts">{t('all')}</Link>
                </Button>
            </div>
            <ListState query={list}>
                {({ data }) => (
                    <Card className="block px-2 py-2 md:px-3">
                        <ul className="divide-y">
                            {data.map((attempt) => (
                                <AttemptRow
                                    key={attempt.id}
                                    attempt={attempt}
                                    today={
                                        periodOf(attempt.startedAt) === 'today'
                                    }
                                />
                            ))}
                        </ul>
                    </Card>
                )}
            </ListState>
        </section>
    );
}

'use client';

import { Eye, Keyboard } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Direction } from '../api/decks';
import { useToday } from '../hooks/use-reviews';

export const reviewPath: Record<Direction, string> = {
    EN_VI: '/review/en-vi',
    VI_EN: '/review/vi-en',
};
const icons = { EN_VI: Eye, VI_EN: Keyboard };
const tile =
    'bg-card grid h-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-3xl p-5 shadow-sm sm:grid-cols-[auto_minmax(0,1fr)_auto]';

/** How many words are due today in each direction, and the way to review them. */
export function DueTiles() {
    const t = useTranslations('wordReview');
    const direction = useTranslations('vocabulary.direction');
    return (
        <ListState query={useToday()} rows={1}>
            {(today) => (
                <ul className="grid gap-4 md:grid-cols-2">
                    {today.map((item) => {
                        const { dueCount, newCount, waitingCount } = item;
                        const Icon = icons[item.direction];
                        const more = [
                            newCount > 0 && t('fresh', { count: newCount }),
                            waitingCount > 0 &&
                                t('waiting', { count: waitingCount }),
                        ].filter(Boolean);
                        const body = (
                            <>
                                <span className="bg-brand-soft text-brand-text grid size-12 place-items-center rounded-2xl">
                                    <Icon aria-hidden className="size-6" />
                                </span>
                                <span className="min-w-0">
                                    <span className="font-heading block text-xl font-extrabold">
                                        {direction(item.direction)}
                                    </span>{' '}
                                    <span className="text-muted-foreground block text-sm">
                                        {t(item.direction)}
                                    </span>{' '}
                                    <span className="block font-bold tabular-nums">
                                        {[
                                            dueCount
                                                ? t('count', {
                                                      count: dueCount,
                                                  })
                                                : t('nothing'),
                                            ...more,
                                        ].join(' · ')}
                                    </span>
                                </span>
                            </>
                        );
                        return (
                            <li key={item.direction}>
                                {dueCount ? (
                                    <Link
                                        href={reviewPath[item.direction]}
                                        className={cn(
                                            tile,
                                            'focus-visible:ring-ring/50 transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]',
                                        )}
                                    >
                                        {body}{' '}
                                        <span
                                            className={cn(
                                                buttonVariants(),
                                                'max-sm:col-span-2',
                                            )}
                                        >
                                            {t('start')}
                                        </span>
                                    </Link>
                                ) : (
                                    <div className={tile}>{body}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </ListState>
    );
}

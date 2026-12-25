'use client';

import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ListState } from '@/components/list-state';
import { Tile } from '@/components/tile';
import { Progress } from '@/components/ui/progress';
import type { BadgeProgress } from '../api/achievements';
import { useAchievements } from '../hooks/use-achievements';

/** XP and badges in four figures, and the badge that is closest. */
export function AchievementsTile() {
    const t = useTranslations('achievements');
    const home = useTranslations('home');
    return (
        <Tile
            look={{
                icon: Sparkles,
                color: 'bg-skill-speaking-soft text-skill-speaking',
            }}
            title={t('title')}
            link={{ href: '/achievements', text: home('all') }}
        >
            <ListState query={useAchievements()} rows={1}>
                {({ xpToday, xpThisWeek, xpTotal, badges }) => {
                    const share = ({ progress, target }: BadgeProgress) =>
                        progress / target;
                    const next = badges
                        .filter(({ earnedOn }) => !earnedOn)
                        .sort((a, b) => share(b) - share(a))
                        .at(0);
                    const xp = (amount: number) =>
                        t('xp.amount', { xp: amount });
                    return (
                        <div className="grid flex-1 content-between gap-5">
                            <dl className="grid grid-cols-2 gap-3">
                                <Figure name={t('xp.title')}>
                                    {xp(xpToday)}
                                </Figure>
                                <Figure name={home('weekXp')}>
                                    {xp(xpThisWeek)}
                                </Figure>
                                <Figure name={t('badges.kind.XP')}>
                                    {xp(xpTotal)}
                                </Figure>
                                <Figure name={t('badges.title')}>
                                    {t('badges.count', {
                                        earned: badges.filter(
                                            ({ earnedOn }) => earnedOn,
                                        ).length,
                                        all: badges.length,
                                    })}
                                </Figure>
                            </dl>
                            {next && (
                                <div className="grid gap-2">
                                    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                                        <span className="font-bold">
                                            {home('nextBadge', {
                                                name: t(
                                                    `badges.kind.${next.kind}`,
                                                ),
                                            })}
                                        </span>
                                        <span className="text-muted-foreground text-sm font-semibold tabular-nums">
                                            {t(`badges.next.${next.kind}`, {
                                                progress: next.progress,
                                                target: next.target,
                                            })}
                                        </span>
                                    </p>
                                    <Progress
                                        aria-hidden
                                        value={share(next) * 100}
                                        className="h-2.5"
                                    />
                                </div>
                            )}
                        </div>
                    );
                }}
            </ListState>
        </Tile>
    );
}

const Figure = ({ name, children }: { name: string; children: ReactNode }) => (
    <div className="bg-muted rounded-2xl px-4 py-3">
        <dt className="text-muted-foreground text-sm font-semibold">{name}</dt>
        <dd className="font-heading text-2xl leading-tight font-extrabold tabular-nums">
            {children}
        </dd>
    </div>
);

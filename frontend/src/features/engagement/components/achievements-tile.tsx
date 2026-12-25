'use client';

import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Tile } from '@/components/tile';
import type { Achievements } from '../api/achievements';
import { useAchievements } from '../hooks/use-achievements';
import { nextBadge } from '../utils/badges';
import { BadgePin } from './badge-pin';

/** The badge that is closest, the ones that came last, and the XP. */
export function AchievementsTile() {
    const t = useTranslations('achievements');
    const home = useTranslations('home');
    return (
        <Tile
            sticker="medal"
            title={t('title')}
            link={{ href: '/achievements', text: home('all') }}
        >
            <ListState query={useAchievements()} rows={1}>
                {(data) => <Shelf data={data} />}
            </ListState>
        </Tile>
    );
}

function Shelf({ data }: { data: Achievements }) {
    const t = useTranslations('achievements');
    const home = useTranslations('home');
    const { xpToday, xpThisWeek, badges } = data;
    const next = nextBadge(badges);
    const earned = badges
        .filter(({ earnedOn }) => earnedOn)
        .sort((a, b) => b.earnedOn!.localeCompare(a.earnedOn!));
    const xp = (amount: number) => t('xp.amount', { xp: amount });
    return (
        <div className="grid flex-1 content-between gap-5">
            {next && (
                <div className="flex items-center gap-4">
                    <BadgePin
                        badge={next}
                        badges={badges}
                        className="size-28"
                    />
                    <p className="min-w-0">
                        <span className="block text-lg leading-snug font-bold text-balance">
                            {home('nextBadge', {
                                name: t(`badges.kind.${next.kind}`),
                            })}
                        </span>
                        <span className="text-muted-foreground font-semibold tabular-nums">
                            {t(`badges.next.${next.kind}`, {
                                progress: next.progress,
                                target: next.target,
                            })}
                        </span>
                    </p>
                </div>
            )}
            {earned.length > 0 && (
                <div className="bg-brand-soft flex items-center gap-3 rounded-2xl px-4 py-3">
                    <span
                        aria-hidden
                        className="flex min-w-0 flex-1 -space-x-2"
                    >
                        {earned.slice(0, 3).map((badge) => (
                            <BadgePin
                                key={badge.code}
                                badge={badge}
                                badges={badges}
                                className="size-13 text-[0.7rem]"
                            />
                        ))}
                    </span>
                    <span className="text-brand-text shrink-0 font-bold">
                        <span className="sr-only">{t('badges.title')} </span>
                        <span className="tabular-nums">
                            {t('badges.count', {
                                earned: earned.length,
                                all: badges.length,
                            })}
                        </span>
                    </span>
                </div>
            )}
            <dl className="flex flex-wrap gap-x-8 gap-y-2">
                {(
                    [
                        [t('xp.title'), xpToday],
                        [home('weekXp'), xpThisWeek],
                    ] as const
                ).map(([name, amount]) => (
                    <div key={name}>
                        <dt className="text-muted-foreground text-sm font-semibold">
                            {name}
                        </dt>
                        <dd className="font-heading text-2xl leading-tight font-extrabold tabular-nums">
                            {xp(amount)}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

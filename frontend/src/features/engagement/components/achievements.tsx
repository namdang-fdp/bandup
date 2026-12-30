'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { ListState } from '@/components/list-state';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Sticker, type StickerName } from '@/components/sticker';
import { Workspace } from '@/components/workspace';
import type { Achievements as Data, BadgeProgress } from '../api/achievements';
import { useAchievements } from '../hooks/use-achievements';
import { kinds, nextBadge } from '../utils/badges';
import { BadgePin } from './badge-pin';

/** XP, the learner's own best and every badge there is. */
export function Achievements() {
    const t = useTranslations('achievements');
    return (
        <Workspace title={t('title')} description={t('description')}>
            <ListState query={useAchievements()}>
                {(data) => (
                    <>
                        <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
                            <Next data={data} />
                            <Xp data={data} />
                        </div>
                        <Records records={data.records} />
                        <Badges badges={data.badges} />
                    </>
                )}
            </ListState>
        </Workspace>
    );
}

/** Where the badges of a kind are earned. */
const places: Record<BadgeProgress['kind'], string> = {
    STREAK: '/practice',
    WORDS: '/review',
    TESTS: '/practice',
    SENTENCES: '/listening',
    XP: '/practice',
};

/** The badge to go for, filling up with its metal. */
function Next({ data: { badges, xpTotal } }: { data: Data }) {
    const t = useTranslations('achievements.badges');
    const home = useTranslations('home');
    const badge = nextBadge(badges);
    if (!badge)
        return (
            <Card className="enter bg-brand grid place-content-center justify-items-center gap-4 border-transparent p-6 text-center">
                <Bu className="size-32" />
                <p className="text-xl font-extrabold">{t('all')}</p>
            </Card>
        );
    const { kind, progress, target } = badge;
    return (
        <Card className="enter bg-brand flex-row flex-wrap items-center justify-center gap-x-8 gap-y-4 border-transparent p-6 md:p-8">
            <BadgePin
                badge={badge}
                badges={badges}
                className="size-40 text-xl md:size-48"
            />
            <div className="grid min-w-0 flex-1 basis-52 justify-items-start gap-3">
                <h2 className="text-2xl text-balance md:text-3xl">
                    {home('nextBadge', { name: t(`kind.${kind}`) })}
                </h2>
                <p className="text-lg font-bold tabular-nums">
                    {t(`next.${kind}`, { progress, target })}
                </p>
                {/* The words above say the same. */}
                <Progress
                    aria-hidden
                    className="bg-card h-3"
                    value={(progress / target) * 100}
                />
                {xpTotal > 0 && (
                    <Button size="lg" className="mt-1" asChild>
                        <Link href={places[kind]}>{t('go')}</Link>
                    </Button>
                )}
            </div>
        </Card>
    );
}

/** A day of the learner, which has no time zone any more. */
function useDay() {
    const locale = useLocale();
    return (date: string) =>
        new Date(date).toLocaleDateString(locale, {
            dateStyle: 'medium',
            timeZone: 'UTC',
        });
}

function Xp({ data }: { data: Data }) {
    const t = useTranslations('achievements.xp');
    const { xpToday, xpThisWeek, xpTotal, rules } = data;
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('title')}</h2>
                </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5">
                <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
                    <p className="font-heading text-4xl leading-tight font-extrabold tabular-nums">
                        {t('amount', { xp: xpToday })}
                    </p>
                    {xpTotal > 0 && (
                        <dl className="flex flex-wrap gap-x-8 gap-y-3">
                            <Fact name={t('week')}>
                                {t('amount', { xp: xpThisWeek })}
                            </Fact>
                            <Fact name={t('total')}>
                                {t('amount', { xp: xpTotal })}
                            </Fact>
                        </dl>
                    )}
                </div>
                <div className="grid gap-2">
                    {/* The words around it say the same. */}
                    <Progress
                        aria-hidden
                        className="h-3"
                        value={(xpToday / rules.dayMax) * 100}
                    />
                    <p className="text-muted-foreground text-sm font-semibold">
                        {xpToday >= rules.dayMax
                            ? t('full')
                            : t('most', { xp: rules.dayMax })}
                    </p>
                </div>
                {xpTotal === 0 && (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        <p className="min-w-0 flex-1 basis-60 font-semibold text-pretty">
                            {t('none')}
                        </p>
                        <Button asChild>
                            <Link href="/practice">{t('start')}</Link>
                        </Button>
                    </div>
                )}
                <Accordion type="single" collapsible className="border-t">
                    <AccordionItem value="rules">
                        <AccordionTrigger className="min-h-11 text-base font-bold">
                            {t('how')}
                        </AccordionTrigger>
                        <AccordionContent className="grid gap-3 text-base">
                            <ul className="grid gap-2">
                                {(
                                    [
                                        'word',
                                        'sentence',
                                        'question',
                                        'essay',
                                    ] as const
                                ).map((what) => (
                                    <li
                                        key={what}
                                        className="flex justify-between gap-4"
                                    >
                                        <span>{t(`rule.${what}`)} </span>
                                        <span className="shrink-0 font-bold tabular-nums">
                                            {t('amount', { xp: rules[what] })}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <p className="text-muted-foreground text-pretty">
                                {t('once', { xp: rules.minuteMax })}
                            </p>
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
            </CardContent>
        </Card>
    );
}

function Fact({
    name,
    note,
    sticker,
    children,
}: {
    name: string;
    note?: string;
    sticker?: StickerName;
    children: ReactNode;
}) {
    return (
        <div className="grid content-start">
            {sticker && (
                <dd className="mb-2">
                    <Sticker name={sticker} className="size-12" />
                </dd>
            )}
            <dt className="text-muted-foreground text-sm font-semibold">
                {name}
            </dt>
            <dd className="font-heading text-2xl leading-tight font-extrabold tabular-nums">
                {children}
            </dd>
            {note && (
                <dd className="text-muted-foreground text-sm font-semibold">
                    {note}
                </dd>
            )}
        </div>
    );
}

function Records({ records }: { records: Data['records'] }) {
    const t = useTranslations('achievements.records');
    const xp = useTranslations('achievements.xp');
    const day = useDay();
    const { dayXp, weekXp, dayMinutes, streak } = records;
    // Before the first day of studying there is nothing to beat.
    if (!dayXp && !weekXp && !dayMinutes && !streak) return null;
    return (
        <Card className="enter [--i:1]">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('title')}</h2>
                </CardTitle>
            </CardHeader>
            <CardContent>
                <dl className="grid grid-cols-2 gap-x-8 gap-y-5 lg:grid-cols-4">
                    {dayXp && (
                        <Fact
                            sticker="bolt"
                            name={t('dayXp')}
                            note={day(dayXp.date)}
                        >
                            {xp('amount', { xp: dayXp.value })}
                        </Fact>
                    )}
                    {weekXp && (
                        <Fact
                            sticker="trophy"
                            name={t('weekXp')}
                            note={t('weekOf', { date: day(weekXp.date) })}
                        >
                            {xp('amount', { xp: weekXp.value })}
                        </Fact>
                    )}
                    {dayMinutes && (
                        <Fact
                            sticker="clock"
                            name={t('dayMinutes')}
                            note={day(dayMinutes.date)}
                        >
                            {t('minutes', { minutes: dayMinutes.value })}
                        </Fact>
                    )}
                    {streak && (
                        <Fact sticker="flame" name={t('streak')}>
                            {t('days', { days: streak })}
                        </Fact>
                    )}
                </dl>
            </CardContent>
        </Card>
    );
}

function Badges({ badges }: { badges: BadgeProgress[] }) {
    const t = useTranslations('achievements.badges');
    return (
        <Card className="enter [--i:2]">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('title')}</h2>
                </CardTitle>
                <CardAction className="text-muted-foreground font-semibold tabular-nums">
                    {t('count', {
                        earned: badges.filter(({ earnedOn }) => earnedOn)
                            .length,
                        all: badges.length,
                    })}
                </CardAction>
            </CardHeader>
            <CardContent>
                <ul className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
                    {kinds.map((kind) => (
                        <Shelf
                            key={kind}
                            kind={kind}
                            badges={badges.filter((one) => one.kind === kind)}
                        />
                    ))}
                    {/* The odd place at the end. */}
                    <li
                        aria-hidden
                        className="grid place-items-center max-lg:hidden"
                    >
                        <Bu className="size-36" />
                    </li>
                </ul>
            </CardContent>
        </Card>
    );
}

/** The badges of one kind, standing on a board. */
function Shelf({
    kind,
    badges,
}: {
    kind: BadgeProgress['kind'];
    badges: BadgeProgress[];
}) {
    const t = useTranslations('achievements.badges');
    const day = useDay();
    const next = badges.find(({ earnedOn }) => !earnedOn);
    return (
        <li className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="text-lg font-extrabold">{t(`kind.${kind}`)}</h3>
                <p className="text-muted-foreground text-sm font-semibold tabular-nums">
                    {next
                        ? t(`next.${kind}`, {
                              progress: next.progress,
                              target: next.target,
                          })
                        : t('all')}
                </p>
            </div>
            <ol className="border-brand mt-auto grid grid-cols-4 gap-2 border-b-8 pb-1.5 sm:gap-4">
                {badges.map((badge) => (
                    <li
                        key={badge.code}
                        className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-1 text-center transition-transform duration-300 hover:-translate-y-1 hover:-rotate-3 motion-reduce:transform-none"
                    >
                        <BadgePin
                            badge={badge}
                            badges={badges}
                            className="aspect-square size-auto w-full max-w-24 text-sm sm:text-base"
                        />
                        <span className="sr-only">
                            {`${t('target', { target: badge.target })}: ${badge.earnedOn ? t('earned', { date: day(badge.earnedOn) }) : t('open')}`}
                        </span>
                        {badge.speaking && (
                            <span className="bg-accent text-brand-text rounded-full px-2 py-0.5 text-xs font-bold">
                                {t('speaking')}
                            </span>
                        )}
                        {badge.earnedOn && (
                            <span
                                aria-hidden
                                className="text-muted-foreground text-xs font-semibold"
                            >
                                {day(badge.earnedOn)}
                            </span>
                        )}
                    </li>
                ))}
            </ol>
        </li>
    );
}

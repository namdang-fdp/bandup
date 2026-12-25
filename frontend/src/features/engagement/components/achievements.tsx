'use client';

import {
    AudioLines,
    BookText,
    Check,
    ClipboardCheck,
    Flame,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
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
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { Achievements as Data, BadgeProgress } from '../api/achievements';
import { useAchievements } from '../hooks/use-achievements';

type Kind = BadgeProgress['kind'];
const kinds: Record<Kind, LucideIcon> = {
    STREAK: Flame,
    WORDS: BookText,
    TESTS: ClipboardCheck,
    SENTENCES: AudioLines,
    XP: Zap,
};

/** XP, the learner's own best and every badge there is. */
export function Achievements() {
    const t = useTranslations('achievements');
    return (
        <Workspace title={t('title')} description={t('description')}>
            <ListState query={useAchievements()}>
                {(data) => (
                    <>
                        <Xp data={data} />
                        <Records records={data.records} />
                        <Badges badges={data.badges} />
                    </>
                )}
            </ListState>
        </Workspace>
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
    children,
}: {
    name: string;
    note?: string;
    children: ReactNode;
}) {
    return (
        <div>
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
                <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
                    {dayXp && (
                        <Fact name={t('dayXp')} note={day(dayXp.date)}>
                            {xp('amount', { xp: dayXp.value })}
                        </Fact>
                    )}
                    {weekXp && (
                        <Fact
                            name={t('weekXp')}
                            note={t('weekOf', { date: day(weekXp.date) })}
                        >
                            {xp('amount', { xp: weekXp.value })}
                        </Fact>
                    )}
                    {dayMinutes && (
                        <Fact
                            name={t('dayMinutes')}
                            note={day(dayMinutes.date)}
                        >
                            {t('minutes', { minutes: dayMinutes.value })}
                        </Fact>
                    )}
                    {streak && (
                        <Fact name={t('streak')}>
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
                <ul className="grid divide-y">
                    {(Object.keys(kinds) as Kind[]).map((kind) => (
                        <KindRow
                            key={kind}
                            kind={kind}
                            badges={badges.filter((one) => one.kind === kind)}
                        />
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}

function KindRow({ kind, badges }: { kind: Kind; badges: BadgeProgress[] }) {
    const t = useTranslations('achievements.badges');
    const day = useDay();
    const Icon = kinds[kind];
    const next = badges.find(({ earnedOn }) => !earnedOn);
    return (
        <li className="grid gap-x-8 gap-y-4 py-5 first:pt-0 last:pb-0 md:grid-cols-2 md:items-center">
            <div className="flex min-w-0 items-center gap-4">
                <span className="bg-brand-soft text-brand-text grid size-12 shrink-0 place-items-center rounded-full">
                    <Icon aria-hidden className="size-6" />
                </span>
                <div className="grid min-w-0 flex-1 gap-1.5">
                    <h3 className="text-lg font-extrabold">
                        {t(`kind.${kind}`)}
                    </h3>
                    {next && (
                        <Progress
                            aria-hidden
                            value={(next.progress / next.target) * 100}
                        />
                    )}
                    <p className="text-muted-foreground text-sm font-semibold">
                        {next
                            ? t(`next.${kind}`, {
                                  progress: next.progress,
                                  target: next.target,
                              })
                            : t('all')}
                    </p>
                </div>
            </div>
            <ol className="flex flex-wrap gap-2 md:justify-end">
                {badges.map(({ code, target, earnedOn }) => (
                    <li
                        key={code}
                        className={cn(
                            'flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3.5 font-bold tabular-nums',
                            earnedOn
                                ? 'bg-primary text-primary-foreground border-transparent'
                                : 'text-muted-foreground border-input border-dashed',
                        )}
                    >
                        {earnedOn && <Check aria-hidden className="size-4" />}
                        {t('target', { target })}
                        <span className="sr-only">
                            {`: ${earnedOn ? t('earned', { date: day(earnedOn) }) : t('open')}`}
                        </span>
                    </li>
                ))}
            </ol>
        </li>
    );
}

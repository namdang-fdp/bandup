'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { ListState } from '@/components/list-state';
import { DivisionMedal, type Division } from '@/components/medal';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { League as Data, LeagueRow } from '../api/league';
import { useLeague, useMembership } from '../hooks/use-league';
import { Gap } from './league-gap';

const divisions: Division[] = ['BRONZE', 'SILVER', 'GOLD'];

/** This week's XP of the learner's group and of their friends. */
export function League() {
    const t = useTranslations('league');
    const query = useLeague();
    return (
        <Workspace title={t('title')} intro="LEAGUE">
            <ListState query={query}>
                {(data) =>
                    data.state === 'HIDDEN' ? (
                        <Notice
                            title={t('hidden.title')}
                            text={t('hidden.text')}
                        >
                            <Button asChild>
                                <Link href="/account/settings">
                                    {t('hidden.open')}
                                </Link>
                            </Button>
                        </Notice>
                    ) : (
                        <Boards
                            data={data}
                            read={(id) =>
                                query
                                    .refetch()
                                    .then(
                                        ({ data }) =>
                                            [
                                                ...(data?.board ?? []),
                                                ...(data?.friends ?? []),
                                            ].find((row) => row.id === id)
                                                ?.avatarUrl ?? null,
                                    )
                            }
                        />
                    )
                }
            </ListState>
        </Workspace>
    );
}

type Read = (id: string) => Promise<string | null>;

function Boards({ data, read }: { data: Data; read: Read }) {
    const t = useTranslations('league');
    const locale = useLocale();
    const [chosen, choose] = useState<string>();
    const panel = useRef<HTMLDivElement>(null);
    const membership = useMembership();
    const { state, division, lastWeek } = data;
    // The week ends at midnight; its last day is the one before.
    const sunday = new Date(Date.parse(data.endsAt) - 1).toLocaleDateString(
        locale,
        { day: 'numeric', month: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' },
    );
    const change = (join: boolean) => {
        if (membership.isPending) return;
        choose('league');
        membership.mutate(join, {
            // The button that was pressed is gone.
            onSuccess: () => panel.current?.focus({ preventScroll: true }),
        });
    };
    const phase = membership.isPending ? 'busy' : 'idle';
    return (
        <Tabs
            value={chosen ?? (state === 'WAITING' ? 'friends' : 'league')}
            onValueChange={choose}
            className="gap-6"
        >
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <TabsList aria-label={t('tab.label')}>
                    <TabsTrigger value="league">{t('tab.league')}</TabsTrigger>
                    <TabsTrigger value="friends">
                        {t('tab.friends')}
                    </TabsTrigger>
                </TabsList>
                <p className="text-muted-foreground font-semibold">
                    {data.settling
                        ? t('settling')
                        : t('until', { date: sunday })}
                </p>
            </div>
            <TabsContent
                ref={panel}
                value="league"
                className="grid grid-cols-[minmax(0,1fr)] gap-6"
            >
                {lastWeek && division && (
                    <p className="bg-brand-soft text-brand-text enter rounded-2xl px-5 py-4 text-lg font-bold text-pretty">
                        {t(`last.${lastWeek.outcome}`, {
                            rank: lastWeek.rank,
                            xp: lastWeek.xp,
                            division: t(`division.${division}`),
                        })}
                    </p>
                )}
                {state === 'OUT' && (
                    <Notice title={t('out.title')} text={t('out.text')}>
                        <p className="font-semibold text-pretty">
                            {t('out.stay')}
                        </p>
                        <MorphButton
                            size="lg"
                            phase={phase}
                            busyLabel={t('out.join')}
                            onClick={() => change(true)}
                        >
                            {t('out.join')}
                        </MorphButton>
                    </Notice>
                )}
                {state === 'WAITING' && (
                    <Notice
                        title={t('waiting.title')}
                        text={t('waiting.text', { count: data.missing ?? 0 })}
                    />
                )}
                {state === 'PLACING' && (
                    <Notice
                        title={t('placing.title')}
                        text={t('placing.text')}
                    />
                )}
                {state === 'OPEN' && division && (
                    <>
                        <Standing division={division} board={data.board} />
                        <Card className="enter [--i:1]">
                            <CardContent>
                                <Rows rows={data.board} read={read} />
                            </CardContent>
                        </Card>
                    </>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <HowXpWorks />
                    {state !== 'OUT' && (
                        <MorphButton
                            variant="ghost"
                            phase={phase}
                            busyLabel={t('leave')}
                            onClick={() => change(false)}
                        >
                            {t('leave')}
                        </MorphButton>
                    )}
                </div>
            </TabsContent>
            <TabsContent
                value="friends"
                className="grid grid-cols-[minmax(0,1fr)] gap-6"
            >
                {data.friends.length > 1 ? (
                    <Card className="enter">
                        <CardHeader>
                            <CardTitle>
                                <h2 className="text-2xl">
                                    {t('friends.title')}
                                </h2>
                            </CardTitle>
                            <CardDescription>
                                {t('friends.text')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Rows rows={data.friends} read={read} />
                        </CardContent>
                    </Card>
                ) : (
                    <Notice title={t('friends.title')} text={t('friends.none')}>
                        <Button asChild>
                            <Link href="/friends">{t('friends.find')}</Link>
                        </Button>
                    </Notice>
                )}
                <div>
                    <HowXpWorks />
                </div>
            </TabsContent>
        </Tabs>
    );
}

function HowXpWorks() {
    return (
        <Button variant="link" className="px-0" asChild>
            <Link href="/achievements">{useTranslations('league')('how')}</Link>
        </Button>
    );
}

function Notice({
    title,
    text,
    children,
}: {
    title: string;
    text: string;
    children?: ReactNode;
}) {
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{title}</h2>
                </CardTitle>
                <CardDescription className="text-base text-pretty">
                    {text}
                </CardDescription>
            </CardHeader>
            {children && (
                <CardContent className="grid justify-items-start gap-5">
                    {children}
                </CardContent>
            )}
        </Card>
    );
}

/** Where the learner stands this week, and the ladder of divisions. */
function Standing({
    division,
    board,
}: {
    division: Division;
    board: LeagueRow[];
}) {
    const t = useTranslations('league');
    const me = board.find((row) => row.me);
    return (
        <Card className="enter bg-brand flex-row flex-wrap items-center gap-x-5 gap-y-6 border-transparent p-6 md:gap-x-8 md:p-8">
            <DivisionMedal division={division} className="size-24 md:size-36" />
            <div className="min-w-0 flex-1 basis-40">
                <h2 className="text-3xl md:text-4xl">
                    {t('yours', { division: t(`division.${division}`) })}
                </h2>
                {me && (
                    <p className="text-lg font-bold tabular-nums">
                        {t('place', { rank: me.rank, people: board.length })}
                    </p>
                )}
                <Gap board={board} />
            </div>
            <ol
                aria-label={t('ladder')}
                className="bg-card/70 flex items-end gap-1 rounded-3xl px-4 py-3"
            >
                {divisions.map((one) => (
                    <li
                        key={one}
                        aria-current={one === division || undefined}
                        className="group text-muted-foreground aria-[current]:text-foreground grid w-18 justify-items-center gap-1 text-sm font-bold"
                    >
                        <DivisionMedal
                            division={one}
                            className="size-10 opacity-50 group-aria-[current]:size-14 group-aria-[current]:opacity-100"
                        />
                        {t(`division.${one}`)}
                    </li>
                ))}
            </ol>
        </Card>
    );
}

/** The first three on their steps, and the others under them. */
function Rows({ rows, read }: { rows: LeagueRow[]; read: Read }) {
    const t = useTranslations('league');
    // With fewer people, or before anyone has XP, nobody stands above the others.
    const podium = rows.length > 3 && rows[0].xp > 0;
    const others = podium ? rows.slice(3) : rows;
    // Someone in gold among those who move up stays, so look for the ends and not for each change.
    const lastUp = rows.findLastIndex(({ outcome }) => outcome === 'UP');
    const firstDown = rows.findIndex(({ outcome }) => outcome === 'DOWN');
    return (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
            {podium && <Podium rows={rows.slice(0, 3)} read={read} />}
            <ol
                className="grid grid-cols-[minmax(0,1fr)] gap-1"
                start={podium ? 4 : undefined}
            >
                {others.map((row, i) => {
                    const { id, me, rank, xp } = row;
                    const at = podium ? i + 3 : i;
                    return (
                        <Fragment key={id}>
                            {lastUp >= 0 && at === lastUp + 1 && (
                                <Line outcome="UP" />
                            )}
                            {at === firstDown && <Line outcome="DOWN" />}
                            <li>
                                <Link
                                    href={`/u/${row.handle}`}
                                    className={cn(
                                        'group focus-visible:ring-ring/50 -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors outline-none focus-visible:ring-[3px]',
                                        me
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-accent',
                                    )}
                                >
                                    <span className="font-heading w-7 shrink-0 text-center text-lg font-extrabold tabular-nums">
                                        {rank}
                                    </span>
                                    <LearnerAvatar
                                        id={id}
                                        url={row.avatarUrl}
                                        read={() => read(id)}
                                        size={44}
                                        className="shrink-0"
                                    />
                                    <span className="min-w-0 flex-1 truncate text-lg leading-tight font-bold group-hover:underline">
                                        {me ? t('row.me') : row.displayName}
                                    </span>
                                    <Rank row={row} />
                                    <span className="min-w-16 shrink-0 text-right font-bold tabular-nums">
                                        {t('row.xp', { xp })}
                                    </span>
                                </Link>
                            </li>
                        </Fragment>
                    );
                })}
            </ol>
        </div>
    );
}

/** The division of someone, and whether they are about to leave it. */
function Rank({
    row: { division, outcome },
    named = false,
}: {
    row: LeagueRow;
    /** Says where they go in words, where there is room. */
    named?: boolean;
}) {
    const t = useTranslations('league');
    if (!division) return null;
    const Arrow = outcome === 'UP' ? ArrowUp : ArrowDown;
    return (
        <span className="flex shrink-0 items-center gap-1">
            <DivisionMedal division={division} className="size-8" />
            <span className="sr-only">{t(`division.${division}`)}</span>
            {outcome && outcome !== 'STAY' && (
                <span
                    title={t(`row.${outcome}`)}
                    className="flex items-center gap-1 text-sm font-bold"
                >
                    <Arrow aria-hidden className="size-4" strokeWidth={3} />
                    <span className={named ? 'max-sm:sr-only' : 'sr-only'}>
                        {t(`row.${outcome}`)}
                    </span>
                </span>
            )}
        </span>
    );
}

/** Between those who move and those who stay. */
function Line({ outcome }: { outcome: 'UP' | 'DOWN' }) {
    const t = useTranslations('league.line');
    const Arrow = outcome === 'UP' ? ArrowUp : ArrowDown;
    return (
        <li
            className={cn(
                'flex items-center gap-3 py-2 text-sm font-bold before:flex-1 before:border-t-2 before:border-dashed before:border-current/40 after:flex-1 after:border-t-2 after:border-dashed after:border-current/40',
                outcome === 'UP' ? 'text-success' : 'text-warning',
            )}
        >
            <span className="flex items-center gap-1.5">
                <Arrow aria-hidden className="size-4" strokeWidth={3} />
                {t(outcome)}
            </span>
        </li>
    );
}

const steps: Record<number, string> = {
    1: 'h-28 bg-[#ffd24a]',
    2: 'h-20 bg-[#cfd6e4]',
    3: 'h-14 bg-[#e2a06b]',
};
/** Second, first, third. Read aloud they keep their order. */
const sides = ['order-2', 'order-1', 'order-3'];

function Podium({ rows, read }: { rows: LeagueRow[]; read: Read }) {
    const t = useTranslations('league');
    return (
        <ol className="mx-auto grid w-full max-w-xl grid-cols-3 items-end gap-2 sm:gap-3">
            {rows.map((row, i) => (
                <li key={row.id} className={cn('min-w-0', sides[i])}>
                    <Link
                        href={`/u/${row.handle}`}
                        className="group focus-visible:ring-ring/50 grid justify-items-center gap-2 rounded-2xl outline-none focus-visible:ring-[3px]"
                    >
                        <LearnerAvatar
                            id={row.id}
                            url={row.avatarUrl}
                            read={() => read(row.id)}
                            size={i ? 64 : 84}
                            className="transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transform-none"
                        />
                        <span className="w-full truncate text-center text-base font-bold group-hover:underline sm:text-lg">
                            {row.me ? t('row.me') : row.displayName}
                        </span>
                        <Rank row={row} named />
                        <span className="text-sm font-bold tabular-nums">
                            {t('row.xp', { xp: row.xp })}
                        </span>
                        <span className="block w-full overflow-hidden">
                            <span
                                className={cn(
                                    // Equal XP is an equal rank, and stands equally high.
                                    'font-heading motion-safe:animate-rise grid place-items-center rounded-t-2xl border-[3px] border-b-0 border-[#351d2d] text-3xl font-extrabold text-[#351d2d] tabular-nums',
                                    steps[row.rank],
                                )}
                            >
                                {row.rank}
                            </span>
                        </span>
                    </Link>
                </li>
            ))}
        </ol>
    );
}

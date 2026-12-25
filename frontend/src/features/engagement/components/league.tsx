'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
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

/** This week's XP of the learner's group and of their friends. */
export function League() {
    const t = useTranslations('league');
    const query = useLeague();
    return (
        <Workspace title={t('title')}>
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
            <TabsContent ref={panel} value="league" className="grid gap-6">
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
                    <Card className="enter">
                        <CardHeader>
                            <CardTitle>
                                <h2 className="text-2xl">
                                    {t('yours', {
                                        division: t(`division.${division}`),
                                    })}
                                </h2>
                            </CardTitle>
                            <CardAction className="text-muted-foreground font-semibold">
                                {t('people', { count: data.board.length })}
                            </CardAction>
                        </CardHeader>
                        <CardContent>
                            <Rows rows={data.board} read={read} />
                        </CardContent>
                    </Card>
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
            <TabsContent value="friends" className="grid gap-6">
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

function Rows({ rows, read }: { rows: LeagueRow[]; read: Read }) {
    const t = useTranslations('league');
    return (
        <ol className="grid gap-1">
            {rows.map((row) => {
                const { id, me, rank, xp, division, outcome } = row;
                const Arrow = outcome === 'UP' ? ArrowUp : ArrowDown;
                return (
                    <li key={id}>
                        <Link
                            href={`/u/${row.handle}`}
                            className={cn(
                                'group focus-visible:ring-ring/50 -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 outline-none focus-visible:ring-[3px]',
                                me && 'bg-brand-soft',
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
                            <span className="grid min-w-0 flex-1 gap-1">
                                <span className="truncate text-lg leading-tight font-bold group-hover:underline">
                                    {me ? t('row.me') : row.displayName}
                                </span>
                                {division && (
                                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <Badge variant="outline">
                                            {t(`division.${division}`)}
                                        </Badge>
                                        {outcome && outcome !== 'STAY' && (
                                            <span
                                                className={cn(
                                                    'flex items-center gap-1 text-sm font-semibold',
                                                    outcome === 'UP'
                                                        ? 'text-brand-text'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                <Arrow
                                                    aria-hidden
                                                    className="size-4"
                                                />
                                                {t(`row.${outcome}`)}
                                            </span>
                                        )}
                                    </span>
                                )}
                            </span>
                            <span className="shrink-0 font-bold tabular-nums">
                                {t('row.xp', { xp })}
                            </span>
                        </Link>
                    </li>
                );
            })}
        </ol>
    );
}

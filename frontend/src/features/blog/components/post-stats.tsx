'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { OpenPage } from '@/components/open-page';
import { Card } from '@/components/ui/card';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { Workspace } from '@/components/workspace';
import type { Stats } from '../api/posts';
import { usePost, useStats } from '../hooks/use-posts';

/** How an article does. Nothing here says who read it. */
export function PostStats({ id }: { id: string }) {
    const t = useTranslations('blog');
    const post = usePost('my', id);
    const stats = useStats(id);
    const back = { href: '/my/posts', text: t('mine.title') };
    return (
        <OpenPage query={stats} back={back}>
            {(data) => {
                const numbers = [
                    [t('stats.views'), data.viewCount],
                    [t('reaction.like'), data.reactions.like],
                    [t('reaction.love'), data.reactions.love],
                    [t('reaction.insightful'), data.reactions.insightful],
                    [t('stats.saved'), data.savedCount],
                    [t('stats.comments'), data.commentCount],
                ] as const;
                return (
                    <Workspace
                        title={t('stats.title')}
                        description={post.data?.title}
                        back={back}
                    >
                        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                            {numbers.map(([name, count]) => (
                                <Card key={name} className="gap-1 px-5 py-4">
                                    <dt className="text-muted-foreground text-sm font-semibold">
                                        {name}
                                    </dt>
                                    <dd className="font-heading order-first text-3xl font-extrabold tabular-nums">
                                        {count}
                                    </dd>
                                </Card>
                            ))}
                        </dl>
                        <Days days={data.days} />
                        <p className="text-muted-foreground text-sm">
                            {t('stats.how')}
                        </p>
                    </Workspace>
                );
            }}
        </OpenPage>
    );
}

/** Readers of each day. The bars carry no numbers; pointing at one, or the table, tells them. */
function Days({ days }: { days: Stats['days'] }) {
    const t = useTranslations('blog.stats');
    const format = useFormatter();
    const most = Math.max(...days.map(({ views }) => views));
    // The day is a calendar day, not a moment: any other zone could move it.
    const name = (day: string) =>
        format
            .dateTime(new Date(`${day}T00:00:00Z`), {
                day: '2-digit',
                month: '2-digit',
                timeZone: 'UTC',
            })
            // Vietnamese data of browsers writes 23-12, people write 23/12.
            .replaceAll('-', '/');
    return (
        <Card className="gap-4 px-5 md:px-6">
            <h2 className="text-xl">{t('days')}</h2>
            {most === 0 ? (
                <p className="text-muted-foreground">{t('noViews')}</p>
            ) : (
                <>
                    <div aria-hidden className="grid gap-2">
                        <div className="relative border-t border-b">
                            <span className="text-muted-foreground bg-card absolute -top-2.5 left-0 pr-2 text-xs tabular-nums">
                                {most}
                            </span>
                            <TooltipProvider delayDuration={0}>
                                <div className="flex h-44 items-end gap-0.5 pl-6">
                                    {days.map(({ day, views }) => (
                                        <Tooltip key={day}>
                                            <TooltipTrigger asChild>
                                                {/* The whole column answers, not only the bar. */}
                                                <div className="group flex h-full flex-1 items-end justify-center">
                                                    <div
                                                        className="bg-chart-1 w-full max-w-5 rounded-t-[4px] group-hover:opacity-75"
                                                        style={{
                                                            height: `${(views / most) * 100}%`,
                                                        }}
                                                    />
                                                </div>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                {name(day)} ·{' '}
                                                {t('readers', { count: views })}
                                            </TooltipContent>
                                        </Tooltip>
                                    ))}
                                </div>
                            </TooltipProvider>
                        </div>
                        <div className="text-muted-foreground flex justify-between pl-6 text-xs tabular-nums">
                            <span>{name(days[0].day)}</span>
                            <span>{name(days[14].day)}</span>
                            <span>{name(days[days.length - 1].day)}</span>
                        </div>
                    </div>
                    <details>
                        <summary className="text-brand-text w-fit cursor-pointer text-sm font-extrabold">
                            {t('table')}
                        </summary>
                        <table className="mt-3 text-sm tabular-nums">
                            <thead>
                                <tr className="text-left">
                                    <th className="pr-8 pb-1">{t('day')}</th>
                                    <th className="pb-1">{t('views')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[...days].reverse().map(({ day, views }) => (
                                    <tr key={day}>
                                        <td className="pr-8">{name(day)}</td>
                                        <td>{views}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                </>
            )}
        </Card>
    );
}

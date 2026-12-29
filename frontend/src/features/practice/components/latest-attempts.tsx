'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { IconTile, kindLooks, skillLooks } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Tile, TileEmpty } from '@/components/tile';
import { useAttemptText } from '../hooks/use-attempt-text';
import { useAttempts } from '../hooks/use-attempts';
import { resultHref } from '../utils/attempt-links';
import { scopeOf } from '../utils/scope';
import { AttemptScores } from './attempt-scores';

/** The last attempts that were handed in, and what they got. */
export function LatestAttempts() {
    const t = useTranslations('practice.history');
    const home = useTranslations('home');
    const removed = useTranslations('practice.removed');
    const text = useAttemptText();
    const list = useAttempts({
        status: ['GRADED', 'GRADING', 'SUBMITTED'],
        size: 3,
    });
    return (
        <Tile
            sticker="clock"
            title={t('recent')}
            link={{ href: '/attempts', text: t('all') }}
        >
            <ListState query={list} rows={1}>
                {({ data }) =>
                    data.length ? (
                        <ul className="grid grid-cols-[minmax(0,1fr)] divide-y">
                            {data.map((attempt) => {
                                const scope = scopeOf(
                                    attempt.examCode,
                                    attempt.partCodes,
                                );
                                return (
                                    <li
                                        key={attempt.id}
                                        className="py-3 first:pt-0 last:pb-0"
                                    >
                                        <Link
                                            href={resultHref(attempt)}
                                            className="group focus-visible:ring-ring/50 flex items-center gap-3 rounded-xl outline-none focus-visible:ring-[3px]"
                                        >
                                            <IconTile
                                                {...(scope.length === 1
                                                    ? skillLooks[scope[0].skill]
                                                    : kindLooks.FULL)}
                                            />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-bold group-hover:underline">
                                                    {attempt.testTitle ??
                                                        removed('title')}
                                                </span>
                                                <span className="text-muted-foreground block truncate text-sm font-semibold">
                                                    {`${text.date(attempt.startedAt)} · ${text.parts(attempt)}`}
                                                </span>
                                            </span>
                                            <span className="max-w-28 shrink-0 text-right text-sm font-extrabold tabular-nums">
                                                <AttemptScores
                                                    attempt={attempt}
                                                />
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <TileEmpty
                            text={t('emptyTitle')}
                            href="/practice"
                            action={home('choose')}
                        />
                    )
                }
            </ListState>
        </Tile>
    );
}

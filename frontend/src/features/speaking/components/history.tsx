'use client';

import { ChevronRight, Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { IconTile, useExamText } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { SessionSummary } from '../api/speaking';
import { isOpen, useSessions } from '../hooks/use-sessions';
import { topicOf } from '../utils/topic';

const STEP = 10;

/** The sessions of the learner, newest first. Nothing before the first one. */
export function History() {
    const t = useTranslations('speaking.history');
    const [size, setSize] = useState(STEP);
    const sessions = useSessions(0, size);
    if (sessions.data && !sessions.data.data.length) return null;
    return (
        <section className="grid gap-3">
            <h2 className="text-2xl">{t('title')}</h2>
            <ListState query={sessions} rows={1}>
                {({ data, meta }) => (
                    <>
                        <Card className="block px-2 py-2 md:px-3">
                            <ul className="divide-y">
                                {data.map((session) => (
                                    <Row key={session.id} session={session} />
                                ))}
                            </ul>
                        </Card>
                        {meta.total > data.length && size < 100 && (
                            <Button
                                variant="outline"
                                className="justify-self-center"
                                onClick={() => setSize(size + STEP)}
                            >
                                {t('more')}
                            </Button>
                        )}
                    </>
                )}
            </ListState>
        </section>
    );
}

function Row({ session }: { session: SessionSummary }) {
    const t = useTranslations('speaking.history');
    const text = useExamText();
    const {
        id,
        testTitle,
        examCode,
        mode,
        createdAt,
        grading,
        score,
        maxScore,
    } = session;
    const live = isOpen(session);
    return (
        <li className="py-1">
            <Link
                href={live ? `/speaking/${id}/room` : `/speaking/${id}`}
                className="hover:bg-accent focus-visible:ring-ring/50 flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors outline-none focus-visible:ring-[3px]"
            >
                <IconTile
                    icon={Mic}
                    color="bg-skill-speaking-soft text-skill-speaking"
                />
                <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-snug font-extrabold break-words">
                        {testTitle === null
                            ? t('testRemoved')
                            : topicOf(testTitle)}
                    </span>
                    <span className="text-muted-foreground block text-sm font-semibold">
                        {examCode} · {t(`mode.${mode}`)} ·{' '}
                        {text.date(createdAt)}
                    </span>
                </span>
                <span className="shrink-0 text-right font-extrabold tabular-nums">
                    {score !== null ? (
                        <>
                            {score.toFixed(1)}
                            <span className="text-muted-foreground text-sm">
                                /{maxScore}
                            </span>
                        </>
                    ) : (
                        <span className="text-muted-foreground text-sm">
                            {live
                                ? t('live')
                                : grading === 'QUEUED'
                                  ? t('grading')
                                  : grading === 'FAILED'
                                    ? t('failed')
                                    : t('silent')}
                        </span>
                    )}
                </span>
                <ChevronRight
                    aria-hidden
                    className="text-muted-foreground size-5 shrink-0"
                />
            </Link>
        </li>
    );
}

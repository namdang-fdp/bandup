'use client';

import { Headphones } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { chip, useExamText } from '@/components/exam/exam-labels';
import { exams, known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { Clip } from '../api/library';
import { useLibrary } from '../hooks/use-library';

/** Fills rows of two and of three. */
const pageSize = 24;
const topics = ['IDIOM', 'DAILY_LIFE', 'FILM', 'SCIENCE', 'GRAMMAR'] as const;
const levels = ['A2', 'B1', 'B2', 'C1'] as const;

/** Short lessons and the listening parts of tests, to practise sentence by sentence. */
export function Library() {
    const t = useTranslations('practice.library');
    const list = useTranslations('content.list');
    const filters = useListFilters();
    const { params, page, filter } = filters;
    const topic = known(params.get('topic'), [...topics]);
    // Tests have no topic and no level, so one choice drops the other.
    const source = topic ? undefined : known(params.get('source'), exams);
    const level = source ? undefined : known(params.get('level'), [...levels]);
    const clips = useLibrary({ source, topic, level, page, size: pageSize });
    const choose = (value: string) => {
        const exam = known(value, exams);
        filter({
            topic: known(value, [...topics]),
            source: exam,
            ...(exam && { level: undefined }),
        });
    };
    return (
        <Workspace title={t('title')} description={t('text')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <ToggleGroup
                    type="single"
                    value={topic ?? source ?? 'ALL'}
                    // Pressing the one that is on would turn it off.
                    onValueChange={(next) => next && choose(next)}
                    aria-label={t('kind')}
                    className="flex-wrap gap-2"
                >
                    <ToggleGroupItem value="ALL" className={chip}>
                        {t('all')}
                    </ToggleGroupItem>
                    {topics.map((code) => (
                        <ToggleGroupItem
                            key={code}
                            value={code}
                            className={chip}
                        >
                            {t(`topic.${code}`)}
                        </ToggleGroupItem>
                    ))}
                    {exams.map((exam) => (
                        <ToggleGroupItem
                            key={exam}
                            value={exam}
                            className={chip}
                        >
                            {t('exam', { exam })}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <Segments
                    label={t('level')}
                    value={level ?? 'ALL'}
                    onChange={(next) =>
                        filter({
                            level: next === 'ALL' ? undefined : next,
                            source: undefined,
                        })
                    }
                    items={[
                        { value: 'ALL', text: t('allLevels') },
                        ...levels.map((code) => ({ value: code, text: code })),
                    ]}
                />
            </div>
            <ListState query={clips}>
                {({ data }) =>
                    data.length ? (
                        <ul
                            aria-busy={clips.isPlaceholderData}
                            className="grid gap-5 transition-opacity aria-busy:opacity-60 sm:grid-cols-2 xl:grid-cols-3"
                        >
                            {data.map((clip) => (
                                <li key={clip.id} className="min-w-0">
                                    <ClipCard clip={clip} />
                                </li>
                            ))}
                        </ul>
                    ) : topic || source || level || page ? (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">{t('noMatch')}</p>
                            <Button
                                variant="outline"
                                onClick={() => filters.clear()}
                            >
                                {list('clear')}
                            </Button>
                        </Card>
                    ) : (
                        <Card className="enter items-center gap-4 px-6 py-14 text-center">
                            <Image
                                src="/bu-writing.svg"
                                width={150}
                                height={150}
                                alt=""
                            />
                            <h2 className="text-2xl">{t('emptyTitle')}</h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('emptyText')}
                            </p>
                        </Card>
                    )
                }
            </ListState>
            <Pager
                filters={filters}
                total={clips.data?.meta.total ?? 0}
                size={pageSize}
            />
        </Workspace>
    );
}

const clock = (ms: number) => {
    const seconds = Math.round(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

function ClipCard({ clip }: { clip: Clip }) {
    const t = useTranslations('practice.library');
    const { part } = useExamText();
    // The clip's page needs them for the way back.
    const filters = String(useSearchParams());
    const topic = known(clip.topic, [...topics]);
    return (
        <Link
            href={`/listening/${clip.id}${filters && '?'}${filters}`}
            className="group focus-visible:ring-ring/50 bg-card hover:border-ring flex h-full flex-col overflow-hidden rounded-3xl border shadow-sm transition-colors outline-none focus-visible:ring-[3px]"
        >
            <span className="bg-skill-listening-soft text-skill-listening relative grid aspect-video place-items-center overflow-hidden">
                <Headphones aria-hidden className="size-10" />
                {/* A link that ran out leaves the icon. */}
                {clip.posterUrl && (
                    <Poster key={clip.posterUrl} url={clip.posterUrl} />
                )}
                {clip.durationMs !== null && (
                    <span className="bg-card text-foreground absolute right-3 bottom-3 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums">
                        <span className="sr-only">{t('duration')} </span>
                        {clock(clip.durationMs)}
                    </span>
                )}
            </span>
            <span className="flex flex-1 flex-col gap-2 px-4 pt-3 pb-4">
                <span className="text-muted-foreground flex min-w-0 items-center gap-2 text-sm font-semibold">
                    {clip.level && (
                        <span className="bg-brand-soft text-brand-text rounded-full px-2 text-xs leading-5 font-extrabold">
                            {clip.level}
                        </span>
                    )}
                    <span className="truncate">
                        {clip.source === 'LESSON'
                            ? topic && t(`topic.${topic}`)
                            : `${clip.source} · ${clip.testTitle}`}
                    </span>
                </span>
                <span className="group-hover:text-brand-text text-lg leading-snug font-extrabold break-words">
                    {clip.title ??
                        (clip.partCode ? part(clip.partCode) : t('untitled'))}
                </span>
                <span className="mt-auto grid grid-cols-2 gap-4 pt-1">
                    <Bar
                        name={t('dictation')}
                        done={clip.dictationDone}
                        total={clip.sentenceCount}
                    />
                    {clip.shadowingDone > 0 && (
                        <Bar
                            name={t('shadowing')}
                            done={clip.shadowingDone}
                            total={clip.sentenceCount}
                            className="bg-skill-speaking-soft [&>*]:bg-skill-speaking"
                        />
                    )}
                </span>
            </span>
        </Link>
    );
}

function Poster({ url }: { url: string }) {
    const [broken, setBroken] = useState(false);
    if (broken) return null;
    return (
        <Image
            unoptimized
            fill
            src={url}
            alt=""
            onError={() => setBroken(true)}
            className="object-cover"
        />
    );
}

function Bar({
    name,
    done,
    total,
    className,
}: {
    name: string;
    done: number;
    total: number;
    className?: string;
}) {
    const t = useTranslations('practice.library');
    return (
        <span className="grid gap-1.5 text-sm font-semibold">
            <span className="flex flex-wrap justify-between gap-x-2">
                {name}
                <span className="text-muted-foreground tabular-nums">
                    {t('sentences', { done, total })}
                </span>
            </span>
            {/* The numbers above say it already. */}
            <Progress
                aria-hidden
                value={total ? (done / total) * 100 : 0}
                className={cn(className)}
            />
        </span>
    );
}

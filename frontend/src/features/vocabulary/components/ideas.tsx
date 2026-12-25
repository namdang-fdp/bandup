'use client';

import { ChevronRight, CircleAlert, Clock, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Card } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { IdeaQuestion } from '../api/ideas';
import { useIdeas, useMissing } from '../hooks/use-ideas';
import { IdeasOff } from './ideas-off';
import { MissingWord } from './missing-word';

const kinds: IdeaQuestion['kind'][] = ['SPEAKING_1', 'SPEAKING_3', 'WRITING'];
const topics: IdeaQuestion['topic'][] = [
    'ENVIRONMENT',
    'EDUCATION',
    'TECHNOLOGY',
    'HEALTH',
    'TRAVEL',
    'FAMILY',
];
const pageSize = 10;

/** Questions to answer in English, and the words that were missing in earlier answers. */
export function Ideas() {
    const t = useTranslations('ideas');
    const filters = useListFilters();
    const { params, filter } = filters;
    const kind = known(params.get('kind'), kinds);
    const topic = known(params.get('topic'), topics);
    const ideas = useIdeas();
    return (
        <Workspace
            title={t('title')}
            description={
                ideas.data?.available &&
                t('left', { count: ideas.data.leftToday })
            }
        >
            <p className="max-w-[65ch] text-pretty">{t('intro')}</p>
            {ideas.data && <IdeasOff ideas={ideas.data} />}
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <section
                    aria-label={t('questions')}
                    className="grid min-w-0 gap-4"
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <Segments
                            label={t('kindLabel')}
                            value={kind ?? 'ALL'}
                            items={(['ALL', ...kinds] as const).map(
                                (value) => ({
                                    value,
                                    text: t(`kindShort.${value}`),
                                }),
                            )}
                            onChange={(next) =>
                                filter({
                                    kind: next === 'ALL' ? undefined : next,
                                })
                            }
                        />
                        <Select
                            value={topic ?? 'ALL'}
                            onValueChange={(next) =>
                                filter({
                                    topic: next === 'ALL' ? undefined : next,
                                })
                            }
                        >
                            <SelectTrigger aria-label={t('topicLabel')}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">
                                    {t('allTopics')}
                                </SelectItem>
                                {topics.map((value) => (
                                    <SelectItem key={value} value={value}>
                                        {t(`topic.${value}`)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <ListState query={ideas} rows={6}>
                        {({ questions }) => (
                            <ul className="grid gap-3">
                                {questions
                                    .filter(
                                        (question) =>
                                            (!kind || question.kind === kind) &&
                                            (!topic ||
                                                question.topic === topic),
                                    )
                                    .map((question) => (
                                        <Question
                                            key={question.id}
                                            question={question}
                                        />
                                    ))}
                            </ul>
                        )}
                    </ListState>
                </section>
                <Missing filters={filters} />
            </div>
        </Workspace>
    );
}

const states = {
    SUBMITTED: { icon: Clock, color: 'text-muted-foreground' },
    FAILED: { icon: CircleAlert, color: 'text-destructive' },
    FEEDBACK_READY: { icon: Check, color: 'text-success' },
};

function Question({
    question: { id, topic, kind, promptEn, latest },
}: {
    question: IdeaQuestion;
}) {
    const t = useTranslations('ideas');
    const state = latest && states[latest.status];
    return (
        <li>
            <Link
                href={latest ? `/ideas/${latest.id}` : `/ideas/questions/${id}`}
                className="bg-card focus-visible:ring-ring/50 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-2xl px-5 py-4 shadow-sm transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]"
            >
                <span className="text-muted-foreground text-sm font-semibold">
                    {t(`topic.${topic}`)} · {t(`kind.${kind}`)}
                </span>{' '}
                <span lang="en" className="col-start-1 font-bold break-words">
                    {promptEn}
                </span>{' '}
                {state && (
                    <span
                        className={cn(
                            'col-start-1 flex items-center gap-1.5 text-sm font-semibold',
                            state.color,
                        )}
                    >
                        <state.icon aria-hidden className="size-4 shrink-0" />
                        {latest.missingCount
                            ? t('state.missing', {
                                  count: latest.missingCount,
                              })
                            : t(`state.${latest.status}`)}
                    </span>
                )}
                <ChevronRight
                    aria-hidden
                    className="text-muted-foreground col-start-2 row-span-3 row-start-1 size-5"
                />
            </Link>
        </li>
    );
}

function Missing({ filters }: { filters: ReturnType<typeof useListFilters> }) {
    const t = useTranslations('ideas');
    const missing = useMissing({ page: filters.page, size: pageSize });
    const total = missing.data?.meta.total ?? 0;
    return (
        <Card className="min-w-0 gap-3 px-5">
            <h2 className="text-xl">{t('missing')}</h2>
            {missing.data && (
                <p className="text-muted-foreground text-sm">
                    {total
                        ? t('missingCount', { count: total })
                        : t('missingNone')}
                </p>
            )}
            <ListState query={missing} rows={1}>
                {({ data }) => (
                    <ul className="divide-y empty:hidden">
                        {data.map((term) => (
                            <MissingWord key={term.id} term={term} />
                        ))}
                    </ul>
                )}
            </ListState>
            <Pager filters={filters} total={total} size={pageSize} />
        </Card>
    );
}

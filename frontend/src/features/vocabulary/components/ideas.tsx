'use client';

import { ChevronRight, CircleAlert, Clock, Check, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Thumbnail } from '@/components/covers/drawing';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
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
import { deleteQuestion, type IdeaQuestion } from '../api/ideas';
import { useDeckAction, useMay } from '../hooks/use-decks';
import { useIdeas, useMissing } from '../hooks/use-ideas';
import { useToast } from '../hooks/use-toast';
import { kinds, topics } from '../utils/ai-prompt';
import { AddQuestions } from './add-questions';
import { IdeaCover } from './idea-cover';
import { DeleteDialog } from './delete-dialog';
import { IdeasOff } from './ideas-off';
import { MissingWord } from './missing-word';

const pageSize = 10;

/** Questions to answer in English, and the words that were missing in earlier answers. */
export function Ideas() {
    const t = useTranslations('ideas');
    const filters = useListFilters();
    const { params, filter } = filters;
    const kind = known(params.get('kind'), kinds);
    const topic = known(params.get('topic'), topics);
    const ideas = useIdeas();
    const mayManage = useMay('idea:manage');
    return (
        <Workspace
            title={t('title')}
            intro="IDEAS"
            actions={mayManage && <AddQuestions />}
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
                                            deletable={mayManage}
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
    deletable,
}: {
    question: IdeaQuestion;
    deletable: boolean;
}) {
    const t = useTranslations('ideas');
    const state = latest && states[latest.status];
    return (
        <li className="flex items-center gap-1">
            <Link
                href={latest ? `/ideas/${latest.id}` : `/ideas/questions/${id}`}
                className="group bg-card focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-3 pr-4 shadow-sm transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]"
            >
                <Thumbnail>
                    <IdeaCover topic={topic} kind={kind} />
                </Thumbnail>
                <span className="grid min-w-0 flex-1 gap-1">
                    <span className="text-muted-foreground text-sm font-semibold">
                        {t(`topic.${topic}`)} · {t(`kind.${kind}`)}
                    </span>{' '}
                    <span lang="en" className="font-bold break-words">
                        {promptEn}
                    </span>{' '}
                    {state && (
                        <span
                            className={cn(
                                'flex items-center gap-1.5 text-sm font-semibold',
                                state.color,
                            )}
                        >
                            <state.icon
                                aria-hidden
                                className="size-4 shrink-0"
                            />
                            {latest.missingCount
                                ? t('state.missing', {
                                      count: latest.missingCount,
                                  })
                                : t(`state.${latest.status}`)}
                        </span>
                    )}
                </span>
                <ChevronRight
                    aria-hidden
                    className="text-muted-foreground size-5 shrink-0"
                />
            </Link>
            {/* Nobody can delete a question with an answer, so not one with mine. */}
            {deletable && !latest && (
                <DeleteQuestion id={id} prompt={promptEn} />
            )}
        </li>
    );
}

function DeleteQuestion({ id, prompt }: { id: string; prompt: string }) {
    const t = useTranslations('ideas.manage');
    const toast = useToast();
    const [open, setOpen] = useState(false);
    const remove = useDeckAction(() => deleteQuestion(id));
    return (
        <>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('delete', { question: prompt })}
                onClick={() => {
                    remove.reset();
                    setOpen(true);
                }}
            >
                <Trash2 />
            </Button>
            {open && (
                <DeleteDialog
                    title={t('deleteTitle')}
                    text={prompt}
                    action={remove}
                    onClose={() => setOpen(false)}
                    onConfirm={() =>
                        remove.mutate(undefined, {
                            onSuccess: () => {
                                toast.success('questionDeleted');
                                setOpen(false);
                            },
                        })
                    }
                />
            )}
        </>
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

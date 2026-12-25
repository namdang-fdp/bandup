'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { IconTile, kindLooks, skillLooks } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import {
    exams,
    known,
    Pager,
    SearchBar,
    useListFilters,
} from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { TestSummary } from '../api/attempts';
import type { DictationClip } from '../api/dictations';
import { useAttemptText } from '../hooks/use-attempt-text';
import { useTests } from '../hooks/use-attempts';
import { useClipName, useClips } from '../hooks/use-dictations';
import { setAddress } from '../hooks/use-place';

const pageSize = 20;

/** Published tests with listening. Opening one shows its clips and how far along they are. */
export function DictationList() {
    const t = useTranslations('practice.dictation');
    const practice = useTranslations('practice.list');
    const content = useTranslations('content.list');
    const goal = useAccount().profile.targetExam ?? undefined;
    const filters = useListFilters();
    const { params, title, page } = filters;
    const exam =
        params.get('exam') === 'ALL'
            ? undefined
            : (known(params.get('exam'), exams) ?? goal);
    const list = useTests({
        examCode: exam,
        skill: 'LISTENING',
        title: title || undefined,
        page,
        size: pageSize,
    });
    // In the address, so coming back from a clip finds its test open.
    const [open, setOpen] = useState(params.get('test') ?? '');
    const showAll = () => filters.clear(goal && { exam: 'ALL' });
    return (
        <Workspace title={t('title')} description={t('text')}>
            <div className="flex justify-end">
                <SearchBar filters={filters} exam={exam} defaultExam={goal} />
            </div>
            <ListState query={list}>
                {({ data: tests }) =>
                    tests.length ? (
                        <Card
                            aria-busy={list.isPlaceholderData}
                            className="block px-2 py-2 transition-opacity aria-busy:opacity-60 md:px-3"
                        >
                            <Accordion
                                type="single"
                                collapsible
                                value={open}
                                onValueChange={(id) => {
                                    setOpen(id);
                                    setAddress('test', id || null);
                                }}
                            >
                                {tests.map((test) => (
                                    <Row key={test.id} test={test} />
                                ))}
                            </Accordion>
                        </Card>
                    ) : title || page ? (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {content('noMatch')}
                            </p>
                            <Button variant="outline" onClick={showAll}>
                                {content('clear')}
                            </Button>
                        </Card>
                    ) : exam ? (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {t('noExam', { exam })}
                            </p>
                            <Button variant="outline" onClick={showAll}>
                                {practice('allExams')}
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
                total={list.data?.meta.total ?? 0}
                size={pageSize}
            />
        </Workspace>
    );
}

function Row({ test }: { test: TestSummary }) {
    const text = useAttemptText();
    return (
        <AccordionItem value={test.id} className="py-1">
            <AccordionTrigger className="hover:bg-accent items-center gap-4 rounded-2xl px-3 py-3 hover:no-underline [&>svg]:size-5 [&>svg]:translate-y-0">
                <IconTile
                    {...(test.kind === 'FULL'
                        ? kindLooks.FULL
                        : skillLooks.LISTENING)}
                />
                <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-snug font-extrabold break-words">
                        {test.title}
                    </span>
                    <span className="text-muted-foreground block text-sm font-semibold">
                        {text.scope(test)}
                    </span>
                </span>
            </AccordionTrigger>
            <AccordionContent className="px-3 pt-1 pb-3 text-base md:pl-18">
                <Clips testId={test.id} />
            </AccordionContent>
        </AccordionItem>
    );
}

function Clips({ testId }: { testId: string }) {
    const t = useTranslations('practice.dictation');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const { data: clips, error, refetch } = useClips(testId);
    if (error)
        return (
            <div className="grid justify-items-start gap-3">
                <FormError>{message(error)}</FormError>
                {/* Trying again does not bring a withdrawn test back. */}
                {(error as ApiError).code !== 'TEST_NOT_OPEN' && (
                    <Button variant="outline" onClick={() => void refetch()}>
                        {content('retry')}
                    </Button>
                )}
            </div>
        );
    if (!clips)
        return (
            <div aria-busy className="grid gap-3">
                <Skeleton className="h-11 rounded-2xl" />
                <Skeleton className="h-11 rounded-2xl" />
            </div>
        );
    if (!clips.length)
        return (
            <p className="text-muted-foreground font-semibold">
                {t('noClips')}
            </p>
        );
    return (
        <ul className="grid gap-4 md:gap-2">
            {clips.map((clip) => (
                <Clip key={clip.id} testId={testId} clip={clip} clips={clips} />
            ))}
        </ul>
    );
}

function Clip({
    testId,
    clip,
    clips,
}: {
    testId: string;
    clip: DictationClip;
    clips: DictationClip[];
}) {
    const t = useTranslations('practice.dictation');
    const name = useClipName()(clip, clips);
    // The clip's page needs them for the way back.
    const filters = new URLSearchParams(useSearchParams());
    filters.set('test', testId);
    const { triedCount: done, sentenceCount: total } = clip;
    const action = t(!done ? 'start' : done < total ? 'resume' : 'again');
    return (
        <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 md:grid-cols-[9rem_minmax(0,1fr)_8rem_8rem]">
            <span className="font-bold">{name}</span>
            <Progress
                value={(done / total) * 100}
                aria-label={t('triedOf', { done, total })}
                className="max-md:order-last max-md:col-span-2"
            />
            <span className="text-muted-foreground text-sm font-semibold tabular-nums max-md:row-start-2 md:text-right">
                {t('sentences', { done, total })}
            </span>
            <Button
                variant="secondary"
                className="max-md:col-start-2 max-md:row-span-2 max-md:row-start-1"
                asChild
            >
                <Link
                    href={`/listening/${clip.id}?${filters}`}
                    aria-label={`${action}: ${name}`}
                >
                    {action}
                </Link>
            </Button>
        </li>
    );
}

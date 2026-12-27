'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { Word, WordQuery } from '../api/reviews';
import { useAnswerQueue } from '../hooks/use-answer-queue';
import { useWords } from '../hooks/use-reviews';
import { DueTiles } from './due-tiles';
import { QueueNotice } from './queue-notice';

const pageSize = 20;
type Filter = NonNullable<WordQuery['filter']>;
const filterNames: Filter[] = ['ALL', 'DUE', 'HARD'];

/** What is due today, and every word of the learner with its next dates. */
export function ReviewPage() {
    const t = useTranslations('wordReview');
    const queue = useAnswerQueue();
    const filters = useListFilters();
    const { params, title, page, typed, filter, search, clear } = filters;
    const chosen = known(params.get('filter'), filterNames) ?? 'ALL';
    const list = useWords({
        query: title || undefined,
        filter: chosen,
        page,
        size: pageSize,
    });
    if (list.data?.meta.total === 0 && !title && chosen === 'ALL')
        return (
            <Workspace title={t('title')} intro="REVIEW">
                <Card className="enter items-center gap-4 px-6 py-14 text-center">
                    <Image
                        src="/bu-hello.svg"
                        width={150}
                        height={150}
                        alt=""
                    />
                    <h2 className="text-2xl">{t('list.emptyTitle')}</h2>
                    <p className="text-muted-foreground max-w-[52ch] text-pretty">
                        {t('list.emptyText')}
                    </p>
                    <Button asChild>
                        <Link href="/decks">{t('list.decks')}</Link>
                    </Button>
                </Card>
            </Workspace>
        );
    return (
        <Workspace title={t('title')} intro="REVIEW">
            <QueueNotice queue={queue} />
            <DueTiles />
            <Card className="gap-4 px-5 py-5 md:px-7">
                <h2 className="font-sans text-lg font-extrabold">
                    {t('list.title')}
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                    <Segments
                        label={t('list.filter')}
                        value={chosen}
                        items={filterNames.map((value) => ({
                            value,
                            text: t(`list.${value}`),
                        }))}
                        onChange={(next) =>
                            filter({
                                filter: next === 'ALL' ? undefined : next,
                            })
                        }
                    />
                    <div
                        role="search"
                        className="bg-muted focus-within:ring-ring/50 flex h-11 flex-1 basis-56 items-center rounded-full pl-4 focus-within:ring-[3px]"
                    >
                        <Search
                            aria-hidden
                            className="text-muted-foreground size-5 shrink-0"
                        />
                        <Input
                            type="search"
                            value={typed}
                            maxLength={200}
                            aria-label={t('list.search')}
                            placeholder={t('list.search')}
                            className="h-full border-0 bg-transparent px-3 focus-visible:ring-0"
                            onChange={({ target }) => search(target.value)}
                        />
                    </div>
                </div>
                <ListState query={list}>
                    {({ data: words }) =>
                        words.length ? (
                            <ul
                                aria-busy={list.isPlaceholderData}
                                className="divide-y transition-opacity aria-busy:opacity-60"
                            >
                                {words.map((word) => (
                                    <Row key={word.id} word={word} />
                                ))}
                            </ul>
                        ) : (
                            <div className="grid justify-items-center gap-4 py-8">
                                <p className="font-bold">{t('list.noMatch')}</p>
                                <Button
                                    variant="outline"
                                    onClick={() => clear()}
                                >
                                    {t('list.clear')}
                                </Button>
                            </div>
                        )
                    }
                </ListState>
                <Pager
                    filters={filters}
                    total={list.data?.meta.total ?? 0}
                    size={pageSize}
                />
            </Card>
        </Workspace>
    );
}

function Row({ word }: { word: Word }) {
    const t = useTranslations('wordReview');
    const direction = useTranslations('vocabulary.direction');
    return (
        <li className="grid gap-x-3 gap-y-1 py-3 md:grid-cols-[minmax(0,1fr)_11rem_11rem] md:items-center">
            <div className="min-w-0 break-words">
                <p>
                    <span lang="en" className="font-extrabold">
                        {word.term}
                    </span>{' '}
                    {word.ipa && (
                        <span className="text-muted-foreground text-sm">
                            {word.ipa}
                        </span>
                    )}
                </p>
                <p className="text-muted-foreground line-clamp-3">
                    {word.meaningVi}
                </p>
                <Link
                    href={`/decks/${word.deckId}`}
                    className="text-brand-text text-sm font-semibold underline-offset-4 hover:underline"
                >
                    <span className="sr-only">{t('list.deck')}: </span>
                    {word.deckTitle}
                </Link>
            </div>
            {word.directions.map((side) => {
                const days = side.dueInDays;
                return (
                    <p key={side.direction} className="text-sm">
                        <span className="text-muted-foreground font-semibold">
                            {direction(side.direction)}:
                        </span>{' '}
                        <span
                            className={cn(
                                'font-bold whitespace-nowrap',
                                days === null && 'text-muted-foreground',
                                days === 0 && 'text-warning',
                            )}
                        >
                            {days === null
                                ? t('due.none')
                                : days
                                  ? t('due.after', { days })
                                  : t('due.today')}
                        </span>
                    </p>
                );
            })}
        </li>
    );
}

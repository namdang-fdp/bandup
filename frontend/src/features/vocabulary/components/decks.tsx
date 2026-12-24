'use client';

import { Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { DeckSummary } from '../api/decks';
import { useAnswerQueue, type AnswerQueue } from '../hooks/use-answer-queue';
import { useDecks } from '../hooks/use-decks';
import { DeckCover } from './deck-cover';
import { DeckDialog } from './deck-dialog';
import { DeckMenu } from './deck-menu';

const pageSize = 20;

/** The learner's own decks. */
export function Decks() {
    const t = useTranslations('vocabulary');
    const router = useRouter();
    const queue = useAnswerQueue();
    const [creating, create] = useState(false);
    const filters = useListFilters();
    const { title, page, typed, search, clear } = filters;
    const list = useDecks({ query: title || undefined, page, size: pageSize });
    const none = list.data?.meta.total === 0 && !title;
    const start = (
        <Button onClick={() => create(true)}>
            <Plus />
            {t('list.create')}
        </Button>
    );
    return (
        <Workspace title={t('title')} actions={!none && start}>
            {!none && (
                <div
                    role="search"
                    className="bg-card focus-within:ring-ring/50 flex h-11 items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] md:w-80"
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
            )}
            <ListState query={list}>
                {({ data: decks }) =>
                    decks.length ? (
                        <ul
                            aria-busy={list.isPlaceholderData}
                            className="grid gap-5 transition-opacity aria-busy:opacity-60 sm:grid-cols-2 lg:grid-cols-3"
                        >
                            {decks.map((deck) => (
                                <DeckTile
                                    key={deck.id}
                                    deck={deck}
                                    queue={queue}
                                />
                            ))}
                        </ul>
                    ) : none ? (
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
                            {start}
                        </Card>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {t('list.noMatch')}
                            </p>
                            <Button variant="outline" onClick={() => clear()}>
                                {t('list.clear')}
                            </Button>
                        </Card>
                    )
                }
            </ListState>
            <Pager
                filters={filters}
                total={list.data?.meta.total ?? 0}
                size={pageSize}
            />
            {creating && (
                <DeckDialog
                    onClose={() => create(false)}
                    onSaved={({ id }) => router.push(`/decks/${id}/add`)}
                />
            )}
        </Workspace>
    );
}

function DeckTile({ deck, queue }: { deck: DeckSummary; queue: AnswerQueue }) {
    const t = useTranslations('vocabulary');
    const { id, title, itemCount: count, knownCount: known } = deck;
    return (
        <li className="group bg-card has-[h2_a:focus-visible]:ring-ring/50 relative overflow-hidden rounded-3xl shadow-sm transition-shadow hover:shadow-lg has-[h2_a:focus-visible]:ring-[3px]">
            <DeckCover id={id} term={deck.coverTerm} />
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-5 pt-3 pb-5">
                <h2 className="truncate font-sans text-lg leading-snug font-extrabold">
                    {/* Covers the whole tile, under the menu. */}
                    <Link
                        href={`/decks/${id}`}
                        className="outline-none after:absolute after:inset-0"
                    >
                        {title}
                    </Link>
                </h2>
                <div className="relative z-10 -mr-2">
                    <DeckMenu deck={deck} count={count} queue={queue} />
                </div>
                <p className="text-muted-foreground col-span-2 text-sm font-semibold tabular-nums">
                    {t('counts', { count, known })}
                </p>
                <Progress
                    value={count ? (known / count) * 100 : 0}
                    aria-label={t('known', { known, count })}
                    className={cn(
                        'bg-muted col-span-2 mt-2',
                        count > 0 &&
                            known === count &&
                            '[&>[data-slot=progress-indicator]]:bg-success',
                    )}
                />
            </div>
        </li>
    );
}

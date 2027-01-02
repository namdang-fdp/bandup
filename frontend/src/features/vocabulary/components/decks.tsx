'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import { useAnswerQueue } from '../hooks/use-answer-queue';
import { useDecks } from '../hooks/use-decks';
import { goalNames } from '../utils/shelves';
import { DeckDialog } from './deck-dialog';
import { DeckMenu } from './deck-menu';
import { DeckSearch } from './deck-search';
import { DeckProgress, DeckTile } from './deck-tile';
import { Discover } from './discover';
import { GoalPage } from './goal-page';

const pageSize = 20;

/** What to study next, or the decks for one goal, or my own decks. */
export function Decks() {
    const t = useTranslations('vocabulary');
    const router = useRouter();
    const params = useSearchParams();
    const goal = known(params.get('goal'), goalNames);
    if (goal) return <GoalPage key={goal} goal={goal} />;
    return (
        <Workspace title={t('title')} intro="DECKS" wide>
            <Tabs
                value={params.get('tab') === 'mine' ? 'mine' : 'discover'}
                onValueChange={(next) =>
                    router.replace(
                        next === 'mine' ? '/decks?tab=mine' : '/decks',
                        { scroll: false },
                    )
                }
                className="min-w-0 gap-6"
            >
                <TabsList aria-label={t('title')}>
                    <TabsTrigger value="discover">
                        {t('discover.tab')}
                    </TabsTrigger>
                    <TabsTrigger value="mine">{t('discover.mine')}</TabsTrigger>
                </TabsList>
                <TabsContent value="discover" className="grid min-w-0 gap-6">
                    <Discover />
                </TabsContent>
                <TabsContent value="mine" className="grid min-w-0 gap-6">
                    <Mine />
                </TabsContent>
            </Tabs>
        </Workspace>
    );
}

/** The learner's own decks. */
function Mine() {
    const t = useTranslations('vocabulary');
    const router = useRouter();
    const queue = useAnswerQueue();
    const [creating, create] = useState(false);
    const filters = useListFilters();
    const { title, page, clear } = filters;
    const list = useDecks({ query: title || undefined, page, size: pageSize });
    const none = list.data?.meta.total === 0 && !title;
    const start = (
        <Button onClick={() => create(true)}>
            <Plus />
            {t('list.create')}
        </Button>
    );
    return (
        <>
            {!none && (
                <div className="flex flex-wrap items-center gap-3">
                    <DeckSearch filters={filters} />
                    <div className="md:ml-auto">{start}</div>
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
                                <li key={deck.id} className="min-w-0">
                                    <DeckTile
                                        deck={deck}
                                        open={`/decks/${deck.id}`}
                                        menu={
                                            <DeckMenu
                                                deck={deck}
                                                count={deck.itemCount}
                                                queue={queue}
                                            />
                                        }
                                    >
                                        {t('counts', {
                                            count: deck.itemCount,
                                            known: deck.knownCount,
                                        })}
                                        {deck.visibility === 'PUBLIC' &&
                                            ` · ${t('share.on')}`}
                                        {deck.inReview &&
                                            ` · ${t('share.waits')}`}
                                        <DeckProgress deck={deck} />
                                    </DeckTile>
                                </li>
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
                            <div className="flex flex-wrap justify-center gap-3">
                                {start}
                                <Button variant="secondary" asChild>
                                    <Link href="/decks">
                                        {t('discover.tab')}
                                    </Link>
                                </Button>
                            </div>
                        </Card>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {t('list.noMatch')}
                            </p>
                            <Button
                                variant="outline"
                                onClick={() => clear({ tab: 'mine' })}
                            >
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
        </>
    );
}

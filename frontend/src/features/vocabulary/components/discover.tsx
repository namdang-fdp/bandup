import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { chip } from '@/components/exam/exam-labels';
import { known, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Shelf, ShelfItem, shelfSize } from '@/components/shelf';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import type { DeckSummary, SharedDeckSummary } from '../api/decks';
import { useDecks, useSharedDecks } from '../hooks/use-decks';
import {
    shelfOf,
    shelves,
    studying,
    suggestions,
    topicsOf,
    withOwn,
    type ShelfName,
} from '../utils/shelves';
import { DeckCover } from './deck-cover';
import { DeckPreview } from './deck-preview';
import { DeckSearch } from './deck-search';
import { DeckProgress, DeckTile, SharedDeckTile } from './deck-tile';

type Both = { mine: DeckSummary[]; shared: SharedDeckSummary[] };

/**
 * My decks and the library, read together: what to study next depends on both.
 *
 * shortcut: one page of 100 holds every deck of the library today. Past that, read each shelf by
 * itself with `kind`.
 */
function BothLists({
    children,
}: {
    children: (
        both: Both,
        preview: (deck: SharedDeckSummary) => void,
    ) => React.ReactNode;
}) {
    const mine = useDecks({ size: 100 });
    const shared = useSharedDecks({ size: 100 });
    const [opened, open] = useState<SharedDeckSummary>();
    return (
        <>
            {/* The library is worth showing without them. */}
            {mine.error && <ListState query={mine}>{() => null}</ListState>}
            <ListState query={shared}>
                {({ data }) =>
                    // What to study must not change under the hand while the rest arrives.
                    mine.isPending ? (
                        <Skeleton aria-busy className="h-56 rounded-3xl" />
                    ) : (
                        children(
                            {
                                mine: mine.data?.data ?? [],
                                shared: withOwn(data, mine.data?.data ?? []),
                            },
                            open,
                        )
                    )
                }
            </ListState>
            {opened && (
                <DeckPreview
                    key={opened.id}
                    deck={opened}
                    onClose={() => open(undefined)}
                />
            )}
        </>
    );
}

/** One deck to study now, then a shelf for each kind. */
export function Discover() {
    const t = useTranslations('vocabulary');
    const seeAll = useTranslations('shelf')('seeAll');
    return (
        <BothLists>
            {({ mine, shared }, preview) => {
                const started = studying(mine);
                return (
                    <>
                        <Today mine={mine} shared={shared} preview={preview} />
                        {started.length > 0 && (
                            <Shelf
                                name={t('discover.studying')}
                                count={t('discover.count', {
                                    count: started.length,
                                })}
                            >
                                {started.map((deck) => (
                                    <ShelfItem key={deck.id}>
                                        <DeckTile
                                            deck={deck}
                                            heading="h3"
                                            open={`/decks/${deck.id}`}
                                        >
                                            {t('discover.words', {
                                                count: deck.itemCount,
                                            })}
                                            <DeckProgress deck={deck} />
                                        </DeckTile>
                                    </ShelfItem>
                                ))}
                            </Shelf>
                        )}
                        {shelves.map((shelf) => {
                            const decks = shared.filter(
                                (deck) => shelfOf(deck) === shelf,
                            );
                            const name = t(`discover.kind.${shelf}`);
                            return decks.length ? (
                                <Shelf
                                    key={shelf}
                                    name={name}
                                    count={t('discover.count', {
                                        count: decks.length,
                                    })}
                                    action={
                                        <Button
                                            variant="link"
                                            className="px-2"
                                            asChild
                                        >
                                            <Link
                                                href={`/decks?kind=${shelf}`}
                                                aria-label={`${seeAll}: ${name}`}
                                            >
                                                {seeAll}
                                            </Link>
                                        </Button>
                                    }
                                >
                                    {decks.slice(0, shelfSize).map((deck) => (
                                        <ShelfItem key={deck.id}>
                                            <SharedDeckTile
                                                deck={deck}
                                                heading="h3"
                                                onPreview={preview}
                                            />
                                        </ShelfItem>
                                    ))}
                                </Shelf>
                            ) : null;
                        })}
                        {!shared.length && (
                            <Card className="items-center px-6 py-12 text-center">
                                <p className="text-lg font-bold">
                                    {t('shared.empty')}
                                </p>
                            </Card>
                        )}
                    </>
                );
            }}
        </BothLists>
    );
}

/** The deck to study now, with the reason when there is a real one. */
function Today({
    mine,
    shared,
    preview,
}: Both & { preview: (deck: SharedDeckSummary) => void }) {
    const t = useTranslations('vocabulary.discover');
    const content = useTranslations('content');
    const [step, setStep] = useState(0);
    const list = suggestions(mine, shared);
    const suggested = list[step % (list.length || 1)];
    if (!suggested) return null;
    const { deck } = suggested;
    const reason =
        suggested.from === 'LIBRARY'
            ? suggested.topic &&
              t('sameTopic', { topic: content(`topic.${suggested.topic}`) })
            : suggested.started &&
              t('known', {
                  known: suggested.deck.knownCount,
                  count: suggested.deck.itemCount,
              });
    return (
        <section className="grid gap-3">
            <h2 className="text-2xl">{t('today')}</h2>
            <Card className="group gap-0 overflow-hidden p-0 md:grid md:grid-cols-[1fr_1.15fr]">
                <DeckCover
                    id={deck.id}
                    term={deck.coverTerm}
                    url={deck.coverUrl}
                    topic={deck.topic}
                    className="h-44 md:h-auto md:min-h-56"
                />
                <div className="grid min-w-0 content-center gap-3 p-6">
                    <div>
                        <h3 className="text-2xl font-extrabold break-words">
                            {deck.title}
                        </h3>
                        <p className="text-muted-foreground text-sm font-semibold">
                            {t('words', { count: deck.itemCount })}
                        </p>
                    </div>
                    {reason && (
                        <p className="bg-accent rounded-2xl px-4 py-2 font-semibold">
                            {reason}
                        </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        {suggested.from === 'LIBRARY' ? (
                            <Button
                                size="lg"
                                aria-haspopup="dialog"
                                onClick={() => preview(suggested.deck)}
                            >
                                {t('study')}
                            </Button>
                        ) : (
                            <Button size="lg" asChild>
                                <Link href={`/decks/${deck.id}`}>
                                    {t('study')}
                                </Link>
                            </Button>
                        )}
                        {list.length > 1 && (
                            <Button
                                variant="link"
                                onClick={() => setStep(step + 1)}
                            >
                                {t('another')}
                            </Button>
                        )}
                    </div>
                </div>
            </Card>
        </section>
    );
}

/** Every deck of one shelf. */
export function WholeShelf({ shelf }: { shelf: ShelfName }) {
    const t = useTranslations('vocabulary');
    const content = useTranslations('content');
    const filters = useListFilters();
    return (
        <Workspace
            title={t(`discover.kind.${shelf}`)}
            back={{ href: '/decks', text: t('title') }}
        >
            <BothLists>
                {({ shared }, preview) => {
                    const all = shared.filter(
                        (deck) => shelfOf(deck) === shelf,
                    );
                    const topics = topicsOf(all);
                    const topic = known(filters.params.get('topic'), topics);
                    const wanted = filters.title.trim().toLowerCase();
                    const decks = all.filter(
                        (deck) =>
                            (!topic || deck.topic === topic) &&
                            deck.title.toLowerCase().includes(wanted),
                    );
                    return (
                        <>
                            <div className="flex flex-wrap items-center gap-3">
                                {topics.length > 0 && (
                                    <ToggleGroup
                                        type="single"
                                        aria-label={t('discover.topics')}
                                        value={topic ?? ''}
                                        onValueChange={(next) =>
                                            filters.filter({
                                                topic: next || undefined,
                                            })
                                        }
                                        className="flex-wrap justify-start gap-2"
                                    >
                                        {topics.map((code) => (
                                            <ToggleGroupItem
                                                key={code}
                                                value={code}
                                                className={chip}
                                            >
                                                {content(`topic.${code}`)}
                                            </ToggleGroupItem>
                                        ))}
                                    </ToggleGroup>
                                )}
                                <DeckSearch
                                    filters={filters}
                                    className="md:ml-auto md:w-64"
                                />
                            </div>
                            <p role="status" className="sr-only">
                                {t('discover.count', { count: decks.length })}
                            </p>
                            {decks.length ? (
                                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                    {decks.map((deck) => (
                                        <li key={deck.id} className="min-w-0">
                                            <SharedDeckTile
                                                deck={deck}
                                                onPreview={preview}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <Card className="items-center gap-4 px-6 py-12 text-center">
                                    <p className="text-lg font-bold">
                                        {t(
                                            all.length
                                                ? 'list.noMatch'
                                                : 'shared.empty',
                                        )}
                                    </p>
                                    {all.length > 0 && (
                                        <Button
                                            variant="outline"
                                            onClick={() =>
                                                filters.clear({ kind: shelf })
                                            }
                                        >
                                            {t('list.clear')}
                                        </Button>
                                    )}
                                </Card>
                            )}
                        </>
                    );
                }}
            </BothLists>
        </Workspace>
    );
}

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Shelf, ShelfItem } from '@/components/shelf';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { DeckSummary, SharedDeckSummary } from '../api/decks';
import {
    useAllDecks,
    useSharedDecks,
    useSharedWords,
} from '../hooks/use-decks';
import {
    goalNames,
    goalOf,
    studying,
    suggestions,
    withOwn,
    type Goal,
} from '../utils/shelves';
import { DeckCover, groundOf, shelfLook } from './deck-cover';
import { DeckPreview } from './deck-preview';
import { DeckSearch } from './deck-search';
import { DeckProgress, DeckTile, SharedDeckTile } from './deck-tile';

type Both = { mine: DeckSummary[]; shared: SharedDeckSummary[] };
type Preview = (deck: SharedDeckSummary) => void;

/** My decks and the library, read together: what to study next depends on both. */
export function BothLists({
    children,
}: {
    children: (both: Both, preview: Preview) => ReactNode;
}) {
    const mine = useAllDecks();
    const shared = useSharedDecks();
    const [opened, open] = useState<SharedDeckSummary>();
    return (
        <>
            {/* The library is worth showing without them. */}
            {mine.error && <ListState query={mine}>{() => null}</ListState>}
            <ListState query={shared}>
                {(library) =>
                    // What to study must not change under the hand while the rest arrives.
                    mine.isPending ? (
                        <Skeleton aria-busy className="h-56 rounded-3xl" />
                    ) : (
                        children(
                            {
                                mine: mine.data ?? [],
                                shared: withOwn(library, mine.data ?? []),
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

/** How big the library is, a search, one deck to study now, then a door for each goal. */
export function Discover() {
    const t = useTranslations('vocabulary');
    const filters = useListFilters();
    const wanted = filters.title.trim();
    return (
        <BothLists>
            {({ mine, shared }, preview) => {
                if (!shared.length)
                    return (
                        <>
                            <Today
                                mine={mine}
                                shared={shared}
                                preview={preview}
                            />
                            <Studying mine={mine} />
                            <Empty>{t('shared.empty')}</Empty>
                        </>
                    );
                return (
                    <>
                        <div className="grid gap-3">
                            <p className="font-heading text-2xl font-extrabold md:text-3xl">
                                {t('discover.count', { count: shared.length })}
                                {' · '}
                                {t('discover.cards', {
                                    count: shared.reduce(
                                        (sum, deck) => sum + deck.itemCount,
                                        0,
                                    ),
                                })}
                            </p>
                            <DeckSearch
                                filters={filters}
                                label={t('discover.search')}
                                className="h-12 md:w-full"
                            />
                        </div>
                        {wanted.length > 1 ? (
                            <Found
                                wanted={wanted}
                                shared={shared}
                                preview={preview}
                            />
                        ) : (
                            <>
                                <Today
                                    mine={mine}
                                    shared={shared}
                                    preview={preview}
                                />
                                <Studying mine={mine} />
                                <Doors mine={mine} shared={shared} />
                            </>
                        )}
                    </>
                );
            }}
        </BothLists>
    );
}

export const Empty = ({ children }: { children: ReactNode }) => (
    <Card className="items-center px-6 py-12 text-center">
        <p className="text-lg font-bold">{children}</p>
    </Card>
);

function Studying({ mine }: Pick<Both, 'mine'>) {
    const t = useTranslations('vocabulary.discover');
    const started = studying(mine);
    if (!started.length) return null;
    return (
        <Shelf
            name={t('studying')}
            count={t('count', { count: started.length })}
        >
            {started.map((deck) => (
                <ShelfItem key={deck.id}>
                    <DeckTile
                        deck={deck}
                        heading="h3"
                        open={`/decks/${deck.id}`}
                    >
                        {t('words', { count: deck.itemCount })}
                        <DeckProgress deck={deck} />
                    </DeckTile>
                </ShelfItem>
            ))}
        </Shelf>
    );
}

/** The word on the cover of each goal. */
const samples: Record<Goal, string> = {
    BEGINNER: 'hello',
    WORK: 'meeting',
    EXAM: 'therefore',
    B1: 'B1',
    BOOKS: 'Cam 18',
    OTHER: 'more',
};

function Doors({ mine, shared }: Both) {
    const t = useTranslations('vocabulary.discover');
    const studied = new Set(
        mine.filter((deck) => deck.lastStudiedAt).map(({ id }) => id),
    );
    return (
        <section className="grid gap-3">
            <h2 className="text-2xl">{t('goals')}</h2>
            <ul className="grid gap-4 md:grid-cols-6">
                {goalNames.map((goal, index) => {
                    const decks = shared.filter(
                        (deck) => goalOf(deck) === goal,
                    );
                    const count = decks.length;
                    if (!count) return null;
                    const done = decks.filter(
                        ({ savedDeckId }) =>
                            savedDeckId && studied.has(savedDeckId),
                    ).length;
                    const big = index < 3;
                    return (
                        <li
                            key={goal}
                            className={cn(
                                'min-w-0',
                                big ? 'md:col-span-2' : 'md:col-span-3',
                            )}
                        >
                            <article
                                className={cn(
                                    'group bg-card has-[a:focus-visible]:ring-ring/50 relative grid h-full grid-cols-[8rem_minmax(0,1fr)] overflow-hidden rounded-3xl shadow-sm transition-shadow hover:shadow-lg has-[a:focus-visible]:ring-[3px]',
                                    big
                                        ? 'md:grid-cols-[minmax(0,1fr)] md:grid-rows-[auto_1fr]'
                                        : 'md:grid-cols-[10.5rem_minmax(0,1fr)]',
                                )}
                            >
                                <DeckCover
                                    id={goal}
                                    term={samples[goal]}
                                    url={null}
                                    topic={null}
                                    look={{
                                        label: null,
                                        ground: groundOf(goal),
                                    }}
                                    className={cn(
                                        'h-full min-h-28 max-md:[&_.font-heading]:text-sm max-md:[&_span]:px-0',
                                        big && 'md:h-32',
                                    )}
                                />
                                <div className="grid content-start gap-1 px-5 pt-3 pb-5">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                        <h3 className="group-hover:text-brand-text text-xl font-extrabold">
                                            <Link
                                                href={`/decks?goal=${goal}`}
                                                className="outline-none after:absolute after:inset-0"
                                            >
                                                {t(`goal.${goal}`)}
                                            </Link>
                                        </h3>
                                        <span className="font-extrabold whitespace-nowrap">
                                            {t('count', { count })}
                                        </span>
                                    </div>
                                    <p className="text-muted-foreground text-sm font-semibold">
                                        {t(`goalText.${goal}`)}
                                    </p>
                                    {done > 0 && (
                                        <div className="text-muted-foreground mt-1 grid gap-1 text-sm font-semibold">
                                            <Progress
                                                aria-hidden
                                                value={(done / count) * 100}
                                                className="bg-muted"
                                            />
                                            {t('done', { done, count })}
                                        </div>
                                    )}
                                </div>
                            </article>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function Tiles({
    decks,
    heading,
    preview,
}: {
    decks: SharedDeckSummary[];
    heading?: 'h2' | 'h3';
    preview: Preview;
}) {
    return (
        <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 max-md:[&_.font-heading]:text-sm max-md:[&_[aria-hidden]_span]:px-1">
            {decks.map((deck) => (
                <li key={deck.id} className="min-w-0">
                    <SharedDeckTile
                        deck={deck}
                        heading={heading}
                        onPreview={preview}
                    />
                </li>
            ))}
        </ul>
    );
}

/** The decks with this in their name, then the words with it and where they are. */
function Found({
    wanted,
    shared,
    preview,
}: {
    wanted: string;
    shared: SharedDeckSummary[];
    preview: Preview;
}) {
    const t = useTranslations('vocabulary.discover');
    const words = useSharedWords(wanted);
    const decks = shared.filter((deck) =>
        deck.title.toLowerCase().includes(wanted.toLowerCase()),
    );
    return (
        <>
            <p role="status" className="sr-only">
                {words.data &&
                    t('found', {
                        decks: decks.length,
                        words: words.data.length,
                    })}
            </p>
            {decks.length > 0 && (
                <section className="grid gap-3">
                    <h2 className="text-2xl">{t('decks')}</h2>
                    <Tiles decks={decks} heading="h3" preview={preview} />
                </section>
            )}
            <ListState query={words} rows={1}>
                {(found) =>
                    found.length ? (
                        <section className="grid gap-3">
                            <h2 className="text-2xl">{t('wordList')}</h2>
                            <Card className="gap-0 py-0">
                                <ul className="divide-y">
                                    {found.map((word, index) => (
                                        <li
                                            key={index}
                                            className="flex items-center justify-between gap-4 px-5 py-3"
                                        >
                                            <div className="min-w-0 break-words">
                                                <p
                                                    lang="en"
                                                    className="font-extrabold"
                                                >
                                                    {word.term}
                                                </p>
                                                <p
                                                    lang="vi"
                                                    className="text-muted-foreground text-sm font-semibold"
                                                >
                                                    {word.meaningVi}
                                                </p>
                                            </div>
                                            <DeckOfWord
                                                id={word.deckId}
                                                title={word.title}
                                                deck={shared.find(
                                                    ({ id }) =>
                                                        id === word.deckId,
                                                )}
                                                preview={preview}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        </section>
                    ) : decks.length ? null : (
                        <Empty>{t('nothing')}</Empty>
                    )
                }
            </ListState>
        </>
    );
}

function DeckOfWord({
    id,
    title,
    deck,
    preview,
}: {
    id: string;
    title: string;
    /** Missing when it was published after the list was read. */
    deck?: SharedDeckSummary;
    preview: Preview;
}) {
    const look =
        'h-auto max-w-[50%] shrink-0 px-0 text-right whitespace-normal';
    if (deck && !deck.savedDeckId)
        return (
            <Button
                variant="link"
                aria-haspopup="dialog"
                className={look}
                onClick={() => preview(deck)}
            >
                {title}
            </Button>
        );
    return (
        <Button variant="link" className={look} asChild>
            <Link
                href={
                    deck ? `/decks/${deck.savedDeckId}` : `/decks/shared/${id}`
                }
            >
                {title}
            </Link>
        </Button>
    );
}

/** The deck to study now, with the reason when there is a real one. */
function Today({ mine, shared, preview }: Both & { preview: Preview }) {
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
            <Card className="group gap-0 overflow-hidden p-0 md:grid md:grid-cols-[min(46%,32rem)_minmax(0,1fr)]">
                <DeckCover
                    id={deck.id}
                    term={deck.coverTerm}
                    url={deck.coverUrl}
                    topic={deck.topic}
                    look={
                        suggested.from === 'LIBRARY'
                            ? shelfLook(suggested.deck)
                            : undefined
                    }
                    className="h-44 md:h-auto md:min-h-72"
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

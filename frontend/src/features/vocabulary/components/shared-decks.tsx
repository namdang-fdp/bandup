'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useSharedDecks } from '../hooks/use-decks';
import { DeckCover } from './deck-cover';
import { DeckSearch } from './deck-search';

const pageSize = 20;

/** Decks that everybody can copy. */
export function SharedDecks() {
    const t = useTranslations('vocabulary');
    const filters = useListFilters();
    const { title, page, clear } = filters;
    const list = useSharedDecks({
        query: title || undefined,
        page,
        size: pageSize,
    });
    const none = list.data?.meta.total === 0 && !title;
    return (
        <Workspace
            title={t('shared.title')}
            back={{ href: '/decks', text: t('title') }}
        >
            <p className="max-w-[65ch] text-pretty">{t('shared.intro')}</p>
            {!none && <DeckSearch filters={filters} />}
            <ListState query={list}>
                {({ data: decks }) =>
                    decks.length ? (
                        <ul
                            aria-busy={list.isPlaceholderData}
                            className="grid gap-5 transition-opacity aria-busy:opacity-60 sm:grid-cols-2 lg:grid-cols-3"
                        >
                            {decks.map(({ id, title, itemCount, ...deck }) => (
                                <li
                                    key={id}
                                    className="group bg-card has-[a:focus-visible]:ring-ring/50 relative overflow-hidden rounded-3xl shadow-sm transition-shadow hover:shadow-lg has-[a:focus-visible]:ring-[3px]"
                                >
                                    <DeckCover
                                        id={id}
                                        term={deck.coverTerm}
                                        url={deck.coverUrl}
                                    />
                                    <div className="grid gap-1 px-5 pt-3 pb-5">
                                        <h2 className="truncate font-sans text-lg leading-snug font-extrabold">
                                            {/* Covers the whole tile. */}
                                            <Link
                                                href={`/decks/shared/${id}`}
                                                className="outline-none after:absolute after:inset-0"
                                            >
                                                {title}
                                            </Link>
                                        </h2>
                                        <p className="text-muted-foreground text-sm font-semibold tabular-nums">
                                            {t('shared.count', {
                                                count: itemCount,
                                            })}
                                        </p>
                                        {deck.description && (
                                            <p className="text-muted-foreground line-clamp-2 text-sm break-words">
                                                {deck.description}
                                            </p>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {t(none ? 'shared.empty' : 'list.noMatch')}
                            </p>
                            {!none && (
                                <Button
                                    variant="outline"
                                    onClick={() => clear()}
                                >
                                    {t('list.clear')}
                                </Button>
                            )}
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

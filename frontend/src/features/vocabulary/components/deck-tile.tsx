import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { DeckSummary, SharedDeckSummary } from '../api/decks';
import { DeckCover, shelfLook } from './deck-cover';

/** One deck of a list. The whole tile opens it, except for its menu. */
export function DeckTile({
    deck: { id, title, topic, coverTerm, coverUrl },
    open,
    look,
    saved,
    heading: Heading = 'h2',
    menu,
    children,
}: {
    deck: Pick<
        DeckSummary,
        'id' | 'title' | 'topic' | 'coverTerm' | 'coverUrl'
    >;
    /** An address, or what to do. */
    open: string | (() => void);
    look?: ComponentProps<typeof DeckCover>['look'];
    saved?: boolean;
    heading?: 'h2' | 'h3';
    menu?: ReactNode;
    children: ReactNode;
}) {
    // Covers the whole tile, under the menu.
    const cover = 'outline-none after:absolute after:inset-0';
    return (
        <article className="group bg-card has-[[data-open]:focus-visible]:ring-ring/50 relative flex h-full flex-col overflow-hidden rounded-3xl shadow-sm transition-shadow hover:shadow-lg has-[[data-open]:focus-visible]:ring-[3px]">
            <DeckCover
                id={id}
                term={coverTerm}
                url={coverUrl}
                topic={topic}
                look={look}
                saved={saved}
            />
            <div className="grid grid-cols-[minmax(0,1fr)_auto] content-start items-start gap-x-2 px-5 pt-3 pb-5">
                <Heading className="group-hover:text-brand-text line-clamp-2 font-sans text-lg leading-snug font-extrabold break-words">
                    {typeof open === 'string' ? (
                        <Link data-open href={open} className={cover}>
                            {title}
                        </Link>
                    ) : (
                        <button
                            data-open
                            type="button"
                            aria-haspopup="dialog"
                            onClick={open}
                            className={cn(cover, 'cursor-pointer text-left')}
                        >
                            {title}
                        </button>
                    )}
                </Heading>
                {menu && (
                    <div className="relative z-10 -mt-1.5 -mr-2">{menu}</div>
                )}
                <div className="text-muted-foreground col-span-2 mt-1 text-sm font-semibold tabular-nums">
                    {children}
                </div>
            </div>
        </article>
    );
}

export function DeckProgress({
    deck: { itemCount: count, knownCount: known },
}: {
    deck: Pick<DeckSummary, 'itemCount' | 'knownCount'>;
}) {
    const t = useTranslations('vocabulary');
    return (
        <Progress
            value={count ? (known / count) * 100 : 0}
            aria-label={t('known', { known, count })}
            className={cn(
                'bg-muted mt-2',
                count > 0 &&
                    known === count &&
                    '[&>[data-slot=progress-indicator]]:bg-success',
            )}
        />
    );
}

/** A deck of the library. One that was saved opens the copy. */
export function SharedDeckTile({
    deck,
    heading,
    onPreview,
}: {
    deck: SharedDeckSummary;
    heading?: 'h2' | 'h3';
    onPreview: (deck: SharedDeckSummary) => void;
}) {
    const t = useTranslations('vocabulary.discover');
    return (
        <DeckTile
            deck={deck}
            heading={heading}
            look={shelfLook(deck)}
            saved={!!deck.savedDeckId}
            open={
                deck.savedDeckId
                    ? `/decks/${deck.savedDeckId}`
                    : () => onPreview(deck)
            }
        >
            {t('words', { count: deck.itemCount })}
        </DeckTile>
    );
}

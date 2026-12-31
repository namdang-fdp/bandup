'use client';

import {
    Check,
    ChevronLeft,
    ChevronRight,
    Ellipsis,
    Minus,
    Pencil,
    Plus,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { memo, useState, type ReactNode } from 'react';
import { OpenPage } from '@/components/open-page';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    deleteCard,
    type Deck,
    type Direction,
    type VocabCard,
} from '../api/decks';
import { useAnswerQueue, type AnswerQueue } from '../hooks/use-answer-queue';
import { useDeckSteps } from '../hooks/use-deck-reviews';
import { useDeck, useDeckAction, useStudied } from '../hooks/use-decks';
import { useSource } from '../hooks/use-source';
import { directionQuery, useDirection } from '../hooks/use-direction';
import { useToast } from '../hooks/use-toast';
import {
    directions,
    isKnown,
    roundSize,
    statusOf,
    type Status,
} from '../utils/progress';
import { CardDialog } from './card-dialog';
import { DeckMenu } from './deck-menu';
import { DeleteDialog } from './delete-dialog';
import { FlipCard } from './flip-card';
import { ModeTiles } from './mode-tiles';
import { QueueNotice } from './queue-notice';
import { SpeakButton } from './speak-button';

type Slot = {
    /** The way to what the words come from. */
    reading?: (link: NonNullable<Deck['reading']>) => ReactNode;
};

/** One deck: a look at its cards, the ways to study it, and every card with its progress. */
export function DeckPage({ id, reading }: { id: string } & Slot) {
    const t = useTranslations('vocabulary');
    const queue = useAnswerQueue();
    const deck = useDeck(id);
    return (
        <OpenPage query={deck} back={{ href: '/decks', text: t('title') }}>
            {(data) => <Content deck={data} queue={queue} reading={reading} />}
        </OpenPage>
    );
}

function Content({
    deck,
    queue,
    reading,
}: { deck: Deck; queue: AnswerQueue } & Slot) {
    const t = useTranslations('vocabulary');
    const router = useRouter();
    const direction = useDirection();
    const { items } = useStudied(deck, queue.pending);
    const count = items.length;
    const from = useSource(deck.source);
    const add = (
        <Button variant={count ? 'secondary' : 'default'} asChild>
            <Link href={`/decks/${deck.id}/add`}>
                <Plus />
                {t('deck.add')}
            </Link>
        </Button>
    );
    return (
        <Workspace
            title={deck.title}
            description={[
                t('counts', { count, known: items.filter(isKnown).length }),
                from,
                deck.visibility === 'PUBLIC' && t('share.on'),
                deck.inReview && t('share.waits'),
            ]
                .filter(Boolean)
                .join(' · ')}
            back={{ href: '/decks', text: t('title') }}
            actions={
                <DeckMenu
                    deck={deck}
                    count={count}
                    queue={queue}
                    onDeleted={() => router.replace('/decks')}
                />
            }
        >
            {deck.description && (
                <p className="text-muted-foreground max-w-[70ch] break-words whitespace-pre-line">
                    {deck.description}
                </p>
            )}
            {deck.reading && reading?.(deck.reading)}
            <Refused id={deck.id} />
            <QueueNotice queue={queue} />
            {count ? (
                <>
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
                        <Preview cards={items} direction={direction} />
                        <section className="grid grid-cols-[minmax(0,1fr)] content-start gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="font-sans text-lg font-extrabold">
                                    {t('deck.study', {
                                        count: Math.min(count, roundSize),
                                    })}
                                </h2>
                                <Segments
                                    className="max-sm:[&>button]:px-1.5 max-sm:[&>button]:text-[0.8125rem]"
                                    label={t('direction.label')}
                                    value={direction}
                                    items={directions.map((value) => ({
                                        value,
                                        text: t(`direction.${value}`),
                                    }))}
                                    onChange={(next) =>
                                        router.replace(
                                            `/decks/${deck.id}${directionQuery(next)}`,
                                            { scroll: false },
                                        )
                                    }
                                />
                            </div>
                            <ModeTiles deck={deck} direction={direction} />
                        </section>
                    </div>
                    <Cards deckId={deck.id} cards={items} add={add} />
                </>
            ) : (
                <Card className="enter items-center gap-4 px-6 py-14 text-center">
                    <Image
                        src="/bu-writing.svg"
                        width={150}
                        height={150}
                        alt=""
                    />
                    <h2 className="text-2xl">{t('deck.emptyTitle')}</h2>
                    <p className="text-muted-foreground text-pretty">
                        {t('deck.emptyText')}
                    </p>
                    {add}
                </Card>
            )}
        </Workspace>
    );
}

/** Why a reviewer did not share the deck, or took it down, until its owner sends it again. */
function Refused({ id }: { id: string }) {
    const t = useTranslations('vocabulary.share');
    const last = useDeckSteps(id).data?.at(-1);
    if (last?.action !== 'REQUEST_CHANGES' && last?.action !== 'ARCHIVE')
        return null;
    // An owner who stops sharing leaves no note.
    if (!last.note) return null;
    return (
        <div className="bg-warning-soft grid gap-1 rounded-2xl px-4 py-3">
            <p className="font-extrabold">{t(last.action)}</p>
            <p className="break-words whitespace-pre-line">{last.note}</p>
        </div>
    );
}

/** Only a look: nothing here is graded or sent. */
function Preview({
    cards,
    direction,
}: {
    cards: VocabCard[];
    direction: Direction;
}) {
    const t = useTranslations('vocabulary.deck');
    const [place, go] = useState(0);
    // The last card may just have been deleted.
    const index = Math.min(place, cards.length - 1);
    return (
        <section
            aria-label={t('preview')}
            className="grid min-w-0 grid-rows-[1fr_auto] gap-3"
        >
            <Turning
                key={`${cards[index].id}.${direction}`}
                card={cards[index]}
                direction={direction}
            />
            <div className="flex items-center justify-center gap-4">
                <Button
                    variant="outline"
                    size="icon"
                    disabled={!index}
                    aria-label={t('previous')}
                    onClick={() => go(index - 1)}
                >
                    <ChevronLeft />
                </Button>
                <span
                    aria-live="polite"
                    className="min-w-16 text-center font-bold tabular-nums"
                >
                    {index + 1} / {cards.length}
                </span>
                <Button
                    variant="outline"
                    size="icon"
                    disabled={index === cards.length - 1}
                    aria-label={t('next')}
                    onClick={() => go(index + 1)}
                >
                    <ChevronRight />
                </Button>
            </div>
        </section>
    );
}

function Turning(props: { card: VocabCard; direction: Direction }) {
    const [flipped, flip] = useState(false);
    return (
        <FlipCard
            {...props}
            flipped={flipped}
            onFlip={() => flip(!flipped)}
            className="animate-in fade-in min-h-64 duration-150 motion-reduce:animate-none"
        />
    );
}

const columns =
    'md:grid md:grid-cols-[minmax(0,1fr)_8rem_8rem_2.75rem] md:items-center md:gap-3';

function Cards({
    deckId,
    cards,
    add,
}: {
    deckId: string;
    cards: VocabCard[];
    add: React.ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const toast = useToast();
    const [open, setOpen] = useState<{
        card: VocabCard;
        to: 'edit' | 'delete';
    } | null>(null);
    const remove = useDeckAction((id: string) => deleteCard(deckId, id));
    const close = () => {
        setOpen(null);
        remove.reset();
    };
    return (
        <Card className="gap-2 px-5 py-5 md:px-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-sans text-lg font-extrabold">
                    {t('deck.cards')}
                </h2>
                {add}
            </div>
            <div
                aria-hidden
                className={cn(
                    columns,
                    'text-muted-foreground hidden border-b pb-2 text-sm font-semibold',
                )}
            >
                <span />
                {directions.map((direction) => (
                    <span key={direction}>{t(`direction.${direction}`)}</span>
                ))}
            </div>
            <ul className="divide-y">
                {cards.map((card) => (
                    <Row key={card.id} card={card} onOpen={setOpen} />
                ))}
            </ul>
            {open?.to === 'edit' && (
                <CardDialog deckId={deckId} card={open.card} onClose={close} />
            )}
            {open?.to === 'delete' && (
                <DeleteDialog
                    title={t('delete.cardTitle')}
                    text={t('delete.cardText', { term: open.card.term })}
                    action={remove}
                    onClose={close}
                    onConfirm={() =>
                        remove.mutate(open.card.id, {
                            onSuccess: () => {
                                toast.success('cardDeleted');
                                close();
                            },
                        })
                    }
                />
            )}
        </Card>
    );
}

const looks: Record<Status, { icon: typeof Check; className: string }> = {
    known: { icon: Check, className: 'text-success' },
    forgotten: { icon: RotateCcw, className: 'text-destructive' },
    new: { icon: Minus, className: 'text-muted-foreground' },
};

/** Rows out of sight are not laid out, so a deck of 500 cards opens quickly. */
const Row = memo(function Row({
    card,
    onOpen,
}: {
    card: VocabCard;
    onOpen: (open: { card: VocabCard; to: 'edit' | 'delete' }) => void;
}) {
    const t = useTranslations('vocabulary');
    return (
        <li
            className={cn(
                columns,
                'relative py-3 [contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]',
            )}
        >
            <div className="min-w-0 pr-12 md:pr-0">
                <p className="break-words">
                    <span lang="en" className="font-extrabold">
                        {card.term}
                    </span>{' '}
                    {card.ipa && (
                        <span className="text-muted-foreground text-sm">
                            {card.ipa}
                        </span>
                    )}
                    <SpeakButton
                        text={card.term}
                        sound={card.sound}
                        className="-my-2 ml-1"
                    />
                </p>
                <p className="text-muted-foreground line-clamp-3 break-words">
                    {card.meaningVi}
                </p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 md:contents">
                {directions.map((direction) => {
                    const status = statusOf(card, direction);
                    const { icon: Icon, className } = looks[status];
                    return (
                        <p
                            key={direction}
                            className="flex items-center gap-1.5 text-sm font-bold"
                        >
                            <span className="text-muted-foreground font-semibold md:sr-only">
                                {t(`direction.${direction}`)}:
                            </span>
                            <span
                                className={cn(
                                    'flex items-center gap-1.5',
                                    className,
                                )}
                            >
                                <Icon aria-hidden className="size-4" />
                                {t(`status.${status}`)}
                            </span>
                        </p>
                    );
                })}
            </div>
            <div className="absolute top-2 right-0 md:static">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('deck.cardActions', {
                                term: card.term,
                            })}
                        >
                            <Ellipsis />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem
                            onSelect={() => onOpen({ card, to: 'edit' })}
                        >
                            <Pencil />
                            {t('deck.edit')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => onOpen({ card, to: 'delete' })}
                        >
                            <Trash2 />
                            {t('deck.delete')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </li>
    );
});

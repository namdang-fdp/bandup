import { Ellipsis, Pencil, Share2, Trash2, Undo2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { submitDeck, withdrawDeck } from '../api/deck-reviews';
import { deleteDeck, unshareDeck, type Deck } from '../api/decks';
import type { AnswerQueue } from '../hooks/use-answer-queue';
import { decksKey, useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { DeckDialog } from './deck-dialog';
import { DeleteDialog } from './delete-dialog';

/** The ways a deck comes to everybody and goes from them again. */
const sharing = {
    start: { act: submitDeck, icon: Share2, done: 'deckSubmitted' },
    again: { act: submitDeck, icon: Share2, done: 'deckSubmitted' },
    withdraw: { act: withdrawDeck, icon: Undo2, done: 'deckWithdrawn' },
    stop: { act: unshareDeck, icon: X, done: 'deckUnshared' },
} as const;

/** Renames, shares or deletes a deck, from the list and from its own page. */
export function DeckMenu({
    deck,
    count,
    queue,
    onDeleted,
}: {
    deck: Pick<
        Deck,
        | 'id'
        | 'title'
        | 'description'
        | 'topic'
        | 'visibility'
        | 'inReview'
        | 'coverUrl'
    >;
    count: number;
    queue: AnswerQueue;
    onDeleted?: () => void;
}) {
    const t = useTranslations('vocabulary');
    const toast = useToast();
    const [open, setOpen] = useState<
        'edit' | 'delete' | keyof typeof sharing | null
    >(null);
    // Only the list is read again: the page of the deck would find nothing.
    const remove = useDeckAction(() => deleteDeck(deck.id), decksKey);
    const shared = deck.visibility === 'PUBLIC';
    const ways: (keyof typeof sharing)[] = [
        ...(deck.inReview
            ? (['withdraw'] as const)
            : count
              ? [shared ? ('again' as const) : ('start' as const)]
              : []),
        ...(shared ? (['stop'] as const) : []),
    ];
    const share = useDeckAction((way: keyof typeof sharing) =>
        sharing[way].act(deck.id),
    );
    const close = () => setOpen(null);
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('list.actions', { title: deck.title })}
                    >
                        <Ellipsis />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setOpen('edit')}>
                        <Pencil />
                        {t('list.edit')}
                    </DropdownMenuItem>
                    {ways.map((way) => {
                        const Icon = sharing[way].icon;
                        return (
                            <DropdownMenuItem
                                key={way}
                                onSelect={() => {
                                    share.reset();
                                    setOpen(way);
                                }}
                            >
                                <Icon />
                                {t(`share.${way}`)}
                            </DropdownMenuItem>
                        );
                    })}
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => {
                            remove.reset();
                            setOpen('delete');
                        }}
                    >
                        <Trash2 />
                        {t('list.delete')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {open === 'edit' && (
                <DeckDialog
                    deck={deck}
                    onClose={close}
                    onSaved={() => {
                        toast.success('deckSaved');
                        close();
                    }}
                />
            )}
            {open && open in sharing && (
                <DeleteDialog
                    title={t(`share.${open as 'start'}Title`, {
                        title: deck.title,
                    })}
                    text={t(`share.${open as 'start'}Text`)}
                    action={share}
                    confirm={{
                        text: t(`share.${open as 'start'}`),
                        busy: t('share.busy'),
                    }}
                    onClose={close}
                    onConfirm={() =>
                        share.mutate(open as keyof typeof sharing, {
                            onSuccess: () => {
                                toast.success(
                                    sharing[open as keyof typeof sharing].done,
                                );
                                close();
                            },
                        })
                    }
                />
            )}
            {open === 'delete' && (
                <DeleteDialog
                    title={t('delete.deckTitle')}
                    text={t('delete.deckText', { title: deck.title, count })}
                    action={remove}
                    onClose={close}
                    onConfirm={() =>
                        remove.mutate(undefined, {
                            onSuccess: () => {
                                queue.drop(deck.id);
                                toast.success('deckDeleted');
                                close();
                                onDeleted?.();
                            },
                        })
                    }
                />
            )}
        </>
    );
}

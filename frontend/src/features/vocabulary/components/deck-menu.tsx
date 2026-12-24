import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { deleteDeck, type Deck } from '../api/decks';
import type { AnswerQueue } from '../hooks/use-answer-queue';
import { decksKey, useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { DeckDialog } from './deck-dialog';
import { DeleteDialog } from './delete-dialog';

/** Renames or deletes a deck, from the list and from its own page. */
export function DeckMenu({
    deck,
    count,
    queue,
    onDeleted,
}: {
    deck: Pick<Deck, 'id' | 'title' | 'description'>;
    count: number;
    queue: AnswerQueue;
    onDeleted?: () => void;
}) {
    const t = useTranslations('vocabulary');
    const toast = useToast();
    const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
    // Only the list is read again: the page of the deck would find nothing.
    const remove = useDeckAction(() => deleteDeck(deck.id), decksKey);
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

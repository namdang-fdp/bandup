import { Ellipsis, Pencil, Share2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { deleteDeck, shareDeck, unshareDeck, type Deck } from '../api/decks';
import type { AnswerQueue } from '../hooks/use-answer-queue';
import { decksKey, useDeckAction, useMayPublish } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { DeckDialog } from './deck-dialog';
import { DeleteDialog } from './delete-dialog';

/** Renames, shares or deletes a deck, from the list and from its own page. */
export function DeckMenu({
    deck,
    count,
    queue,
    onDeleted,
}: {
    deck: Pick<
        Deck,
        'id' | 'title' | 'description' | 'visibility' | 'coverUrl'
    >;
    count: number;
    queue: AnswerQueue;
    onDeleted?: () => void;
}) {
    const t = useTranslations('vocabulary');
    const toast = useToast();
    const [open, setOpen] = useState<'edit' | 'share' | 'delete' | null>(null);
    // Only the list is read again: the page of the deck would find nothing.
    const remove = useDeckAction(() => deleteDeck(deck.id), decksKey);
    const mayPublish = useMayPublish();
    const shared = deck.visibility === 'PUBLIC';
    const share = useDeckAction(() =>
        shared ? unshareDeck(deck.id) : shareDeck(deck.id),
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
                    {mayPublish && (count > 0 || shared) && (
                        <DropdownMenuItem
                            onSelect={() => {
                                share.reset();
                                setOpen('share');
                            }}
                        >
                            <Share2 />
                            {t(shared ? 'share.stop' : 'share.start')}
                        </DropdownMenuItem>
                    )}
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
            {open === 'share' && (
                <DeleteDialog
                    title={t(shared ? 'share.stopTitle' : 'share.startTitle', {
                        title: deck.title,
                    })}
                    text={t(shared ? 'share.stopText' : 'share.startText')}
                    action={share}
                    confirm={{
                        text: t(shared ? 'share.stop' : 'share.start'),
                        busy: t('share.busy'),
                    }}
                    onClose={close}
                    onConfirm={() =>
                        share.mutate(undefined, {
                            onSuccess: () => {
                                toast.success(
                                    shared ? 'deckUnshared' : 'deckShared',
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

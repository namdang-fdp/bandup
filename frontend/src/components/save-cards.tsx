'use client';

import { BookmarkPlus, Check, FolderPlus, Layers } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    useDeckNames,
    useSaveCards,
    type DeckName,
    type NewCard,
} from '@/lib/vocabulary/save-cards';

/** Puts words from another feature into a deck of the learner. */
export function SaveCards({
    items,
    newTitle,
    children,
    icon = false,
}: {
    items: NewCard[];
    /** The name of the deck that is made for who has none. */
    newTitle: string;
    /** What the button says. */
    children: ReactNode;
    /** Only a mark, beside one word. The text is for who cannot see it. */
    icon?: boolean;
}) {
    const t = useTranslations('content.saveCards');
    const message = useErrorMessage();
    const [open, setOpen] = useState(false);
    const [saved, setSaved] = useState<DeckName>();
    const decks = useDeckNames(open);
    const save = useSaveCards();
    const put = (deck?: DeckName) =>
        save.mutate({ deck, title: newTitle, items }, { onSuccess: setSaved });
    const row =
        'hover:bg-accent focus-visible:ring-ring/50 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left font-bold outline-none focus-visible:ring-[3px] disabled:opacity-50';
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                {icon ? (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="text-brand-text"
                    >
                        {saved ? (
                            <Check className="text-success size-5" />
                        ) : (
                            <BookmarkPlus className="size-5" />
                        )}
                        <span className="sr-only">{children}</span>
                    </Button>
                ) : (
                    <Button variant={saved ? 'outline' : 'default'}>
                        {saved ? <Check aria-hidden /> : <Layers aria-hidden />}
                        {children}
                    </Button>
                )}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-2">
                {saved ? (
                    <div role="status" className="grid gap-3 p-2">
                        <p className="font-bold">
                            {t('saved', {
                                count: items.length,
                                deck: saved.title,
                            })}
                        </p>
                        <Button asChild>
                            <Link href={`/decks/${saved.id}`}>{t('open')}</Link>
                        </Button>
                    </div>
                ) : (
                    <>
                        <p className="px-3 pt-2 pb-1 text-sm font-extrabold">
                            {t('choose')}
                        </p>
                        <ul className="max-h-64 overflow-y-auto">
                            {decks.isPending && (
                                <li className="p-2">
                                    <Skeleton className="h-9 rounded-xl" />
                                </li>
                            )}
                            {decks.data?.map((deck) => (
                                <li key={deck.id}>
                                    <button
                                        type="button"
                                        disabled={save.isPending}
                                        className={row}
                                        onClick={() => put(deck)}
                                    >
                                        <Layers
                                            aria-hidden
                                            className="text-muted-foreground size-4 shrink-0"
                                        />
                                        <span className="truncate">
                                            {deck.title}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <button
                            type="button"
                            disabled={save.isPending}
                            className={`${row} text-brand-text border-t`}
                            onClick={() => put()}
                        >
                            <FolderPlus
                                aria-hidden
                                className="size-4 shrink-0"
                            />
                            <span className="truncate">
                                {t('new', { title: newTitle })}
                            </span>
                        </button>
                        {(save.error || decks.error) && (
                            <div className="p-2">
                                <FormError>
                                    {message((save.error ?? decks.error)!)}
                                </FormError>
                            </div>
                        )}
                    </>
                )}
            </PopoverContent>
        </Popover>
    );
}

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { SharedDeckSummary } from '../api/decks';
import { useCopyDeck } from '../hooks/use-copy-deck';
import { useSharedDeck } from '../hooks/use-decks';
import { useSource } from '../hooks/use-source';

const previewSize = 5;

/** The first words of a deck of the library, and the way to study it. Mounted only while it is open. */
export function DeckPreview({
    deck: { id, title, itemCount },
    onClose,
}: {
    deck: SharedDeckSummary;
    onClose: () => void;
}) {
    const t = useTranslations('vocabulary.discover');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const copy = useCopyDeck(id);
    const deck = useSharedDeck(id);
    const from = useSource(deck.data?.source);
    // No DialogTrigger opens this, so the card that did is remembered here.
    const [opener] = useState(() => document.activeElement as HTMLElement);
    return (
        <Dialog open onOpenChange={() => !copy.busy && onClose()}>
            <DialogContent
                closeLabel={content('close')}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    opener.focus();
                }}
            >
                <div className="pr-10">
                    <DialogTitle className="text-2xl break-words">
                        {title}
                    </DialogTitle>
                    <DialogDescription className="font-semibold">
                        {[t('words', { count: itemCount }), from]
                            .filter(Boolean)
                            .join(' · ')}
                    </DialogDescription>
                </div>
                <ListState query={deck}>
                    {({ items }) => (
                        <ul className="divide-y">
                            {items.slice(0, previewSize).map((card) => (
                                <li
                                    key={card.id}
                                    className="grid gap-x-4 py-2 sm:grid-cols-2"
                                >
                                    <span
                                        lang="en"
                                        className="min-w-0 font-extrabold break-words"
                                    >
                                        {card.term}
                                    </span>
                                    <span
                                        lang="vi"
                                        className="min-w-0 break-words"
                                    >
                                        {card.meaningVi}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </ListState>
                <FormError>{copy.error && message(copy.error)}</FormError>
                <MorphButton
                    size="lg"
                    className="w-full"
                    phase={copy.busy ? 'busy' : 'idle'}
                    busyLabel={t('opening')}
                    onClick={copy.start}
                >
                    {t('today')}
                </MorphButton>
                <Button variant="link" className="justify-self-center" asChild>
                    <Link href={`/decks/shared/${id}`}>{t('all')}</Link>
                </Button>
            </DialogContent>
        </Dialog>
    );
}

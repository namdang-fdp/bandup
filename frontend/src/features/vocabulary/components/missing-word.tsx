import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { saveMissing, type MissingTerm } from '../api/ideas';
import { useDeckAction } from '../hooks/use-decks';

/** One word that was written in Vietnamese, to save as a card. */
export function MissingWord({ term }: { term: MissingTerm }) {
    const t = useTranslations('ideas');
    const message = useErrorMessage();
    const save = useDeckAction(saveMissing);
    const saved = useRef<HTMLAnchorElement>(null);
    const { deckId, termVi, suggestedEn } = term;
    useEffect(() => {
        // The pressed button is gone, so the keyboard goes on from what took its place.
        if (save.isSuccess) saved.current?.focus();
    }, [save.isSuccess, deckId]);
    return (
        <li className="grid gap-2 py-3">
            <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 break-words">
                    <span lang="vi" className="text-muted-foreground block">
                        {termVi}
                    </span>{' '}
                    <span lang="en" className="block font-bold">
                        {suggestedEn}
                    </span>
                </p>
                {deckId ? (
                    <Button variant="ghost" size="sm" asChild>
                        <Link
                            ref={saved}
                            href={`/decks/${deckId}`}
                            aria-label={t('openDeck', { term: suggestedEn })}
                            className="text-success"
                        >
                            <Check />
                            {t('saved')}
                        </Link>
                    </Button>
                ) : (
                    <MorphButton
                        variant="outline"
                        size="sm"
                        aria-label={t('saveTerm', { term: suggestedEn })}
                        phase={save.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                        onClick={() => save.mutate(term)}
                    >
                        {t('save')}
                    </MorphButton>
                )}
            </div>
            <FormError>{save.error && message(save.error)}</FormError>
        </li>
    );
}

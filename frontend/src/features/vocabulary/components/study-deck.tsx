'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useCopyDeck } from '../hooks/use-copy-deck';

/** Opens the learner's own deck, which is made from the shared one when there is none yet. */
export function StudyDeck({
    sharedId,
    savedId,
    label,
}: {
    sharedId: string;
    savedId: string | null;
    /** Says which deck, for who cannot see what is beside the button. */
    label: string;
}) {
    const t = useTranslations('vocabulary.discover');
    const message = useErrorMessage();
    const copy = useCopyDeck(sharedId);
    // Once it was copied the next page is on its way.
    if (savedId && !copy.busy)
        return (
            <Button asChild>
                <Link href={`/decks/${savedId}`} aria-label={label}>
                    {t('study')}
                </Link>
            </Button>
        );
    return (
        <>
            <MorphButton
                phase={copy.busy ? 'busy' : 'idle'}
                busyLabel={t('opening')}
                aria-label={label}
                onClick={copy.start}
            >
                {t('study')}
            </MorphButton>
            {copy.error && (
                <div className="basis-full">
                    <FormError>{message(copy.error)}</FormError>
                </div>
            )}
        </>
    );
}

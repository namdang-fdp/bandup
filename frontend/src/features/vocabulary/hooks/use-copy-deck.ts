import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { copySharedDeck } from '../api/decks';
import { decksKey, useDeckAction } from './use-decks';
import { useToast } from './use-toast';

/** Saves a shared deck and opens the copy. However often it is pressed, it makes one. */
export function useCopyDeck(id: string) {
    const router = useRouter();
    const toast = useToast();
    const copy = useDeckAction(() => copySharedDeck(id), decksKey);
    // A second press can come before the first has changed anything on screen.
    const sent = useRef(false);
    return {
        error: copy.error,
        // The next page is still loading after the copy exists.
        busy: copy.isPending || copy.isSuccess,
        start() {
            if (sent.current) return;
            sent.current = true;
            copy.mutate(undefined, {
                onSuccess: (mine) => {
                    toast.success('deckCopied');
                    router.push(`/decks/${mine.id}`);
                },
                onError: () => {
                    sent.current = false;
                },
            });
        },
    };
}

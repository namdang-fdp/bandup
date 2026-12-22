import { useMemo, useSyncExternalStore } from 'react';
import type { DeckCard } from '@/lib/service/flashcard/type';

const subscribe = () => () => {};

export function parseDeck(raw: string | null): DeckCard | null {
    if (!raw) return null;
    try {
        const deck = JSON.parse(raw);
        return Array.isArray(deck?.cards) ? deck : null;
    } catch {
        return null;
    }
}

/** Reads the deck the flashcard list saved in this browser. The server always gets null. */
export function useStoredDeck(id: string): DeckCard | null {
    // Keep the first value read: opening another tab clears every stored deck.
    const read = useMemo(() => {
        let raw: string | null = null;
        return () => (raw ??= localStorage.getItem(`deck:${id}`));
    }, [id]);
    const raw = useSyncExternalStore(subscribe, read, () => null);
    return useMemo(() => parseDeck(raw), [raw]);
}

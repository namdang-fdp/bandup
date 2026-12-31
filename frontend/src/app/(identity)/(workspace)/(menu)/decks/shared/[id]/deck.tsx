'use client';

import { DeckReading } from '@/features/practice/components/deck-reading';
import { SharedDeck } from '@/features/vocabulary/components/shared-deck';

/** The deck, with the way to the part of a test its words come from. */
export function Deck({ id }: { id: string }) {
    return (
        <SharedDeck
            id={id}
            reading={(link) => <DeckReading reading={link} />}
        />
    );
}

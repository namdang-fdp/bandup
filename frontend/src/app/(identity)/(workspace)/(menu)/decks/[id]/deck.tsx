'use client';

import { DeckReading } from '@/features/practice/components/deck-reading';
import { DeckPage } from '@/features/vocabulary/components/deck-page';

/** The deck, with the way to the part of a test its words come from. */
export function Deck({ id }: { id: string }) {
    return (
        <DeckPage id={id} reading={(link) => <DeckReading reading={link} />} />
    );
}

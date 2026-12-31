'use client';

import { AttemptWords } from '@/features/practice/components/attempt-words';
import { StudyDeck } from '@/features/vocabulary/components/study-deck';

/** The words of a result, with the button that opens a deck of the learner. */
export const wordsOf = (id: string) =>
    function Words(title: string) {
        return (
            <AttemptWords
                id={id}
                title={title}
                study={(deck, label) => (
                    <StudyDeck
                        sharedId={deck.deckId}
                        savedId={deck.savedDeckId}
                        label={label}
                    />
                )}
            />
        );
    };

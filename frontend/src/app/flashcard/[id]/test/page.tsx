'use client';

import React from 'react';
import { useState } from 'react';
import { TestStartDialog } from '@/components/test-start-dialog';
import { TestInterface } from '@/components/test-interface';
import { useStoredDeck } from '@/hooks/use-stored-deck';
import { DeckCard } from '@/lib/service/flashcard';
import { useParams, useRouter } from 'next/navigation';
import { MissingDeck } from '../../missing-deck';

export default function TestPage() {
    const { id } = useParams<{ id: string }>();
    const deckCard = useStoredDeck(id);
    const [hasStarted, setHasStarted] = useState(false);
    const [deck, setDeck] = useState<DeckCard | null>(null);
    const router = useRouter();

    const handleStart = () => {
        setHasStarted(true);
        setDeck(deckCard);
    };

    const handleComplete = () => {
        setDeck(null);
        router.push(`/flashcard/${id}`);
    };

    if (!deckCard) return <MissingDeck />;

    return (
        <div className="bg-background min-h-screen">
            {!hasStarted && (
                <TestStartDialog
                    onStart={handleStart}
                    questionCount={deckCard.cards.length}
                />
            )}
            {hasStarted && deck && (
                <TestInterface
                    deck={deck}
                    onComplete={handleComplete}
                    title={deck.title}
                />
            )}
        </div>
    );
}

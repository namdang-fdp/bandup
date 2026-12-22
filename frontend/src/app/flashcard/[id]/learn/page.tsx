'use client';

import { LearnModeDialog } from '@/components/learn-mode-dialog';
import { QuizInterface } from '@/components/quiz-interface';
import { useStoredDeck } from '@/hooks/use-stored-deck';
import { DeckCard } from '@/lib/service/flashcard';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { MissingDeck } from '../../missing-deck';

export default function FlashCardTestPage() {
    const router = useRouter();
    const { id } = useParams<{ id: string }>();
    const deckCard = useStoredDeck(id);
    const [learnMode, setLearnMode] = useState<'fast' | 'all' | null>(null);
    const [deck, setDeck] = useState<DeckCard | null>(null);

    const handleModeSelect = (mode: 'fast' | 'all') => {
        setLearnMode(mode);
        setDeck(deckCard);
    };

    const handleComplete = () => {
        setLearnMode(null);
        setDeck(null);
        router.push(`/flashcard/${id}`);
    };

    if (!deckCard) return <MissingDeck />;

    return (
        <div className="bg-background mt-20 min-h-screen dark:bg-[#0a092d]">
            <div className="bg-white dark:bg-[#0a092d]">
                <div className="mx-auto max-w-7xl px-6 py-6">
                    {!learnMode && (
                        <LearnModeDialog onModeSelect={handleModeSelect} />
                    )}
                    {learnMode && deck && (
                        <QuizInterface
                            deck={deck}
                            mode={learnMode}
                            onComplete={handleComplete}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

'use client';

import DeckForm from '../../new/deck-form';
import { MissingDeck } from '../../missing-deck';
import { useStoredDeck } from '@/hooks/use-stored-deck';
import type { CreateDeckFormValues, DeckCard } from '@/lib/service/flashcard';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';

export default function UpdateDeckPage() {
    const { id } = useParams<{ id: string }>();
    const deck = useStoredDeck(id) as (DeckCard & { password?: string }) | null;

    const initialValues: Partial<CreateDeckFormValues> & { id?: string } =
        useMemo(
            () => ({
                id,
                title: deck?.title ?? '',
                description: deck?.description ?? '',
                public: deck?.public ?? true,
                password: deck?.password ?? '',
                cards: deck?.cards ?? [{ front: '', back: '' }],
            }),
            [deck, id],
        );

    if (!deck) return <MissingDeck />;

    return (
        <div className="mx-auto mt-14 p-8">
            <DeckForm
                mode="update"
                initialValues={initialValues}
                submitText="Save changes"
            />
        </div>
    );
}

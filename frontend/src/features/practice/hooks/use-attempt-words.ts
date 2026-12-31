import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
    addWords,
    getWords,
    listReturns,
    saveMeaning,
    type AttemptWords,
} from '../api/attempts';

/** Under the words of the learner, so that a change to a deck reads them again. */
const wordsKey = (id: string) => ['vocabulary', 'attempt', id];
const patience = 60_000;

const waits = (words?: AttemptWords) =>
    !!words?.saved.some(({ status }) => status === 'WAITING');

/** Asks again while meanings are on their way, for a minute at most. */
export function useAttemptWords(id: string) {
    const [late, setLate] = useState(false);
    const query = useQuery({
        queryKey: wordsKey(id),
        queryFn: () => getWords(id),
        refetchInterval: ({ state }) =>
            waits(state.data) && !late ? 2_500 : false,
    });
    const waiting = waits(query.data);
    useEffect(() => {
        if (!waiting) return;
        const timer = setTimeout(() => setLate(true), patience);
        return () => clearTimeout(timer);
    }, [waiting]);
    return { words: query.data, late };
}

function useWordAction<Input, Output>(
    action: (input: Input) => Promise<Output>,
    put: (now: AttemptWords, output: Output) => AttemptWords,
    id: string,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        // Offline it has to say so, instead of waiting without a word.
        networkMode: 'always',
        onSuccess: (output) => {
            queries.setQueryData<AttemptWords>(
                wordsKey(id),
                (now) => now && put(now, output),
            );
            void queries.invalidateQueries({ queryKey: ['vocabulary'] });
        },
    });
}

/** Adds one card of the deck of a part, or without one the words of an old attempt. */
export const useAddWords = (id: string) =>
    useWordAction(
        (cardId: string | undefined) => addWords(id, cardId),
        (_, words) => words,
        id,
    );

export const useSaveMeaning = (id: string) =>
    useWordAction(
        ({
            word,
            ...meaning
        }: { word: string } & Parameters<typeof saveMeaning>[1]) =>
            saveMeaning(word, meaning),
        (now, saved) => ({
            ...now,
            saved: now.saved.map((one) => (one.id === saved.id ? saved : one)),
        }),
        id,
    );

/** Changes with the words that are known, so it is read again with them. */
export const useReturns = () =>
    useQuery({ queryKey: ['vocabulary', 'returns'], queryFn: listReturns });

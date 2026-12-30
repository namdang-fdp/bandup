import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { Storage } from 'expo-sqlite/kv-store';
import {
    createContext,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { useTranslations } from 'use-intl';
import { toast } from '~/components/toast';
import { useStore } from '~/lib/store';
import { createAnswerQueue, type AnswerQueue as Queue } from './answer-queue';
import { sendAnswers, type Deck, type VocabCard } from './api';
import { deckKey, decksKey, reviewsKey, vocabularyKey } from './keys';

const Context = createContext<Queue | null>(null);

/** Puts the new progress on screen before the answers leave the queue. */
function arrived(queries: QueryClient, deckId: string, cards: VocabCard[]) {
    const queryKey = deckKey(deckId);
    // A read that started earlier may not know these answers.
    const cancelled = queries.cancelQueries({ queryKey });
    if (queries.getQueryData(queryKey)) {
        const changed = new Map(cards.map((card) => [card.id, card]));
        queries.setQueryData<Deck>(
            queryKey,
            (deck) =>
                deck && {
                    ...deck,
                    items: deck.items.map(
                        (card) => changed.get(card.id) ?? card,
                    ),
                },
        );
    } else {
        void cancelled.then(() => queries.invalidateQueries({ queryKey }));
    }
    void queries.invalidateQueries({ queryKey: decksKey });
    void queries.invalidateQueries({ queryKey: reviewsKey });
}

/** One queue for as long as this learner is signed in. */
export function AnswerQueueProvider({
    userId,
    children,
}: {
    userId: string;
    children: ReactNode;
}) {
    const queries = useQueryClient();
    const t = useTranslations('vocabulary.toast');
    const tellGone = useRef(() => {});
    useEffect(() => {
        tellGone.current = () =>
            toast({
                title: t('deckGone.title'),
                text: t('deckGone.text'),
                failed: true,
            });
    });
    const [queue, setQueue] = useState<Queue | null>(null);
    useEffect(() => {
        const queue = createAnswerQueue({
            userId,
            storage: {
                keys: () => Storage.getAllKeysSync(),
                get: (key) => Storage.getItemSync(key),
                set: (key, value) => Storage.setItemSync(key, value),
                remove: (key) => void Storage.removeItemSync(key),
            },
            send: sendAnswers,
            uuid: randomUUID,
            onArrived: (deckId, cards) => arrived(queries, deckId, cards),
            onDeckChanged: (deckId) =>
                void queries.invalidateQueries({ queryKey: deckKey(deckId) }),
            onDeckGone: () => {
                tellGone.current();
                void queries.invalidateQueries({ queryKey: vocabularyKey });
            },
        });
        setQueue(queue);
        // What the last visit could not send.
        void queue.flush();
        const listener = AppState.addEventListener('change', (state) => {
            // Back in the app counts as asking again. Leaving it may be the last chance to send.
            if (state === 'active') void queue.resume();
            else if (state === 'background') void queue.flush();
        });
        return () => {
            listener.remove();
            queue.close();
        };
    }, [userId, queries]);
    return queue && <Context value={queue}>{children}</Context>;
}

/** The queue with what it holds now. */
export function useAnswerQueue() {
    const queue = useContext(Context);
    if (!queue) throw new Error('Outside of AnswerQueueProvider');
    return { ...queue, ...useStore(queue.store) };
}
export type AnswerQueue = ReturnType<typeof useAnswerQueue>;

/** However the learner leaves the page, what they answered there is on its way. */
export function useSendOnLeave({ flush }: AnswerQueue) {
    const send = useEffectEvent(flush);
    useEffect(() => () => void send(), []);
}

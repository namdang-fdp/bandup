import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { sendAnswers, type Answer, type Deck } from '../api/decks';
import { answerStore, type PendingAnswer } from '../utils/answer-store';
import { deckKey, decksKey } from './use-decks';
import { reviewsKey } from './use-reviews';
import { useToast } from './use-toast';

export type QueueState =
    /** The server has everything. */
    | 'saved'
    /** Kept here, and sent in a moment. */
    | 'waiting'
    | 'saving'
    | 'offline'
    /** The server is down. Tried again later. */
    | 'failed'
    /** The server does not take these. Tried again only when asked to. */
    | 'refused';

/** What a screen knows about an answer. The queue adds the rest. */
export type NewAnswer = Omit<Answer, 'answerId' | 'answeredAt'> & {
    answeredAt?: string;
};

const batchSize = 100;
const sendAfterMs = 10_000;
const retryAfterMs = 15_000;

/** One tab at a time, so answers arrive in the order they were given. */
const alone = async (name: string, run: () => Promise<void>) =>
    navigator.locks ? navigator.locks.request(name, run) : run();

/**
 * Keeps every answer in this browser until the server has it. Each page about decks uses it once,
 * so opening any of them also sends what an earlier visit left behind, for all decks.
 */
export function useAnswerQueue() {
    const userId = useAccount().session.id;
    const queries = useQueryClient();
    const { error: warn } = useToast();
    const tell = useRef(warn);
    useEffect(() => {
        tell.current = warn;
    });
    const store = answerStore(userId);
    const pending = useSyncExternalStore(
        useCallback(
            (listener) =>
                store.subscribe((change) => {
                    // Another tab has sent it, so what this one read before is old.
                    if (change?.removed)
                        void queries.invalidateQueries({
                            queryKey: deckKey(change.deckId),
                        });
                    listener();
                }),
            [store, queries],
        ),
        store.read,
    );
    const { mutateAsync } = useMutation({
        mutationFn: ({ deckId, batch }: Batch) =>
            sendAnswers(
                deckId,
                batch.map(({ answer }) => answer),
            ),
        // Offline it has to fail. The default waits, and holds the lock meanwhile.
        networkMode: 'always',
    });
    const [last, setLast] = useState<{ state: QueueState; error?: unknown }>({
        state: 'waiting',
    });
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    /** No sending before this time, after a failure that may pass. */
    const earliest = useRef(0);
    /** Decks whose answers the server refused. Sending the same again would not help. */
    const refused = useRef(new Map<string, unknown>());
    /** The last try was denied. */
    const denied = useRef(false);
    const turn = useRef(Promise.resolve());
    const here = useRef(false);

    const send = useCallback((): Promise<void> => {
        clearTimeout(timer.current);
        timer.current = undefined;

        /** Puts the new progress on screen before the answers leave the store. */
        function arrived({ deckId, batch }: Batch, cards: Deck['items']) {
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
                void cancelled.then(() =>
                    queries.invalidateQueries({ queryKey }),
                );
            }
            void queries.invalidateQueries({ queryKey: decksKey });
            void queries.invalidateQueries({ queryKey: reviewsKey });
            store.remove(batch);
        }
        /** Drops what is about these cards. False when that changed nothing. */
        function forget(deckId: string, details: unknown) {
            const ids = (details as { itemIds?: string[] } | undefined)
                ?.itemIds;
            const gone = new Set(Array.isArray(ids) ? ids : []);
            const own = store.read().filter((item) => item.deckId === deckId);
            const lost = own.filter(({ answer }) => gone.has(answer.itemId));
            // Only the card that was picked by mistake is gone: the answer itself still counts.
            const mistaken = own.filter(
                (item) =>
                    !lost.includes(item) &&
                    gone.has(item.answer.confusedItemId ?? ''),
            );
            for (const item of mistaken)
                store.replace({
                    ...item,
                    answer: { ...item.answer, confusedItemId: undefined },
                });
            store.remove(lost);
            return lost.length + mistaken.length > 0;
        }
        /** True when it makes sense to go on at once. */
        function failed({ deckId }: Batch, error: unknown) {
            const { status, code, details, retryAfter } =
                error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN');
            if (code === 'CARDS_GONE' && forget(deckId, details)) {
                void queries.invalidateQueries({ queryKey: deckKey(deckId) });
                return true;
            }
            if (status === 404) {
                store.remove(
                    store.read().filter((item) => item.deckId === deckId),
                );
                tell.current('deckGone');
                void queries.invalidateQueries({ queryKey: ['vocabulary'] });
                return true;
            }
            if (status === 401) {
                // The session gate takes over, and the answers stay for next time.
                setLast({ state: 'waiting', error });
                return false;
            }
            if (status === null || status === 429 || status >= 500) {
                const wait = retryAfter ? retryAfter * 1000 : retryAfterMs;
                earliest.current = Date.now() + wait;
                if (here.current)
                    timer.current = setTimeout(() => void send(), wait);
                setLast({
                    state:
                        status === null
                            ? 'offline'
                            : status === 429
                              ? 'waiting'
                              : 'failed',
                    error,
                });
                return false;
            }
            // Every reply of Spring changes the XSRF token, so a request that leaves at that very
            // moment carries an old one and is denied. The next one is not.
            denied.current = status === 403 && !denied.current;
            if (!denied.current) refused.current.set(deckId, error);
            return true;
        }
        async function run() {
            for (;;) {
                // Read only now: another tab may have sent some while this one waited.
                const open = store
                    .read()
                    .filter(({ deckId }) => !refused.current.has(deckId));
                if (!open.length) break;
                const { deckId } = open[0];
                const batch = {
                    deckId,
                    batch: open
                        .filter((item) => item.deckId === deckId)
                        .slice(0, batchSize),
                };
                setLast({ state: 'saving' });
                try {
                    const cards = await mutateAsync(batch);
                    earliest.current = 0;
                    denied.current = false;
                    arrived(batch, cards);
                } catch (error) {
                    if (!failed(batch, error)) return;
                }
            }
            const stuck = store
                .read()
                .find(({ deckId }) => refused.current.has(deckId));
            setLast(
                stuck
                    ? {
                          state: 'refused',
                          error: refused.current.get(stuck.deckId),
                      }
                    : { state: 'waiting' },
            );
        }
        turn.current = turn.current.then(() =>
            alone(`bandup.review.${userId}`, run),
        );
        return turn.current;
    }, [store, queries, mutateAsync, userId]);

    const schedule = useCallback(
        (ms: number) => {
            if (timer.current) return;
            timer.current = setTimeout(
                () => void send(),
                Math.max(ms, earliest.current - Date.now()),
            );
        },
        [send],
    );

    useEffect(() => {
        here.current = true;
        const leave = () => {
            if (store.read().length) void send();
        };
        const unsubscribe = store.subscribe((change) => {
            // The tab that wrote it sends it, unless it was closed first.
            if (change && !change.removed) schedule(retryAfterMs);
        });
        const onOnline = () => {
            earliest.current = 0;
            leave();
        };
        const onHide = () => {
            if (document.visibilityState === 'hidden') leave();
        };
        const onClose = (event: BeforeUnloadEvent) => {
            if (!store.durable) event.preventDefault();
        };
        window.addEventListener('online', onOnline);
        window.addEventListener('beforeunload', onClose);
        document.addEventListener('visibilitychange', onHide);
        // What the last visit could not send.
        leave();
        return () => {
            here.current = false;
            unsubscribe();
            window.removeEventListener('online', onOnline);
            window.removeEventListener('beforeunload', onClose);
            document.removeEventListener('visibilitychange', onHide);
            clearTimeout(timer.current);
            timer.current = undefined;
            leave();
        };
    }, [store, send, schedule]);

    function add(deckId: string, answers: NewAnswer[]) {
        store.add(
            deckId,
            answers.map((answer) => ({
                answeredAt: new Date().toISOString(),
                ...answer,
                // The server refuses these two, and a cut emoji leaves half a character.
                typedAnswer: answer.typedAnswer
                    ?.replaceAll('\0', '')
                    .toWellFormed(),
                answerId: crypto.randomUUID(),
            })),
        );
        schedule(sendAfterMs);
    }
    /** Forgets the answers of a deck that is being deleted. */
    function drop(deckId: string) {
        store.remove(store.read().filter((item) => item.deckId === deckId));
    }
    /** Sends everything now instead of in a few seconds. */
    function flush() {
        if (store.read().length) void send();
    }
    /** Tries again what failed or was refused. */
    function retry() {
        refused.current.clear();
        earliest.current = 0;
        flush();
    }
    const state: QueueState = pending.length ? last.state : 'saved';
    return {
        pending,
        state,
        error: last.error,
        /** False when this browser keeps nothing, so closing the page loses what was not sent. */
        durable: store.durable,
        add,
        drop,
        flush,
        retry,
    };
}

type Batch = { deckId: string; batch: PendingAnswer[] };
export type AnswerQueue = ReturnType<typeof useAnswerQueue>;

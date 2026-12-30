import { ApiError } from '../../../../frontend/src/lib/api/errors';
import { createStore } from '~/lib/store';
import { storable } from '~/lib/text';
import type { Answer, VocabCard } from './api';

/** An answer the server may not have yet. */
export type PendingAnswer = {
    key: string;
    deckId: string;
    /** Answers count in this order. */
    order: number;
    answer: Answer;
};
/** What a screen knows about an answer. The queue adds the rest. */
export type NewAnswer = Omit<Answer, 'answerId' | 'answeredAt'>;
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

export type KeyValue = {
    keys(): string[];
    get(key: string): string | null;
    set(key: string, value: string): void;
    remove(key: string): void;
};

const batchSize = 100;
const sendAfterMs = 10_000;
const retryAfterMs = 15_000;

/** Null for anything this app did not write. */
function parse(key: string, deckId: string, raw: string | null) {
    try {
        const { order, answer } = JSON.parse(raw ?? '');
        return typeof order === 'number' &&
            typeof answer?.answerId === 'string' &&
            typeof answer.itemId === 'string'
            ? ({ key, deckId, order, answer } as PendingAnswer)
            : null;
    } catch {
        return null;
    }
}

/**
 * Keeps every answer of one learner on this phone until the server has it, like use-answer-queue.ts
 * of the site. The keys hold the user: whoever signs in next neither sees nor sends them. An answer
 * may be sent twice, and counts once by its `answerId`.
 */
export function createAnswerQueue({
    userId,
    storage,
    send,
    uuid,
    onArrived,
    onDeckChanged,
    onDeckGone,
}: {
    userId: string;
    storage: KeyValue;
    send: (deckId: string, answers: Answer[]) => Promise<VocabCard[]>;
    uuid: () => string;
    /** Runs before the answers leave the queue, so progress never jumps back on screen. */
    onArrived: (deckId: string, cards: VocabCard[]) => void;
    /** Some of its cards are gone. */
    onDeckChanged: (deckId: string) => void;
    onDeckGone: (deckId: string) => void;
}) {
    const prefix = `review.${userId}.`;
    /** What the phone refused to store is at least here. */
    const lost = new Set<string>();
    let pending = storage
        .keys()
        .filter((key) => key.startsWith(prefix))
        .map((key) =>
            parse(
                key,
                key.slice(prefix.length).split('.')[0],
                storage.get(key),
            ),
        )
        .filter((item) => item !== null)
        .sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));

    let last: { state: QueueState; error?: unknown } = { state: 'waiting' };
    const view = () => ({
        pending,
        state: pending.length ? last.state : ('saved' as const),
        error: last.error,
        /** False while an answer would be lost with the app. */
        durable: !lost.size,
    });
    const store = createStore(view());
    const show = (next = last) => {
        last = next;
        store.set(view());
    };

    function write(item: PendingAnswer) {
        const { key, order, answer } = item;
        try {
            storage.set(key, JSON.stringify({ order, answer }));
            lost.delete(key);
        } catch {
            lost.add(key);
        }
    }
    function remove(items: PendingAnswer[]) {
        if (!items.length) return;
        for (const { key } of items) {
            lost.delete(key);
            try {
                storage.remove(key);
            } catch {
                // It is sent again after a restart, and still counts once.
            }
        }
        const gone = new Set(items.map(({ key }) => key));
        pending = pending.filter(({ key }) => !gone.has(key));
        show();
    }

    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** No sending before this time, after a failure that may pass. */
    let earliest = 0;
    /** Decks whose answers the server refused. Sending the same again would not help. */
    const refused = new Map<string, unknown>();
    let running: Promise<void> | null = null;

    /** Drops what is about these cards. False when that changed nothing. */
    function forget(deckId: string, details: unknown) {
        const ids = (details as { itemIds?: string[] } | undefined)?.itemIds;
        const gone = new Set(Array.isArray(ids) ? ids : []);
        const own = pending.filter((item) => item.deckId === deckId);
        const about = own.filter(({ answer }) => gone.has(answer.itemId));
        // Only the card that was picked by mistake is gone: the answer itself still counts.
        const mistaken = own.filter(
            (item) =>
                !about.includes(item) &&
                gone.has(item.answer.confusedItemId ?? ''),
        );
        for (const item of mistaken) {
            const next = {
                ...item,
                answer: { ...item.answer, confusedItemId: undefined },
            };
            pending = pending.map((other) => (other === item ? next : other));
            write(next);
        }
        remove(about);
        return about.length + mistaken.length > 0;
    }
    /** True when it makes sense to go on at once. */
    function failed(deckId: string, error: unknown) {
        const { status, code, details, retryAfter } =
            error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN');
        if (code === 'CARDS_GONE' && forget(deckId, details)) {
            onDeckChanged(deckId);
            return true;
        }
        if (status === 404) {
            remove(pending.filter((item) => item.deckId === deckId));
            onDeckGone(deckId);
            return true;
        }
        if (status === 401) {
            // The sign-in screen takes over, and the answers stay for next time.
            show({ state: 'waiting', error });
            return false;
        }
        if (status === null || status === 429 || status >= 500) {
            const wait = retryAfter ? retryAfter * 1000 : retryAfterMs;
            earliest = Date.now() + wait;
            schedule(wait);
            show({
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
        refused.set(deckId, error);
        return true;
    }
    async function run() {
        // Closed: the next learner may be signed in by now.
        while (!closed) {
            const open = pending.filter(({ deckId }) => !refused.has(deckId));
            if (!open.length) break;
            const { deckId } = open[0];
            const batch = open
                .filter((item) => item.deckId === deckId)
                .slice(0, batchSize);
            show({ state: 'saving' });
            try {
                const cards = await send(
                    deckId,
                    batch.map(({ answer }) => answer),
                );
                earliest = 0;
                if (!closed) onArrived(deckId, cards);
                remove(batch);
            } catch (error) {
                if (!failed(deckId, error)) return;
            }
        }
        const stuck = pending.find(({ deckId }) => refused.has(deckId));
        show(
            stuck
                ? { state: 'refused', error: refused.get(stuck.deckId) }
                : { state: 'waiting' },
        );
    }
    /** Sends everything now instead of in a few seconds. Settles when that is over, however it went. */
    function flush() {
        clearTimeout(timer);
        timer = undefined;
        if (closed || !pending.length) return running ?? Promise.resolve();
        running ??= run().finally(() => {
            running = null;
        });
        return running;
    }
    function schedule(ms: number) {
        if (closed || timer) return;
        timer = setTimeout(
            () => void flush(),
            Math.max(ms, earliest - Date.now()),
        );
    }

    return {
        store,
        add(deckId: string, answers: NewAnswer[]) {
            // A clock that was set back must not put new answers before old ones.
            let order = Math.max(Date.now(), (pending.at(-1)?.order ?? 0) + 1);
            const items = answers.map((answer): PendingAnswer => {
                const answerId = uuid();
                return {
                    key: `${prefix}${deckId}.${answerId}`,
                    deckId,
                    order: order++,
                    answer: {
                        answeredAt: new Date().toISOString(),
                        ...answer,
                        typedAnswer:
                            answer.typedAnswer && storable(answer.typedAnswer),
                        answerId,
                    },
                };
            });
            items.forEach(write);
            pending = [...pending, ...items];
            show();
            schedule(sendAfterMs);
        },
        /** Forgets the answers of a deck that is being deleted. */
        drop: (deckId: string) =>
            remove(pending.filter((item) => item.deckId === deckId)),
        flush,
        /** Tries at once what failed for lack of a network or a server. */
        resume() {
            earliest = 0;
            return flush();
        },
        /** Tries again what failed or was refused. */
        retry() {
            refused.clear();
            earliest = 0;
            return flush();
        },
        /** The learner has left. What was not sent stays on the phone for the next time. */
        close() {
            closed = true;
            clearTimeout(timer);
        },
    };
}
export type AnswerQueue = ReturnType<typeof createAnswerQueue>;

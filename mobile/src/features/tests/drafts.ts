import { ApiError } from '../../../../frontend/src/lib/api/errors';
import type { KeyValue } from '~/features/vocabulary/answer-queue';
import { createStore } from '~/lib/store';
import { storable } from '~/lib/text';
import type { AnswerItem, Attempt } from './api';
import type { Answer } from './questions';

export type SaveState =
    /** The server has everything. */
    | 'saved'
    /** Kept here, and sent in a moment. */
    | 'waiting'
    | 'saving'
    | 'offline'
    | 'failed'
    /** The deadline has passed: the server takes no more answers. */
    | 'expired'
    /** Handed in or given up, here or somewhere else. */
    | 'closed';

const batchSize = 100;
const sendAfterMs = 1_000;
const retryAfterMs = 15_000;

/** Null for anything this app did not write. */
function parse(raw: string | null): Answer | null {
    try {
        const { choices, text, markedForReview } = JSON.parse(raw ?? '');
        return Array.isArray(choices) && typeof text === 'string'
            ? { choices, text, markedForReview: markedForReview === true }
            : null;
    } catch {
        return null;
    }
}

/**
 * The answers of one open attempt that the server may not have yet, like use-answers.ts of the
 * site. Each change is written to the phone first and sent a second later. An answer replaces the
 * one before it, so sending it twice does no harm. The keys hold the user: whoever signs in next
 * neither sees nor sends them.
 */
export function createDrafts({
    userId,
    attemptId,
    storage,
    send,
    onSaved,
    onClosed,
}: {
    userId: string;
    attemptId: string;
    storage: KeyValue;
    send: (answers: AnswerItem[]) => Promise<Attempt>;
    /** Runs before the answers leave the queue, so none jumps back on screen. */
    onSaved: (attempt: Attempt) => void;
    /** Handed in or given up elsewhere. */
    onClosed: () => void;
}) {
    const prefix = `attempt.${userId}.${attemptId}.`;
    /** What the phone refused to store is at least here. */
    const lost = new Set<string>();
    let pending: ReadonlyMap<string, Answer> = new Map(
        storage
            .keys()
            .filter((key) => key.startsWith(prefix))
            .flatMap((key) => {
                const answer = parse(storage.get(key));
                return answer ? [[key.slice(prefix.length), answer]] : [];
            }),
    );
    let last: { state: SaveState; error?: unknown } = { state: 'waiting' };
    const view = () => ({
        pending,
        state:
            pending.size ||
            last.state === 'closed' ||
            last.state === 'expired' ||
            last.state === 'saving'
                ? last.state
                : ('saved' as const),
        error: last.error,
        /** False while an answer would be lost with the app. */
        durable: !lost.size,
    });
    const store = createStore(view());
    const show = (next = last) => {
        last = next;
        store.set(view());
    };

    function forget(ids: Iterable<string>) {
        const next = new Map(pending);
        for (const id of ids) {
            next.delete(id);
            lost.delete(id);
            try {
                storage.remove(prefix + id);
            } catch {
                // It is sent again after a restart, which changes nothing.
            }
        }
        pending = next;
    }

    /** Whether the learner is in the attempt. Without them nothing is tried again. */
    let open = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** No sending before this time, after a failure that may pass. */
    let earliest = 0;
    /** Answers the server refused. Sending the same again would not help. */
    const refused = new Map<string, { answer: Answer; error: unknown }>();
    const isRefused = ([id, answer]: [string, Answer]) =>
        refused.get(id)?.answer === answer;
    let running: Promise<boolean> | null = null;

    function failed(batch: [string, Answer][], error: unknown) {
        const { status, code, retryAfter } =
            error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN');
        if (code === 'ATTEMPT_CLOSED') {
            forget([...pending.keys()]);
            show({ state: 'closed', error });
            onClosed();
        } else if (code === 'ATTEMPT_EXPIRED') {
            show({ state: 'expired', error });
        } else if (status === 401) {
            // The sign-in screen takes over, and the answers stay for next time.
            show({ state: 'waiting', error });
        } else if (status === null || status === 429 || status >= 500) {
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
        } else {
            for (const [id, answer] of batch)
                refused.set(id, { answer, error });
            show({ state: 'failed', error });
        }
    }
    /** False when something went wrong. */
    async function run() {
        const tried = new Set<Answer>();
        for (;;) {
            const batch = [...pending]
                .filter((item) => !tried.has(item[1]) && !isRefused(item))
                .slice(0, batchSize);
            if (!batch.length) break;
            show({ state: 'saving' });
            try {
                const saved = await send(
                    batch.map(([questionId, answer]) => ({
                        questionId,
                        ...answer,
                    })),
                );
                earliest = 0;
                onSaved(saved);
                for (const [, answer] of batch) tried.add(answer);
                // One that was changed meanwhile still has to go.
                forget(
                    batch
                        .filter(([id, answer]) => pending.get(id) === answer)
                        .map(([id]) => id),
                );
            } catch (error) {
                failed(batch, error);
                return false;
            }
        }
        const stuck = [...pending].find(isRefused);
        show(
            stuck
                ? { state: 'failed', error: refused.get(stuck[0])!.error }
                : { state: 'waiting' },
        );
        return !stuck;
    }
    function start() {
        clearTimeout(timer);
        timer = undefined;
        if (last.state === 'closed') return Promise.resolve(false);
        if (!pending.size && !running) return Promise.resolve(true);
        running ??= run().finally(() => {
            running = null;
        });
        return running;
    }
    function schedule(ms: number) {
        clearTimeout(timer);
        if (!open) return;
        timer = setTimeout(
            () => void start(),
            Math.max(ms, earliest - Date.now()),
        );
    }

    return {
        store,
        /** The learner is back: tries at once what failed for lack of a network or a server. */
        open() {
            open = true;
            earliest = 0;
            return start();
        },
        change(questionId: string, answer: Answer) {
            const next = { ...answer, text: storable(answer.text) };
            pending = new Map(pending).set(questionId, next);
            try {
                storage.set(prefix + questionId, JSON.stringify(next));
                lost.delete(questionId);
            } catch {
                lost.add(questionId);
            }
            show();
            schedule(sendAfterMs);
        },
        /** Sends everything now, also what was refused. True once nothing is left. */
        async flush() {
            earliest = 0;
            refused.clear();
            while (await start()) if (!pending.size) return true;
            return false;
        },
        /** Forgets what was not sent, once the attempt is over. */
        clear() {
            clearTimeout(timer);
            forget([...pending.keys()]);
            show();
        },
        /** The learner leaves the attempt. What is not sent now stays on the phone. */
        close() {
            open = false;
            return start();
        },
    };
}
export type Drafts = ReturnType<typeof createDrafts>;

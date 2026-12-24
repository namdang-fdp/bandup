import type { Answer } from '../api/decks';

/** An answer the server may not have yet. */
export type PendingAnswer = {
    key: string;
    deckId: string;
    /** Answers count in this order. */
    order: number;
    answer: Answer;
};
/** From another tab: an answer it wrote, or one it no longer has to keep. */
type Change = { deckId: string; removed: boolean };
type Listener = (change?: Change) => void;

/** Null for anything this app did not write. */
function parse(key: string, deckId: string, raw: string): PendingAnswer | null {
    try {
        const { order, answer } = JSON.parse(raw);
        return typeof order === 'number' &&
            typeof answer?.answerId === 'string' &&
            typeof answer.itemId === 'string'
            ? { key, deckId, order, answer }
            : null;
    } catch {
        return null;
    }
}

/**
 * Answers of one learner that the server does not have yet, for all decks, kept in this browser.
 * The keys hold the user: whoever signs in next on this computer neither sees nor sends them. They
 * also hold the id of the answer, so two tabs never write over each other.
 */
function createStore(userId: string) {
    const prefix = `bandup.review.${userId}.`;
    const deckOf = (key: string) => key.slice(prefix.length).split('.')[0];
    /** Only what the browser refused to store. */
    const memory = new Map<string, string>();
    const listeners = new Set<Listener>();
    const notify = () => listeners.forEach((listener) => listener());
    let last: { raw: string; answers: PendingAnswer[] } = {
        raw: '',
        answers: [],
    };

    /** In order. The same list until something changes. */
    function read(): PendingAnswer[] {
        const now = new Map<string, string>();
        try {
            for (const key of Object.keys(localStorage))
                if (key.startsWith(prefix))
                    now.set(key, localStorage.getItem(key) ?? '');
        } catch {
            // Storage is blocked, so everything is in memory.
        }
        for (const [key, raw] of memory) now.set(key, raw);
        const raw = JSON.stringify([...now].sort());
        if (raw !== last.raw)
            last = {
                raw,
                answers: [...now]
                    .map(([key, raw]) => parse(key, deckOf(key), raw))
                    .filter((item) => item !== null)
                    .sort(
                        (a, b) =>
                            a.order - b.order || a.key.localeCompare(b.key),
                    ),
            };
        return last.answers;
    }
    function drop(key: string) {
        memory.delete(key);
        try {
            localStorage.removeItem(key);
        } catch {
            // Nothing was stored.
        }
    }
    function write({ key, order, answer }: PendingAnswer) {
        const raw = JSON.stringify({ order, answer });
        try {
            localStorage.setItem(key, raw);
            memory.delete(key);
        } catch {
            memory.set(key, raw);
        }
    }
    return {
        /** False while an answer would be lost with this tab. */
        get durable() {
            return !memory.size;
        },
        read,
        add(deckId: string, answers: Answer[]) {
            // A clock that was set back must not put new answers before old ones.
            let order = Math.max(Date.now(), (read().at(-1)?.order ?? 0) + 1);
            for (const answer of answers)
                write({
                    key: `${prefix}${deckId}.${answer.answerId}`,
                    deckId,
                    order: order++,
                    answer,
                });
            notify();
        },
        replace(item: PendingAnswer) {
            write(item);
            notify();
        },
        remove(items: PendingAnswer[]) {
            for (const { key } of items) drop(key);
            notify();
        },
        subscribe(listener: Listener) {
            const onStorage = ({ key, newValue }: StorageEvent) => {
                // No key: the whole storage was cleared.
                if (key === null) listener();
                else if (key.startsWith(prefix))
                    listener({
                        deckId: deckOf(key),
                        removed: newValue === null,
                    });
            };
            listeners.add(listener);
            window.addEventListener('storage', onStorage);
            return () => {
                listeners.delete(listener);
                window.removeEventListener('storage', onStorage);
            };
        },
    };
}

const stores = new Map<string, ReturnType<typeof createStore>>();

/** One for the whole tab: when storage is blocked, answers still outlive the page they came from. */
export function answerStore(userId: string) {
    const store = stores.get(userId) ?? createStore(userId);
    stores.set(userId, store);
    return store;
}

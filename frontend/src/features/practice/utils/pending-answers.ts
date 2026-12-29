import { forgetActivity } from './activity';
import { forgetMarks } from './pending-marks';

export type Answer = {
    choices: string[];
    text: string;
    markedForReview: boolean;
};

/** The server refuses these two, and a cut emoji leaves half a character. */
export const cleanText = (text: string) =>
    text.replaceAll('\0', '').toWellFormed();

/** Null for anything this app did not write. */
export function parseAnswer(raw: string): Answer | null {
    try {
        const { choices, text, markedForReview } = JSON.parse(raw);
        return Array.isArray(choices) &&
            typeof text === 'string' &&
            typeof markedForReview === 'boolean'
            ? { choices, text, markedForReview }
            : null;
    } catch {
        return null;
    }
}

/** From another tab: an answer it wrote, or one it no longer has to keep. */
type Change = { questionId: string; removed?: Answer };
type Listener = (change?: Change) => void;

/**
 * Answers of one attempt that the server does not have yet, kept in this browser as JSON. The keys
 * hold the user too: the next one to sign in here neither sees nor sends them.
 */
export function pendingAnswers(userId: string, attemptId: string) {
    const prefix = `bandup.answer.${userId}.${attemptId}.`;
    /** Only what the browser refused to store. */
    const memory = new Map<string, string>();
    const listeners = new Set<Listener>();
    const notify = () => listeners.forEach((listener) => listener());
    let last = new Map<string, string>();

    /** The same map until something changes. */
    function read(): ReadonlyMap<string, string> {
        const now = new Map<string, string>();
        try {
            for (const key of Object.keys(localStorage)) {
                if (!key.startsWith(prefix)) continue;
                const raw = localStorage.getItem(key);
                if (raw && parseAnswer(raw))
                    now.set(key.slice(prefix.length), raw);
            }
        } catch {
            // Storage is blocked, so everything is in memory.
        }
        for (const [id, raw] of memory) now.set(id, raw);
        const same =
            now.size === last.size &&
            [...now].every(([id, raw]) => last.get(id) === raw);
        if (!same) last = now;
        return last;
    }
    function drop(questionId: string) {
        memory.delete(questionId);
        try {
            localStorage.removeItem(prefix + questionId);
        } catch {
            // Nothing was stored.
        }
    }
    return {
        /** False while an answer would be lost with this tab. */
        get durable() {
            return !memory.size;
        },
        read,
        write(questionId: string, answer: Answer) {
            const raw = JSON.stringify(answer);
            drop(questionId);
            const store = () => localStorage.setItem(prefix + questionId, raw);
            try {
                try {
                    store();
                } catch {
                    // Full. What the learner did can go, the answer cannot.
                    forgetActivity();
                    try {
                        store();
                    } catch {
                        forgetMarks();
                        store();
                    }
                }
            } catch {
                memory.set(questionId, raw);
            }
            notify();
        },
        /** Forgets what was sent, except answers that changed since. */
        settle(sent: ReadonlyMap<string, string>) {
            const now = read();
            for (const [id, raw] of sent) if (now.get(id) === raw) drop(id);
            notify();
        },
        clear() {
            for (const id of read().keys()) drop(id);
            notify();
        },
        /** Forgets answers to anything but these questions, which nobody can send any more. */
        keepOnly(questionIds: ReadonlySet<string>) {
            const others = [...read().keys()].filter(
                (id) => !questionIds.has(id),
            );
            if (!others.length) return;
            others.forEach(drop);
            notify();
        },
        subscribe(listener: Listener) {
            const onStorage = ({ key, oldValue, newValue }: StorageEvent) => {
                // No key: the whole storage was cleared.
                if (key === null) return listener();
                if (!key.startsWith(prefix)) return;
                const questionId = key.slice(prefix.length);
                const removed =
                    newValue === null && oldValue && parseAnswer(oldValue);
                listener(removed ? { questionId, removed } : { questionId });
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

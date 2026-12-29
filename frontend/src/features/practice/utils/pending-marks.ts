import { forgetActivity } from './activity';
import { cleanText } from './pending-answers';
import type { MarkContent } from './reader';

/** Marks that wait to be sent, and what they were made on top of. */
export type PendingMarks = {
    revision: number;
    base: MarkContent;
    content: MarkContent;
};

const start = 'bandup.marks.';

const isContent = (value: unknown): value is MarkContent => {
    const { highlights, scratch, struck, words } = (value ??
        {}) as Partial<MarkContent>;
    return (
        Array.isArray(highlights) &&
        typeof scratch === 'string' &&
        !!struck &&
        typeof struck === 'object' &&
        Array.isArray(words)
    );
};

/** Null for anything this app did not write. */
export function parseMarks(raw: string): PendingMarks | null {
    try {
        const { revision, base, content } = JSON.parse(raw);
        return Number.isInteger(revision) &&
            isContent(base) &&
            isContent(content)
            ? { revision, base, content }
            : null;
    } catch {
        return null;
    }
}

/** Answers matter more: they take the room of marks that were not sent yet. */
export function forgetMarks() {
    for (const key of Object.keys(localStorage))
        if (key.startsWith(start)) localStorage.removeItem(key);
}

const clean = (content: MarkContent): MarkContent => ({
    ...content,
    scratch: cleanText(content.scratch),
    highlights: content.highlights.map((one) => ({
        ...one,
        note: cleanText(one.note),
    })),
});

/** Marks of one attempt that the server does not have yet, by part, kept in this browser. */
export function pendingMarks(userId: string, attemptId: string) {
    const prefix = `${start}${userId}.${attemptId}.`;
    /** Only what the browser refused to store. */
    const memory = new Map<string, string>();
    const listeners = new Set<() => void>();
    const notify = () => listeners.forEach((listener) => listener());
    let last = new Map<string, string>();

    /** The same map until something changes. */
    function read(): ReadonlyMap<string, string> {
        const now = new Map<string, string>();
        try {
            for (const key of Object.keys(localStorage)) {
                if (!key.startsWith(prefix)) continue;
                const raw = localStorage.getItem(key);
                if (raw && parseMarks(raw))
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
    function drop(sectionId: string) {
        memory.delete(sectionId);
        try {
            localStorage.removeItem(prefix + sectionId);
        } catch {
            // Nothing was stored.
        }
    }
    return {
        read,
        write(sectionId: string, marks: PendingMarks) {
            const raw = JSON.stringify({
                ...marks,
                content: clean(marks.content),
            });
            drop(sectionId);
            try {
                try {
                    localStorage.setItem(prefix + sectionId, raw);
                } catch {
                    forgetActivity();
                    localStorage.setItem(prefix + sectionId, raw);
                }
            } catch {
                memory.set(sectionId, raw);
            }
            notify();
        },
        drop(sectionId: string) {
            drop(sectionId);
            notify();
        },
        clear() {
            for (const id of read().keys()) drop(id);
            notify();
        },
        subscribe(listener: () => void) {
            const onStorage = ({ key }: StorageEvent) => {
                if (key === null || key.startsWith(prefix)) listener();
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

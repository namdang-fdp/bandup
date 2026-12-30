import type { Message } from '@/features/room/api/chat';
import { GESTURE, type Gesture } from '../engine/gestures';

/** Milliseconds words stay over a head. */
export const SAID = 6_000;

export type Saying = {
    message?: { id: string; text: string };
    gesture?: { kind: Gesture; at: number };
};

/** What people just said or showed, by user id. It goes away by itself. */
export function createSayings(now: () => number = () => performance.now()) {
    let all: ReadonlyMap<string, Saying> = new Map();
    const listeners = new Set<() => void>();
    /** Reactions send a message again, long after it was said. */
    const heard = new Set<string>();
    const clocks = new Map<string, ReturnType<typeof setTimeout>>();

    function set(id: string, change: Saying) {
        const { message, gesture } = { ...all.get(id), ...change };
        const next = new Map(all);
        if (message || gesture) next.set(id, { message, gesture });
        else next.delete(id);
        all = next;
        for (const listener of listeners) listener();
    }

    /** The latest of its kind decides how long it stays. */
    function setFor(
        id: string,
        kind: keyof Saying,
        change: Saying,
        ms: number,
    ) {
        const key = `${kind} ${id}`;
        clearTimeout(clocks.get(key));
        clocks.set(
            key,
            setTimeout(() => set(id, { [kind]: undefined }), ms),
        );
        set(id, change);
    }

    return {
        /** A new message, or one that changed. */
        hear({ id, userId, content, deleted, editedAt }: Message) {
            const shown = all.get(userId)?.message?.id === id;
            if (deleted || !content) {
                if (shown) set(userId, { message: undefined });
                return;
            }
            const message = { id, text: content };
            if (shown) return set(userId, { message });
            // Correcting something old, or a reaction to it, is not saying it again.
            if (editedAt || heard.has(id)) return;
            heard.add(id);
            setFor(userId, 'message', { message }, SAID);
        },
        see(userId: string, kind: Gesture) {
            const gesture = { kind, at: now() };
            setFor(userId, 'gesture', { gesture }, GESTURE);
        },
        /** For the body: what it shows and for how long already. */
        gesture(userId: string) {
            const gesture = all.get(userId)?.gesture;
            return gesture && { kind: gesture.kind, ms: now() - gesture.at };
        },
        clear() {
            clocks.forEach((clock) => clearTimeout(clock));
            clocks.clear();
            if (!all.size) return;
            all = new Map();
            for (const listener of listeners) listener();
        },
        all: () => all,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    };
}

export type Sayings = ReturnType<typeof createSayings>;

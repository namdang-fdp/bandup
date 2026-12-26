import { useMutation } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/errors';
import { getPost, savePost, type PostDraft, type SavePost } from '../api/posts';
import { useToast } from './use-toast';

const pause = 2000;

/** `conflict`: another tab saved. `closed`: it waits for review, or is gone. */
export type SaveState =
    'saved' | 'dirty' | 'saving' | 'failed' | 'conflict' | 'closed';

let leaving: Promise<unknown> = Promise.resolve();
/** Resolves when the page that was just left has saved. */
export const lastSave = () => leaving;

const toRequest = ({
    title,
    content,
    tagIds,
    coverImageId,
    visibility,
}: PostDraft): SavePost => ({
    title,
    content,
    tagIds,
    coverImageId: coverImageId ?? undefined,
    visibility,
});

/**
 * Keeps the article on the server: two seconds after the last change, one request at a time. `read`
 * answers what is on screen now, `write` puts another tab's version there.
 */
export function usePostAutosave(
    post: PostDraft,
    read: () => SavePost,
    write: (latest: PostDraft) => void,
) {
    const toast = useToast();
    // A mutation, so that a 401 ends the session like everywhere else.
    const { mutateAsync: send } = useMutation({
        mutationFn: (input: Parameters<typeof savePost>) => savePost(...input),
    });
    const [status, show] = useState<{
        state: SaveState;
        savedAt: Date | null;
        error: unknown;
        saved: PostDraft;
    }>({ state: 'saved', savedAt: null, error: null, saved: post });
    const own = useRef({
        version: post.editVersion,
        /** The author changed something since the last save was sent. */
        changed: false,
        /** After a conflict or when the article is closed. */
        stopped: false,
        running: null as Promise<boolean> | null,
        timer: undefined as ReturnType<typeof setTimeout> | undefined,
    });

    function schedule() {
        const now = own.current;
        clearTimeout(now.timer);
        now.timer = setTimeout(() => {
            // The save that is running schedules the next one itself.
            if (!now.running) void save();
        }, pause);
    }

    function save() {
        const now = own.current;
        clearTimeout(now.timer);
        now.running = attempt().then((saved) => {
            now.running = null;
            // After a failure only the author, or the next key, tries again.
            if (saved && now.changed) schedule();
            return saved;
        });
        return now.running;
    }

    async function attempt() {
        const now = own.current;
        now.changed = false;
        show((before) => ({ ...before, state: 'saving' }));
        try {
            const saved = await send([post.id, now.version, read()]);
            now.version = saved.editVersion;
            show({
                state: now.changed ? 'dirty' : 'saved',
                savedAt: new Date(),
                error: null,
                saved,
            });
            return true;
        } catch (error) {
            now.changed = true;
            const { status, code } =
                error instanceof ApiError ? error : { status: null, code: '' };
            const state =
                code === 'POST_CHANGED'
                    ? 'conflict'
                    : code === 'POST_NOT_EDITABLE' || status === 404
                      ? 'closed'
                      : 'failed';
            now.stopped = state !== 'failed';
            show((before) => ({ ...before, state, error }));
            return false;
        }
    }

    /** Call it after every change. */
    function changed() {
        const now = own.current;
        now.changed = true;
        if (now.stopped) return;
        show((before) =>
            before.state === 'dirty' || now.running
                ? before
                : { ...before, state: 'dirty' },
        );
        schedule();
    }

    /** Saves what is left. False when it could not. */
    async function flush() {
        const now = own.current;
        await now.running;
        while (now.changed && !now.stopped) if (!(await save())) return false;
        return !now.stopped;
    }

    /** What another tab saved. Null when it cannot be read or edited now. */
    async function latest() {
        try {
            const found = await getPost('my', post.id);
            if (found.status === 'IN_REVIEW')
                throw new ApiError(409, 'POST_NOT_EDITABLE');
            own.current.version = found.editVersion;
            own.current.stopped = false;
            return found;
        } catch (error) {
            const closed =
                error instanceof ApiError &&
                (error.status === 404 || error.status === 409);
            show((before) => ({
                ...before,
                error,
                state: closed ? 'closed' : before.state,
            }));
            return null;
        }
    }

    /** Drops what this tab did not save. */
    async function takeLatest() {
        const found = await latest();
        if (!found) return;
        own.current.changed = false;
        write(found);
        // Writing it may count as a change of the editor.
        clearTimeout(own.current.timer);
        own.current.changed = false;
        show({ state: 'saved', savedAt: null, error: null, saved: found });
    }

    /** Saves this tab over the other one. */
    async function keepMine() {
        if (await latest()) await save();
    }

    const leave = useEffectEvent(() => {
        const now = own.current;
        clearTimeout(now.timer);
        if (!now.changed && !now.running) return;
        leaving = flush().then((done) => {
            if (!done) toast.error(new ApiError(null, 'POST_NOT_SAVED'));
        });
    });
    useEffect(() => {
        const hold = (event: BeforeUnloadEvent) => {
            if (own.current.changed || own.current.running)
                event.preventDefault();
        };
        window.addEventListener('beforeunload', hold);
        return () => {
            window.removeEventListener('beforeunload', hold);
            leave();
        };
    }, []);

    return { ...status, changed, flush, takeLatest, keepMine };
}

export { toRequest };

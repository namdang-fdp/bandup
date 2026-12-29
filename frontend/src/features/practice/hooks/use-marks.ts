import {
    useMutation,
    useQuery,
    useQueryClient,
    type QueryClient,
} from '@tanstack/react-query';
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useSyncExternalStore,
} from 'react';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import {
    getMarks,
    saveMarks,
    type SaveMarks,
    type SectionMarks,
} from '../api/attempts';
import { parseMarks, pendingMarks } from '../utils/pending-marks';
import {
    contentOf,
    mergeMarks,
    noMarks,
    type MarkContent,
} from '../utils/reader';

export const marksKey = (id: string) => ['practice', 'marks', id];
const retryAfterMs = 15_000;
const saveAfterMs = 1_000;
/** How long handing in waits for the marks. */
const patienceMs = 2_000;

/** The marks of a whole attempt. Everything works without them. */
export const useSavedMarks = (id: string, enabled = true) =>
    useQuery({
        queryKey: marksKey(id),
        queryFn: () => getMarks(id),
        enabled,
    });

function keep(queries: QueryClient, id: string, saved: SectionMarks) {
    // A read that started earlier does not know these.
    void queries.cancelQueries({ queryKey: marksKey(id) });
    queries.setQueryData<SectionMarks[]>(marksKey(id), (all = []) => [
        ...all.filter(({ sectionId }) => sectionId !== saved.sectionId),
        saved,
    ]);
}

/** One tab at a time. Its own lock: answers never wait for marks. */
const alone = async (name: string, run: () => Promise<void>) =>
    navigator.locks ? navigator.locks.request(name, run) : run();

/**
 * Marks of an open attempt. Kept in this browser first and sent a second later. They are the
 * learner's scribbles: whatever goes wrong with them never reaches the answers, and no error shows.
 */
export function useMarks(id: string, enabled: boolean) {
    const userId = useAccount().session.id;
    const queries = useQueryClient();
    const store = useMemo(() => pendingMarks(userId, id), [userId, id]);
    const pending = useSyncExternalStore(store.subscribe, store.read);
    useSavedMarks(id, enabled);
    // At once, or a mark would be gone for a moment after it was sent.
    const saved = useSyncExternalStore(queries.getQueryCache().subscribe, () =>
        queries.getQueryData<SectionMarks[]>(marksKey(id)),
    );
    const { mutateAsync } = useMutation({
        mutationFn: ({ section, body }: { section: string; body: SaveMarks }) =>
            saveMarks(id, section, body),
        networkMode: 'always',
    });
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const turn = useRef(Promise.resolve());
    const here = useRef(false);
    /** What the server refused, by part. The same again would not help. */
    const refused = useRef(new Map<string, string>());

    const send = useCallback(
        function again(): Promise<void> {
            clearTimeout(timer.current);

            /** False when it is of no use to go on now. */
            async function sendPart(section: string) {
                // Someone else may save again and again, but not forever.
                for (let round = 0; round < 5; round++) {
                    const raw = store.read().get(section);
                    if (!raw || refused.current.get(section) === raw)
                        return true;
                    const { revision, content } = parseMarks(raw)!;
                    try {
                        const now = await mutateAsync({
                            section,
                            body: { revision, ...content },
                        });
                        keep(queries, id, now);
                        const later = store.read().get(section);
                        if (!later || later === raw) {
                            store.drop(section);
                            return true;
                        }
                        store.write(section, {
                            revision: now.revision,
                            base: contentOf(now),
                            content: parseMarks(later)!.content,
                        });
                    } catch (error) {
                        const { status, code, details } =
                            error instanceof ApiError
                                ? error
                                : new ApiError(0, 'UNKNOWN');
                        if (code === 'MARKS_CHANGED' && details) {
                            const theirs = details as SectionMarks;
                            const mine = parseMarks(
                                store.read().get(section) ?? raw,
                            )!;
                            const base = contentOf(theirs);
                            keep(queries, id, theirs);
                            store.write(section, {
                                revision: theirs.revision,
                                base,
                                content: mergeMarks(
                                    mine.base,
                                    mine.content,
                                    base,
                                ),
                            });
                            continue;
                        }
                        if (/^(ATTEMPT|EXAM)_/.test(code)) {
                            // Handed in, or its time is up: nobody takes them any more.
                            store.drop(section);
                            return true;
                        }
                        if (
                            status === null ||
                            status === 0 ||
                            status === 429 ||
                            status >= 500
                        )
                            return false;
                        refused.current.set(section, raw);
                        return true;
                    }
                }
                return false;
            }
            async function run() {
                for (const section of store.read().keys())
                    if (!(await sendPart(section))) {
                        if (here.current)
                            timer.current = setTimeout(
                                () => void again(),
                                retryAfterMs,
                            );
                        return;
                    }
            }
            turn.current = turn.current
                .then(() => alone(`bandup.marks.${id}`, run))
                .catch(() => {});
            return turn.current;
        },
        [id, mutateAsync, queries, store],
    );

    useEffect(() => {
        here.current = true;
        const leave = () => {
            if (store.read().size) void send();
        };
        const onHide = () => {
            if (document.visibilityState === 'hidden') leave();
        };
        window.addEventListener('online', leave);
        document.addEventListener('visibilitychange', onHide);
        // What the last visit could not send.
        leave();
        return () => {
            here.current = false;
            window.removeEventListener('online', leave);
            document.removeEventListener('visibilitychange', onHide);
            clearTimeout(timer.current);
            leave();
        };
    }, [send, store]);

    const byPart = useMemo(() => {
        const all = new Map<string, MarkContent>();
        for (const marks of saved ?? [])
            all.set(marks.sectionId, contentOf(marks));
        for (const [section, raw] of pending)
            all.set(section, parseMarks(raw)!.content);
        return all;
    }, [pending, saved]);

    return {
        of: (section: string) => byPart.get(section) ?? noMarks,
        change(section: string, update: (now: MarkContent) => MarkContent) {
            const raw = store.read().get(section);
            const known = queries
                .getQueryData<SectionMarks[]>(marksKey(id))
                ?.find(({ sectionId }) => sectionId === section);
            const base = known ? contentOf(known) : noMarks;
            const now = raw
                ? parseMarks(raw)!
                : { revision: known?.revision ?? 0, base, content: base };
            const content = update(now.content);
            if (content === now.content) return;
            store.write(section, { ...now, content });
            clearTimeout(timer.current);
            timer.current = setTimeout(() => void send(), saveAfterMs);
        },
        /** Before handing in. Takes a moment at most and never fails. */
        async flush() {
            if (!store.read().size) return;
            await Promise.race([
                send(),
                new Promise((done) => setTimeout(done, patienceMs)),
            ]);
        },
        /** Once the attempt is over. */
        finish() {
            store.clear();
            void queries.invalidateQueries({ queryKey: marksKey(id) });
        },
    };
}

import {
    useMutation,
    useQueryClient,
    type QueryKey,
} from '@tanstack/react-query';
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { saveAnswers, type AnswerItem, type Attempt } from '../api/attempts';
import {
    cleanText,
    parseAnswer,
    pendingAnswers,
    type Answer,
} from '../utils/pending-answers';
import { attemptKey } from './use-attempts';

export type SaveState =
    /** The server has everything. */
    | 'saved'
    /** Something changed and is about to be sent. */
    | 'waiting'
    | 'saving'
    | 'offline'
    | 'failed'
    /** The deadline has passed: the server takes no more answers. */
    | 'expired'
    /** Submitted or given up, here or somewhere else. */
    | 'closed';

const blank: Answer = { choices: [], text: '', markedForReview: false };
const batchSize = 100;
const retryAfterMs = 15_000;

const asItems = (answers: ReadonlyMap<string, string>): AnswerItem[] =>
    [...answers].map(([questionId, raw]) => ({
        questionId,
        ...parseAnswer(raw)!,
    }));

/** One tab at a time, so an older answer never lands on top of a newer one. */
const alone = async (name: string, run: () => Promise<boolean>) =>
    navigator.locks ? navigator.locks.request(name, run) : run();

/** Whatever holds answers: an attempt, or the open skill of a mock exam. */
type Answered = Pick<Attempt, 'id' | 'sections'>;

/** Where answers are read from and sent to. Has to stay the same object. */
export type AnswerPlace<Opened extends Answered> = {
    key: QueryKey;
    save: (answers: AnswerItem[]) => Promise<Opened>;
    /** Puts what the server answered where `key` says. */
    keep: (saved: Opened) => void;
    /** The questions that still take answers. All of them when left out. */
    questions?: ReadonlySet<string>;
};

/** Handed in, given up, or a part that nobody can go back to. */
const closed = [
    'ATTEMPT_CLOSED',
    'EXAM_CLOSED',
    'EXAM_PART_CLOSED',
    'EXAM_ON_BREAK',
];
const expired = ['ATTEMPT_EXPIRED', 'EXAM_TIME_UP'];

/** The attempt with one answer that another tab has just sent. */
function withAnswer<Opened extends Answered>(
    attempt: Opened,
    questionId: string,
    answer: Answer,
): Opened {
    const has = (section: Attempt['sections'][number]) =>
        section.answers.some((saved) => saved.questionId === questionId);
    // Answers are looked up by question, so for a new one any section will do.
    const home = attempt.sections.find(has) ?? attempt.sections[0];
    const saved = {
        questionId,
        ...answer,
        answeredAt: new Date().toISOString(),
    };
    return {
        ...attempt,
        sections: attempt.sections.map((section) =>
            section === home
                ? {
                      ...section,
                      answers: [
                          ...section.answers.filter(
                              (other) => other.questionId !== questionId,
                          ),
                          saved,
                      ],
                  }
                : section,
        ),
    };
}

/** The answers of an open attempt. */
export function useAnswers(opened: Attempt) {
    const { id } = opened;
    const queries = useQueryClient();
    return useKeptAnswers(
        opened,
        useMemo(
            () => ({
                key: attemptKey(id),
                save: (answers: AnswerItem[]) => saveAnswers(id, answers),
                keep: (saved: Attempt) =>
                    queries.setQueryData(attemptKey(id), saved),
            }),
            [id, queries],
        ),
    );
}

/**
 * Answers that are being given. Each change is kept in this browser first and sent a second
 * later. What the server does not have yet wins over what it answered last.
 */
export function useKeptAnswers<Opened extends Answered>(
    opened: Opened,
    { key, save, keep, questions }: AnswerPlace<Opened>,
) {
    const { id } = opened;
    const userId = useAccount().session.id;
    const queries = useQueryClient();
    const store = useMemo(() => pendingAnswers(userId, id), [userId, id]);
    const pending = useSyncExternalStore(
        useCallback(
            (listener) =>
                store.subscribe((change) => {
                    const { questionId, removed } = change ?? {};
                    // Another tab has sent it. This one must not fall back to what it read before.
                    if (questionId && removed) {
                        void queries.cancelQueries({
                            queryKey: key,
                        });
                        queries.setQueryData<Opened>(
                            key,
                            (old) =>
                                old && withAnswer(old, questionId, removed),
                        );
                    }
                    listener();
                }),
            [key, store, queries],
        ),
        store.read,
    );
    // The query tells its screens a moment later. In between, an answer that is no longer pending
    // would show its old text for a frame, and the caret of a text field would jump.
    const attempt = useSyncExternalStore(
        queries.getQueryCache().subscribe,
        () => queries.getQueryData<Opened>(key) ?? opened,
    );
    const { mutateAsync } = useMutation({
        mutationFn: (batch: ReadonlyMap<string, string>) =>
            save(asItems(batch)),
        // Offline it has to fail. The default waits, and holds the lock meanwhile.
        networkMode: 'always',
    });
    const [last, setLast] = useState<{ state: SaveState; error?: unknown }>({
        state: 'saved',
    });
    const [savedAt, setSavedAt] = useState<Date | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    /** No sending before this time, after a failure that may pass. */
    const earliest = useRef(0);
    /** Answers the server refused. Sending the same again would not help. */
    const refused = useRef(new Map<string, { raw: string; error: unknown }>());
    const turn = useRef(Promise.resolve(true));
    const here = useRef(false);

    /** False when something went wrong. */
    const send = useCallback((): Promise<boolean> => {
        clearTimeout(timer.current);
        timer.current = undefined;
        const isRefused = ([question, raw]: [string, string]) =>
            refused.current.get(question)?.raw === raw;

        function fail(batch: ReadonlyMap<string, string>, error: unknown) {
            const { status, code, retryAfter } =
                error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN');
            if (closed.includes(code)) {
                store.clear();
                setLast({ state: 'closed', error });
                void queries.invalidateQueries({ queryKey: key });
            } else if (expired.includes(code)) {
                setLast({ state: 'expired', error });
            } else if (status === null || status === 429 || status >= 500) {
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
            } else {
                // After a 401 the session gate takes over, and the answers stay for next time.
                for (const [question, raw] of batch)
                    refused.current.set(question, { raw, error });
                setLast({ state: 'failed', error });
            }
        }
        async function run() {
            const tried = new Set<string>();
            for (;;) {
                // Read only now: another tab may have sent some while this one waited.
                const batch = new Map(
                    [...store.read()]
                        .filter((item) => !tried.has(item[0]))
                        .filter((item) => !isRefused(item))
                        .slice(0, batchSize),
                );
                if (!batch.size) break;
                setLast({ state: 'saving' });
                try {
                    const saved = await mutateAsync(batch);
                    // A read that started earlier may not know these answers.
                    void queries.cancelQueries({ queryKey: key });
                    keep(saved);
                    store.settle(batch);
                } catch (error) {
                    fail(batch, error);
                    return false;
                }
                for (const question of batch.keys()) tried.add(question);
                earliest.current = 0;
                setSavedAt(new Date());
            }
            if (tried.size) {
                const stuck = [...store.read()].find(isRefused);
                setLast(
                    stuck
                        ? {
                              state: 'failed',
                              error: refused.current.get(stuck[0])!.error,
                          }
                        : { state: 'saved' },
                );
            }
            return true;
        }
        turn.current = turn.current.then(() =>
            alone(`bandup.attempt.${id}`, run),
        );
        return turn.current;
    }, [id, key, keep, store, queries, mutateAsync]);

    const schedule = useCallback(
        (ms: number) => {
            clearTimeout(timer.current);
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
            if (store.read().size) void send();
        };
        const unsubscribe = store.subscribe((change) => {
            if (change && !change.removed && !timer.current)
                // The tab that wrote it sends it, unless it was closed first.
                schedule(retryAfterMs);
        });
        const onOnline = () => {
            earliest.current = 0;
            void send();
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
        if (questions) store.keepOnly(questions);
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
    }, [store, send, schedule, questions]);

    const answers = useMemo(() => {
        const all = new Map<string, Answer>();
        for (const section of attempt.sections)
            for (const saved of section.answers)
                all.set(saved.questionId, {
                    choices: saved.choices,
                    text: saved.text ?? '',
                    markedForReview: saved.markedForReview,
                });
        for (const [question, raw] of pending)
            all.set(question, parseAnswer(raw)!);
        return all;
    }, [attempt, pending]);

    function change(questionId: string, patch: Partial<Answer>) {
        const raw = store.read().get(questionId);
        const now = raw ? parseAnswer(raw)! : answers.get(questionId);
        const next = { ...blank, ...now, ...patch };
        store.write(questionId, { ...next, text: cleanText(next.text) });
        schedule(1000);
    }

    /** Sends everything now. True once nothing is left. */
    async function flush() {
        earliest.current = 0;
        refused.current.clear();
        while (await send()) if (!store.read().size) return true;
        return false;
    }

    const over = last.state === 'closed' || last.state === 'expired';
    const state: SaveState =
        over || last.state === 'saving'
            ? last.state
            : !pending.size
              ? 'saved'
              : last.state === 'saved'
                ? 'waiting'
                : last.state;
    return {
        answers,
        change,
        state,
        savedAt,
        unsent: [...pending.keys()],
        /** What was not sent, to hand in together with everything else. */
        rest: () => asItems(store.read()),
        error: last.error,
        /** False when this browser keeps nothing, so closing the page loses what was not sent. */
        durable: store.durable,
        flush,
        /** Forgets what was not sent, once the attempt is over. */
        clear: store.clear,
    };
}

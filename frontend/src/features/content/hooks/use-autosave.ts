import { useMutation } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { ApiError } from '@/lib/api/errors';
import { getTest, saveTest, type Problem, type TestDraft } from '../api/tests';
import { titleSchema } from '../schemas/test';
import {
    adoptMediaIds,
    rebaseMedia,
    toForm,
    toRequest,
    type TestForm,
} from '../utils/test-form';
import { useToast } from './use-toast';

const pause = 2000;

type Status = {
    /** `conflict`: another tab saved. `closed`: the test is no longer a draft, or is gone. */
    state: 'saved' | 'dirty' | 'saving' | 'failed' | 'conflict' | 'closed';
    savedAt: Date | null;
    error: unknown;
    problems: Problem[];
};

let leaving: Promise<unknown> = Promise.resolve();
/** Resolves when the page that was just left has saved. Reading a test earlier gives old text. */
export const lastSave = () => leaving;

/**
 * Saves the form 2 seconds after the last change, one request at a time. `test` is what the form
 * started from; later ones are ignored.
 */
export function useAutosave(form: UseFormReturn<TestForm>, test: TestDraft) {
    const toast = useToast();
    // A mutation, so that a 401 ends the session like everywhere else.
    const { mutateAsync: send } = useMutation({
        mutationFn: (input: Parameters<typeof saveTest>) => saveTest(...input),
    });
    const [status, show] = useState<Status>({
        state: 'saved',
        savedAt: null,
        error: null,
        problems: test.problems,
    });
    const own = useRef({
        version: test.editVersion,
        title: test.title,
        problems: test.problems,
        /** The author changed something since the last save was sent. */
        changed: false,
        /** After a conflict or when the test is closed. */
        stopped: false,
        /** The hook itself is writing to the form. */
        quiet: false,
        running: null as Promise<boolean> | null,
        timer: undefined as ReturnType<typeof setTimeout> | undefined,
    });

    function write(change: () => void) {
        own.current.quiet = true;
        change();
        own.current.quiet = false;
    }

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
        const sent = structuredClone(form.getValues());
        // The server refuses an empty title. The rest is still worth saving.
        const title = titleSchema.safeParse(sent.title).data ?? now.title;
        now.changed = false;
        show((before) => ({ ...before, state: 'saving' }));
        try {
            const saved = await send([
                test.id,
                now.version,
                toRequest({ ...sent, title }),
            ]);
            now.version = saved.editVersion;
            now.title = title;
            now.problems = saved.problems;
            const next = adoptMediaIds(form.getValues(), sent, saved);
            // Only the files: writing the texts back would move the caret.
            write(() => writeMedia(form, next));
            show({
                state: now.changed ? 'dirty' : 'saved',
                savedAt: new Date(),
                error: null,
                problems: saved.problems,
            });
            return true;
        } catch (error) {
            now.changed = true;
            fail(error);
            return false;
        }
    }

    function fail(error: unknown) {
        const { status, code } =
            error instanceof ApiError ? error : { status: null, code: '' };
        const state =
            code === 'TEST_CHANGED'
                ? 'conflict'
                : code === 'TEST_NOT_EDITABLE' || status === 404
                  ? 'closed'
                  : 'failed';
        own.current.stopped = state !== 'failed';
        show((before) => ({ ...before, state, error }));
    }

    /** Saves what is left and answers what still blocks publishing. Null when it could not. */
    async function flush() {
        const now = own.current;
        await now.running;
        while (now.changed && !now.stopped) if (!(await save())) return null;
        return now.stopped ? null : now.problems;
    }

    /** Reads what another tab saved. Null when it cannot be edited any more. */
    async function readLatest() {
        try {
            const latest = await getTest('my', test.id);
            if (latest.status !== 'DRAFT')
                throw new ApiError(409, 'TEST_NOT_EDITABLE');
            Object.assign(own.current, {
                version: latest.editVersion,
                title: latest.title,
                problems: latest.problems,
                stopped: false,
            });
            return latest;
        } catch (error) {
            if (
                error instanceof ApiError &&
                (error.status === 404 || error.status === 409)
            )
                fail(error);
            // Still in conflict: the author can choose again.
            else show((before) => ({ ...before, error }));
            return null;
        }
    }

    /** Drops what this tab did not save. */
    async function takeLatest() {
        const latest = await readLatest();
        if (!latest) return;
        own.current.changed = false;
        write(() => form.reset(toForm(latest)));
        show({
            state: 'saved',
            savedAt: null,
            error: null,
            problems: latest.problems,
        });
    }

    /** Saves this tab over the other one. Answers how many files the other tab had removed. */
    async function keepMine() {
        const latest = await readLatest();
        if (!latest) return 0;
        const { form: mine, dropped } = rebaseMedia(form.getValues(), latest);
        write(() => writeMedia(form, mine));
        await save();
        return dropped;
    }

    /** Submitting checks the test again, and its answer is the newest. */
    function report(problems: Problem[]) {
        own.current.problems = problems;
        show((before) => ({ ...before, problems }));
    }

    const changed = useEffectEvent(() => {
        const now = own.current;
        if (now.quiet) return;
        now.changed = true;
        if (now.stopped) return;
        show((before) =>
            before.state === 'dirty' || now.running
                ? before
                : { ...before, state: 'dirty' },
        );
        schedule();
    });
    const leave = useEffectEvent(() => {
        const now = own.current;
        clearTimeout(now.timer);
        if (!now.changed && !now.running) return;
        leaving = flush().then((done) => {
            if (!done) toast.error(new ApiError(null, 'DRAFT_NOT_SAVED'));
        });
    });
    useEffect(() => {
        const unsubscribe = form.subscribe({
            formState: { values: true },
            callback: () => changed(),
        });
        const hold = (event: BeforeUnloadEvent) => {
            if (own.current.changed || own.current.running)
                event.preventDefault();
        };
        window.addEventListener('beforeunload', hold);
        return () => {
            unsubscribe();
            window.removeEventListener('beforeunload', hold);
            leave();
        };
    }, [form]);

    return { ...status, flush, report, takeLatest, keepMine };
}

/** Lists are written whole: a list that lost a file has fewer items than the form. */
function writeMedia(form: UseFormReturn<TestForm>, { sections }: TestForm) {
    sections.forEach((section, i) => {
        form.setValue(`sections.${i}.media`, section.media);
        section.groups.forEach((group, j) => {
            form.setValue(`sections.${i}.groups.${j}.media`, group.media);
            group.questions.forEach((question, k) =>
                form.setValue(
                    `sections.${i}.groups.${j}.questions.${k}.media`,
                    question.media,
                ),
            );
        });
    });
}

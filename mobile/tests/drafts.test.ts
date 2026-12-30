import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../frontend/src/lib/api/errors';
import type { AnswerItem, Attempt } from '~/features/tests/api';
import { createDrafts } from '~/features/tests/drafts';
import { savedAnswers, type Answer } from '~/features/tests/questions';

vi.mock('~/lib/api/client', () => ({ http: {} }));

function phone() {
    const map = new Map<string, string>();
    return {
        map,
        full: false,
        keys: () => [...map.keys()],
        get: (key: string) => map.get(key) ?? null,
        set(key: string, value: string) {
            if (this.full) throw new Error('disk full');
            map.set(key, value);
        },
        remove: (key: string) => void map.delete(key),
    };
}

/** Keeps the last answer to each question, as Spring does. */
function server() {
    const saved = new Map<string, AnswerItem>();
    const batches: AnswerItem[][] = [];
    const next: (Error | 'lost')[] = [];
    /** Set to hold the next answer back until it is called. */
    const held: { release?: () => void; hold: boolean } = { hold: false };
    return {
        saved,
        batches,
        next,
        held,
        async send(answers: AnswerItem[]): Promise<Attempt> {
            batches.push(answers);
            const fault = next.shift();
            if (held.hold) {
                held.hold = false;
                await new Promise<void>((done) => (held.release = done));
            }
            if (fault instanceof Error) throw fault;
            for (const answer of answers) saved.set(answer.questionId, answer);
            // It arrived, but the answer to it did not.
            if (fault === 'lost') throw new ApiError(null, 'NETWORK_ERROR');
            return {
                sections: [
                    {
                        answers: [...saved.values()].map((answer) => ({
                            choices: [],
                            text: null,
                            markedForReview: false,
                            answeredAt: null,
                            ...answer,
                        })),
                    },
                ],
            } as unknown as Attempt;
        },
    };
}

function open(
    storage = phone(),
    { spring = server(), userId = 'lan', attemptId = 'a1' } = {},
) {
    const seen = { attempt: undefined as Attempt | undefined, closed: 0 };
    const drafts = createDrafts({
        userId,
        attemptId,
        storage,
        send: spring.send,
        onSaved: (attempt) => (seen.attempt = attempt),
        onClosed: () => seen.closed++,
    });
    void drafts.open();
    return { drafts, storage, spring, seen, state: () => drafts.store.get() };
}
const answer = (text: string, more: Partial<Answer> = {}): Answer => ({
    choices: [],
    text,
    markedForReview: false,
    ...more,
});
const offline = () => new ApiError(null, 'NETWORK_ERROR');

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('saving answers', () => {
    it('keeps a change on the phone at once and sends the last one a second later', async () => {
        const { drafts, storage, spring, state } = open();
        drafts.change('q1', answer('r'));
        drafts.change('q1', answer('ri'));
        drafts.change('q1', answer('rice'));
        expect([...storage.map.values()].join()).toContain('rice');
        expect(state().state).toBe('waiting');
        expect(spring.batches).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1000);
        expect(spring.batches).toEqual([
            [{ questionId: 'q1', ...answer('rice') }],
        ]);
        expect(state().state).toBe('saved');
        expect(storage.map.size).toBe(0);
    });
    it('shows no older answer in between', async () => {
        const { drafts, seen, state } = open();
        const shown: (string | undefined)[] = [];
        drafts.store.subscribe(() =>
            shown.push(
                (
                    state().pending.get('q1') ??
                    (seen.attempt && savedAnswers(seen.attempt).get('q1'))
                )?.text,
            ),
        );
        drafts.change('q1', answer('rice'));
        await vi.advanceTimersByTimeAsync(1000);
        expect(new Set(shown)).toEqual(new Set(['rice']));
    });
    it('does not lose what was typed while it was sending', async () => {
        const { drafts, spring, state } = open();
        spring.held.hold = true;
        drafts.change('q1', answer('ri'));
        await vi.advanceTimersByTimeAsync(1000);
        drafts.change('q1', answer('rice'));
        spring.held.release!();
        await vi.advanceTimersByTimeAsync(0);
        expect(spring.batches.map(([{ text }]) => text)).toEqual([
            'ri',
            'rice',
        ]);
        expect(spring.saved.get('q1')?.text).toBe('rice');
        expect(state().state).toBe('saved');
    });
    it('sends more than a hundred answers in several requests', async () => {
        const { drafts, spring, state } = open();
        for (let i = 0; i < 130; i++) drafts.change(`q${i}`, answer('x'));
        expect(await drafts.flush()).toBe(true);
        expect(spring.batches.map(({ length }) => length)).toEqual([100, 30]);
        expect(state().pending.size).toBe(0);
    });
    it('leaves out what the server cannot store', async () => {
        const { drafts, spring } = open();
        drafts.change('q1', answer('a\0b\uD83D'));
        await drafts.flush();
        expect(spring.saved.get('q1')?.text).toBe('ab\uFFFD');
    });
});

describe('without a network', () => {
    it('keeps the answers and sends them once it is back', async () => {
        const { drafts, spring, state } = open();
        spring.next.push(offline());
        drafts.change('q1', answer('rice'));
        await vi.advanceTimersByTimeAsync(1000);
        expect(state().state).toBe('offline');
        // Another answer does not make it ask before it is time.
        drafts.change('q2', answer('tea'));
        await vi.advanceTimersByTimeAsync(10_000);
        expect(spring.batches).toHaveLength(1);
        await vi.advanceTimersByTimeAsync(5_000);
        expect([...spring.saved.keys()]).toEqual(['q1', 'q2']);
        expect(state().state).toBe('saved');
    });
    it('may send an answer twice when only the reply was lost', async () => {
        const { drafts, spring, state } = open();
        spring.next.push('lost');
        drafts.change('q1', answer('rice'));
        await vi.advanceTimersByTimeAsync(1000);
        expect(state().pending.size).toBe(1);
        await vi.advanceTimersByTimeAsync(15_000);
        expect(spring.batches[1]).toEqual(spring.batches[0]);
        expect(spring.saved.size).toBe(1);
        expect(state().state).toBe('saved');
    });
    it('waits as long as the server says', async () => {
        const { drafts, spring } = open();
        spring.next.push(new ApiError(429, 'RATE_LIMITED', undefined, 40));
        drafts.change('q1', answer('rice'));
        await vi.advanceTimersByTimeAsync(39_000);
        expect(spring.batches).toHaveLength(1);
        await vi.advanceTimersByTimeAsync(3_000);
        expect(spring.batches).toHaveLength(2);
    });
    it('goes on after the app was killed, and only for the same learner and attempt', async () => {
        const storage = phone();
        const first = open(storage);
        first.spring.next.push(offline());
        first.drafts.change('q1', answer('rice', { markedForReview: true }));
        await vi.advanceTimersByTimeAsync(1000);
        first.spring.next.push(offline());
        await first.drafts.close();

        const other = open(storage, { userId: 'minh' });
        const elsewhere = open(storage, { attemptId: 'a2' });
        expect(other.state().pending.size).toBe(0);
        expect(elsewhere.state().pending.size).toBe(0);
        await vi.runAllTimersAsync();
        expect(other.spring.batches).toHaveLength(0);

        const spring = server();
        const again = open(storage, { spring });
        expect(again.state().pending.get('q1')?.text).toBe('rice');
        await vi.advanceTimersByTimeAsync(0);
        expect(spring.saved.get('q1')).toMatchObject({
            text: 'rice',
            markedForReview: true,
        });
        expect(storage.map.size).toBe(0);
    });
    it('stops trying when the learner has left, and starts again when they are back', async () => {
        const { drafts, spring, state } = open();
        spring.next.push(offline());
        drafts.change('q1', answer('rice'));
        expect(await drafts.close()).toBe(false);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(spring.batches).toHaveLength(1);
        await drafts.open();
        expect(state().state).toBe('saved');
    });
    it('says so when the phone cannot keep anything', async () => {
        const { drafts, storage, state } = open();
        storage.full = true;
        drafts.change('q1', answer('rice'));
        expect(state().durable).toBe(false);
        await drafts.flush();
        expect(state().durable).toBe(true);
    });
    it('ignores what it did not write', () => {
        const storage = phone();
        storage.map.set('attempt.lan.a1.q1', '{"text":1}');
        storage.map.set('attempt.lan.a1.q2', 'nonsense');
        expect(open(storage).state().pending.size).toBe(0);
    });
});

describe('refusals', () => {
    it('forgets the answers when the attempt was handed in on another device', async () => {
        const { drafts, spring, storage, seen, state } = open();
        spring.next.push(new ApiError(409, 'ATTEMPT_CLOSED'));
        drafts.change('q1', answer('rice'));
        expect(await drafts.flush()).toBe(false);
        expect(state().state).toBe('closed');
        expect(seen.closed).toBe(1);
        expect(storage.map.size).toBe(0);
    });
    it('keeps the answers that came too late, to show them', async () => {
        const { drafts, spring, state } = open();
        spring.next.push(new ApiError(409, 'ATTEMPT_EXPIRED'));
        drafts.change('q1', answer('rice'));
        expect(await drafts.flush()).toBe(false);
        expect(state().state).toBe('expired');
        expect(state().pending.get('q1')?.text).toBe('rice');
    });
    it('does not send the same refused answer again by itself', async () => {
        const { drafts, spring, state } = open();
        spring.next.push(new ApiError(400, 'INVALID_REQUEST'));
        drafts.change('q1', answer('rice'));
        await vi.advanceTimersByTimeAsync(60_000);
        expect(spring.batches).toHaveLength(1);
        expect(state().state).toBe('failed');
        // Another answer still goes through.
        drafts.change('q2', answer('tea'));
        await vi.advanceTimersByTimeAsync(1000);
        expect([...spring.saved.keys()]).toEqual(['q2']);
        expect(state().state).toBe('failed');
        expect(await drafts.flush()).toBe(true);
        expect(state().state).toBe('saved');
    });
    it('keeps the answers for next time when the session has ended', async () => {
        const { drafts, spring, storage } = open();
        spring.next.push(new ApiError(401, 'UNAUTHORIZED'));
        drafts.change('q1', answer('rice'));
        await vi.advanceTimersByTimeAsync(60_000);
        expect(spring.batches).toHaveLength(1);
        expect(storage.map.size).toBe(1);
    });
});

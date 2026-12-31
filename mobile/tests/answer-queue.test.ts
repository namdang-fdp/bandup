import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError } from '../../frontend/src/lib/api/errors';
import {
    createAnswerQueue,
    type KeyValue,
} from '~/features/vocabulary/answer-queue';
import type { Answer, VocabCard } from '~/features/vocabulary/api';

vi.mock('~/lib/api/client', () => ({ http: {} }));

const phone = () => {
    const map = new Map<string, string>();
    return {
        map,
        full: false as boolean,
        keys: () => [...map.keys()],
        get: (key: string) => map.get(key) ?? null,
        set(key: string, value: string) {
            if (this.full) throw new Error('disk full');
            map.set(key, value);
        },
        remove: (key: string) => void map.delete(key),
    } satisfies KeyValue & { map: Map<string, string>; full: boolean };
};

/** Counts each answer once, by its id, as Spring does. */
function server() {
    const counted = new Map<string, Answer>();
    const batches: { deckId: string; ids: string[] }[] = [];
    const next: (Error | 'lost')[] = [];
    return {
        counted,
        batches,
        next,
        async send(deckId: string, answers: Answer[]): Promise<VocabCard[]> {
            batches.push({
                deckId,
                ids: answers.map(({ answerId }) => answerId),
            });
            const fault = next.shift();
            if (fault instanceof Error) throw fault;
            for (const answer of answers) counted.set(answer.answerId, answer);
            // It arrived, but the answer to it did not.
            if (fault === 'lost') throw new ApiError(null, 'NETWORK_ERROR');
            return [];
        },
    };
}

let ids = 0;
function open(storage = phone(), userId = 'lan', spring = server()) {
    const events: string[] = [];
    const queue = createAnswerQueue({
        userId,
        storage,
        send: spring.send,
        uuid: () => `id-${ids++}`,
        onArrived: (deck) => events.push(`arrived ${deck}`),
        onDeckChanged: (deck) => events.push(`changed ${deck}`),
        onDeckGone: (deck) => events.push(`gone ${deck}`),
    });
    return { queue, storage, spring, events, state: () => queue.store.get() };
}
const answer = (itemId: string, more: Partial<Answer> = {}) => ({
    itemId,
    direction: 'EN_VI' as const,
    activity: 'FLASHCARD' as const,
    rating: 'GOOD' as const,
    ...more,
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('sends the answers of ten seconds together', async () => {
    const { queue, spring, state, storage } = open();
    queue.add('deck', [answer('a')]);
    await vi.advanceTimersByTimeAsync(5000);
    queue.add('deck', [answer('b')]);
    expect(spring.batches).toHaveLength(0);
    expect(state().state).toBe('waiting');
    await vi.advanceTimersByTimeAsync(5000);
    expect(spring.batches).toHaveLength(1);
    expect(spring.counted.size).toBe(2);
    expect(state().state).toBe('saved');
    expect(storage.map.size).toBe(0);
});

test('an answer whose reply was lost is sent again and counts once', async () => {
    const { queue, spring, state } = open();
    spring.next.push('lost');
    queue.add('deck', [answer('a')]);
    await queue.flush();
    expect(state()).toMatchObject({ state: 'offline' });
    expect(state().pending).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(spring.batches).toHaveLength(2);
    expect(spring.batches[0]).toEqual(spring.batches[1]);
    expect(spring.counted.size).toBe(1);
    expect(state().state).toBe('saved');
});

test('answers survive closing the app and keep their order', async () => {
    const first = open();
    first.spring.next.push(new ApiError(null, 'NETWORK_ERROR'));
    first.queue.add('deck', [answer('a', { rating: 'AGAIN' }), answer('a')]);
    await first.queue.flush();
    first.queue.close();
    const second = open(first.storage);
    await second.queue.flush();
    expect(
        [...second.spring.counted.values()].map(({ rating }) => rating),
    ).toEqual(['AGAIN', 'GOOD']);
});

test('the next learner on this phone neither sees nor sends them', async () => {
    const lan = open();
    lan.spring.next.push(new ApiError(401, 'UNAUTHORIZED'));
    lan.queue.add('deck', [answer('a')]);
    await lan.queue.flush();
    lan.queue.close();
    const minh = open(lan.storage, 'minh');
    expect(minh.state().pending).toHaveLength(0);
    await minh.queue.flush();
    expect(minh.spring.batches).toHaveLength(0);
    expect(open(lan.storage).state().pending).toHaveLength(1);
});

test('a closed queue sends nothing more', async () => {
    const { queue, spring } = open();
    queue.add('one', [answer('a')]);
    queue.add('two', [answer('b')]);
    const sending = queue.flush();
    queue.close();
    await sending;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(spring.batches.map(({ deckId }) => deckId)).toEqual(['one']);
});

test('drops answers about deleted cards and sends the rest', async () => {
    const { queue, spring, events } = open();
    spring.next.push(
        new ApiError(409, 'CARDS_GONE', { itemIds: ['gone', 'mistaken'] }),
    );
    queue.add('deck', [
        answer('gone'),
        answer('a', { confusedItemId: 'mistaken' }),
    ]);
    await queue.flush();
    expect([...spring.counted.values()]).toMatchObject([{ itemId: 'a' }]);
    expect([...spring.counted.values()][0].confusedItemId).toBeUndefined();
    expect(events).toEqual(['changed deck', 'arrived deck']);
});

test('a deleted deck does not hold up the others', async () => {
    const { queue, spring, events, state } = open();
    spring.next.push(new ApiError(404, 'NOT_FOUND'));
    queue.add('gone', [answer('a')]);
    queue.add('deck', [answer('b')]);
    await queue.flush();
    expect(events).toEqual(['gone gone', 'arrived deck']);
    expect(state().state).toBe('saved');
});

test('waits as long as the server asks for', async () => {
    const { queue, spring } = open();
    spring.next.push(new ApiError(429, 'RATE_LIMITED', undefined, 40));
    queue.add('deck', [answer('a')]);
    await queue.flush();
    queue.add('deck', [answer('b')]);
    await vi.advanceTimersByTimeAsync(39_000);
    expect(spring.batches).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(spring.counted.size).toBe(2);
});

test('refused answers wait until the learner tries again', async () => {
    const { queue, spring, state } = open();
    spring.next.push(new ApiError(400, 'INVALID_REQUEST'));
    queue.add('deck', [answer('a')]);
    await queue.flush();
    expect(state().state).toBe('refused');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(spring.batches).toHaveLength(1);
    await queue.retry();
    expect(state().state).toBe('saved');
});

test('says when the phone cannot keep an answer, and still sends it', async () => {
    const { queue, storage, spring, state } = open();
    storage.full = true;
    queue.add('deck', [answer('a')]);
    expect(state().durable).toBe(false);
    await queue.flush();
    expect(spring.counted.size).toBe(1);
    expect(state().durable).toBe(true);
});

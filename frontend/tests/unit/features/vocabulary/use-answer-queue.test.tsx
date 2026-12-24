// @vitest-environment jsdom
import type { QueryClient } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/vocabulary/api/decks';
import {
    useAnswerQueue,
    type AnswerQueue,
} from '@/features/vocabulary/hooks/use-answer-queue';
import { deckKey, useDeck } from '@/features/vocabulary/hooks/use-decks';
import { ApiError } from '@/lib/api/errors';
import { setup } from '../../render';
import { deck, server, words } from './fixtures';

vi.mock('@/features/vocabulary/api/decks');
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const screen = setup();
const send = vi.mocked(api.sendAnswers);
let backend: ReturnType<typeof server>;
let queue: AnswerQueue;
let client: QueryClient;
let user = 0;

function Screen() {
    const now = useAnswerQueue();
    useDeck('d-1');
    // eslint-disable-next-line react-hooks/globals -- the test drives the hook from outside
    queue = now;
    return null;
}
/** A new user each time: the store of a user lives as long as the tab. */
const open = async (id = `u-${user}`) => {
    client = await screen.render(<Screen />, { id });
};
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const answer = (itemId = 'c-commute', changes: object = {}) => ({
    itemId,
    direction: 'EN_VI' as const,
    activity: 'FLASHCARD' as const,
    rating: 'GOOD' as const,
    ...changes,
});
const add = (...answers: ReturnType<typeof answer>[]) =>
    act(async () => queue.add('d-1', answers));
const event = (target: Window | Document, event: Event) =>
    act(async () => void target.dispatchEvent(event));
const kept = () => Object.keys(localStorage).length;
const offline = new ApiError(null, 'NETWORK_ERROR');

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    localStorage.clear();
    user++;
    backend = server(deck());
    vi.mocked(api.getDeck).mockImplementation(async () => backend.deck);
    send.mockImplementation(backend.send);
});
afterEach(() => vi.useRealTimers());

it('keeps an answer at once and sends it ten seconds later', async () => {
    await open();
    await add(answer());
    expect(kept()).toBe(1);
    expect(queue.state).toBe('waiting');
    await wait(9_000);
    await add(answer('c-landfill'));
    expect(send).not.toHaveBeenCalled();
    await wait(1_000);
    expect(send).toHaveBeenCalledOnce();
    expect(backend.answers.map(({ itemId }) => itemId)).toEqual([
        'c-commute',
        'c-landfill',
    ]);
    expect(kept()).toBe(0);
    expect(queue.state).toBe('saved');
    expect(client.getQueryData<api.Deck>(deckKey('d-1'))).toEqual(backend.deck);
});

it('sends a hundred at a time, in the order they were given', async () => {
    await open();
    const cards = words();
    const ids = Array.from({ length: 250 }, (_, i) => cards[i % 4].id);
    await add(...ids.map((id) => answer(id)));
    await act(async () => queue.flush());
    expect(send.mock.calls.map(([, batch]) => batch.length)).toEqual([
        100, 100, 50,
    ]);
    expect(backend.answers.map(({ itemId }) => itemId)).toEqual(ids);
});

it('counts once when the reply is lost', async () => {
    send.mockImplementationOnce(async (...args) => {
        await backend.send(...args);
        throw offline;
    });
    await open();
    await add(answer());
    await wait(10_000);
    expect(queue.state).toBe('offline');
    expect(kept()).toBe(1);
    await wait(15_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
    expect(backend.answers).toHaveLength(1);
    expect(queue.state).toBe('saved');
});

it('goes on as soon as the network is back', async () => {
    send.mockRejectedValueOnce(offline);
    await open();
    await add(answer());
    await wait(10_000);
    await event(window, new Event('online'));
    expect(backend.answers).toHaveLength(1);
});

it('sends when the page is hidden and when it is left', async () => {
    await open();
    await add(answer());
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await event(document, new Event('visibilitychange'));
    expect(backend.answers).toHaveLength(1);
    await add(answer());
    await screen.render(null);
    await wait(0);
    expect(backend.answers).toHaveLength(2);
});

it('sends what an earlier visit left, for every deck', async () => {
    send.mockRejectedValue(offline);
    await open();
    await add(answer());
    await act(async () => queue.add('d-2', [answer()]));
    await screen.render(null);
    await wait(0);
    send.mockReset();
    send.mockResolvedValue([]);
    await open();
    await wait(0);
    expect(send.mock.calls.map(([id]) => id)).toEqual(['d-1', 'd-2']);
    expect(kept()).toBe(0);
});

it('never touches the answers of someone else', async () => {
    send.mockRejectedValue(offline);
    await open('first');
    await add(answer());
    await screen.render(null);
    await wait(0);
    send.mockClear();
    await open('second');
    await wait(60_000);
    expect(send).not.toHaveBeenCalled();
    expect(queue.pending).toEqual([]);
    expect(kept()).toBe(1);
});

it.each([
    [429, 'waiting', 40],
    [503, 'failed', undefined],
])('waits after a %i', async (status, state, retryAfter) => {
    send.mockRejectedValueOnce(
        new ApiError(status, 'X', undefined, retryAfter),
    );
    await open();
    await add(answer());
    await wait(10_000);
    expect(queue.state).toBe(state);
    const pause = (retryAfter ?? 15) * 1000;
    await add(answer());
    await wait(pause - 1);
    expect(send).toHaveBeenCalledOnce();
    await wait(1);
    expect(backend.answers).toHaveLength(2);
});

it('keeps the answers when the session has ended', async () => {
    send.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED'));
    await open();
    await add(answer());
    await wait(120_000);
    expect(send).toHaveBeenCalledOnce();
    expect(kept()).toBe(1);
});

it.each([
    [400, 1],
    [403, 2],
])('stops after a %i until asked again', async (status, tries) => {
    for (let i = 0; i < tries; i++)
        send.mockRejectedValueOnce(new ApiError(status, 'INVALID_REQUEST'));
    await open();
    await add(answer());
    await wait(120_000);
    expect(send).toHaveBeenCalledTimes(tries);
    expect(queue.state).toBe('refused');
    expect(kept()).toBe(1);
    await act(async () => queue.retry());
    expect(backend.answers).toHaveLength(1);
    expect(queue.state).toBe('saved');
});

it('sends again at once when only the token was old', async () => {
    send.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN'));
    await open();
    await add(answer());
    await wait(10_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(backend.answers).toHaveLength(1);
    expect(queue.state).toBe('saved');
});

it('drops the answers of a deleted deck, says so once and sends the rest', async () => {
    send.mockImplementation(async (id, answers) => {
        if (id === 'gone') throw new ApiError(404, 'NOT_FOUND');
        return backend.send(id, answers);
    });
    await open();
    await act(async () => queue.add('gone', [answer(), answer()]));
    await add(answer());
    await wait(10_000);
    expect(toast.error).toHaveBeenCalledOnce();
    expect(backend.answers).toHaveLength(1);
    expect(kept()).toBe(0);
});

it('drops only what is about a deleted card', async () => {
    await open();
    backend.deck = deck(words().slice(0, 2));
    await add(
        answer('c-renewable'),
        answer('c-commute', {
            activity: 'CHOICE',
            rating: 'AGAIN',
            confusedItemId: 'c-cut-down-on',
        }),
        answer('c-landfill'),
    );
    await wait(10_000);
    expect(
        backend.answers.map(({ itemId, confusedItemId }) => [
            itemId,
            confusedItemId,
        ]),
    ).toEqual([
        ['c-commute', undefined],
        ['c-landfill', undefined],
    ]);
    expect(kept()).toBe(0);
    expect(client.getQueryData<api.Deck>(deckKey('d-1'))?.items).toHaveLength(
        2,
    );
});

it.each([[undefined], [{ itemIds: ['c-unknown'] }]])(
    'does not go round in circles over details %j',
    async (details) => {
        send.mockRejectedValue(new ApiError(409, 'CARDS_GONE', details));
        await open();
        await add(answer());
        await wait(120_000);
        expect(send).toHaveBeenCalledOnce();
        expect(queue.state).toBe('refused');
    },
);

it('still works when the browser stores nothing, but holds the tab', async () => {
    const closing = () => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    };
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
    });
    await open();
    expect(closing()).toBe(false);
    await add(answer());
    expect(queue.durable).toBe(false);
    expect(closing()).toBe(true);
    await wait(10_000);
    expect(backend.answers).toHaveLength(1);
    expect(closing()).toBe(false);
});

it('cleans a typed answer the server would refuse', async () => {
    await open();
    await add(
        answer('c-commute', {
            activity: 'TYPING',
            rating: 'AGAIN',
            typedAnswer: 'a\0b\uD83D',
        }),
    );
    await wait(10_000);
    expect(backend.answers[0].typedAnswer).toBe('ab\uFFFD');
});

it('reads the deck again when another tab has sent an answer', async () => {
    await open();
    await add(answer());
    const key = Object.keys(localStorage)[0];
    localStorage.removeItem(key);
    vi.mocked(api.getDeck).mockClear();
    await event(window, new StorageEvent('storage', { key, newValue: null }));
    await wait(0);
    expect(queue.pending).toEqual([]);
    expect(api.getDeck).toHaveBeenCalledOnce();
});

it('keeps what two tabs write at the same moment', async () => {
    const tab = async () => {
        vi.resetModules();
        const { answerStore } =
            await import('@/features/vocabulary/utils/answer-store');
        return answerStore('u-tabs');
    };
    const [one, two] = [await tab(), await tab()];
    expect(one).not.toBe(two);
    const given = (answerId: string) => ({
        ...answer(),
        answerId,
        answeredAt: '2026-12-24T01:00:00Z',
    });
    one.read();
    two.read();
    one.add('d-1', [given('a')]);
    two.add('d-1', [given('b')]);
    one.add('d-1', [given('c')]);
    const ids = ['a', 'b', 'c'];
    for (const store of [one, two])
        expect(store.read().map(({ answer }) => answer.answerId)).toEqual(ids);
});

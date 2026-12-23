// @vitest-environment jsdom
import type { QueryClient } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { useAnswers } from '@/features/practice/hooks/use-answers';
import { attemptKey, useAttempt } from '@/features/practice/hooks/use-attempts';
import { ApiError } from '@/lib/api/errors';
import { setup } from '../../render';
import { attempt, saved } from './fixtures';

vi.mock('@/features/practice/api/attempts');
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));

const screen = setup();
const save = vi.mocked(api.saveAnswers);
const get = vi.mocked(api.getAttempt);
let hook: ReturnType<typeof useAnswers>;
let client: QueryClient;

function Loaded({ data }: { data: api.Attempt }) {
    const answers = useAnswers(data);
    // eslint-disable-next-line react-hooks/globals -- the test drives the hook from outside
    hook = answers;
    return null;
}
function Screen() {
    const { data } = useAttempt('a-1');
    return data ? <Loaded data={data} /> : null;
}

/** What the server holds. */
let stored: Record<string, ReturnType<typeof saved>>;
const onServer = () => {
    const now = attempt();
    now.sections[0].answers = Object.values(stored);
    return now;
};
const open = async () => {
    client = await screen.render(<Screen />, { id: 'u-1' });
};
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const type = (id: string, text: string) =>
    act(async () => hook.change(id, { text }));
const sent = (call: number) =>
    save.mock.calls[call][1].map(({ questionId, text }) => [questionId, text]);
const key = (id: string) => `bandup.answer.u-1.a-1.${id}`;
const raw = (text: string) =>
    JSON.stringify({ choices: [], text, markedForReview: false });
const kept = () => Object.keys(localStorage).map((k) => k.split('.').at(-1));
const event = (target: Window | Document, event: Event) =>
    act(async () => void target.dispatchEvent(event));

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    localStorage.clear();
    stored = {};
    get.mockImplementation(async () => onServer());
    save.mockImplementation(async (_id, answers) => {
        for (const { questionId, text = null, ...rest } of answers)
            stored[questionId] = saved(questionId, { text, ...rest });
        return onServer();
    });
});
afterEach(() => vi.useRealTimers());

it('sends what changed once, a second after the last change', async () => {
    await open();
    expect(hook.state).toBe('saved');
    await type('q-1', 'a');
    await wait(400);
    await type('q-2', 'b');
    await wait(400);
    await type('q-3', 'c');
    expect(hook.state).toBe('waiting');
    await wait(999);
    expect(save).not.toHaveBeenCalled();
    await wait(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(sent(0)).toEqual([
        ['q-1', 'a'],
        ['q-2', 'b'],
        ['q-3', 'c'],
    ]);
    expect(hook.state).toBe('saved');
    expect(hook.savedAt).toBeInstanceOf(Date);
    expect(hook.answers.get('q-2')!.text).toBe('b');
    expect(kept()).toEqual([]);
});

it('keeps the other half of an answer that changes', async () => {
    stored['q-1'] = saved('q-1', { choices: ['B'] });
    await open();
    await act(async () => {
        hook.change('q-1', { markedForReview: true });
        hook.change('q-1', { text: 'both at once' });
    });
    expect(hook.answers.get('q-1')).toEqual({
        choices: ['B'],
        text: 'both at once',
        markedForReview: true,
    });
});

it('never sends characters the server refuses', async () => {
    await open();
    await type('q-1', 'a\0b\ud83d');
    await wait(1000);
    expect(sent(0)).toEqual([['q-1', 'ab\ufffd']]);
});

it('shows and sends what this machine still holds', async () => {
    stored['q-1'] = saved('q-1', { text: 'old' });
    localStorage.setItem(key('q-1'), raw('newer'));
    save.mockReturnValueOnce(new Promise(() => {}));
    await open();
    expect(hook.answers.get('q-1')!.text).toBe('newer');
    expect(sent(0)).toEqual([['q-1', 'newer']]);
    expect(hook.state).toBe('saving');
});

it('keeps what is typed while a save runs, and sends it next', async () => {
    let finish = () => {};
    save.mockImplementationOnce(
        () =>
            new Promise((done) => {
                stored['q-1'] = saved('q-1', { text: 'one' });
                const answer = onServer();
                finish = () => done(answer);
            }),
    );
    await open();
    await type('q-1', 'one');
    await wait(1000);
    await type('q-1', 'one two');
    await act(async () => finish());
    expect(hook.answers.get('q-1')!.text).toBe('one two');
    expect(save).toHaveBeenCalledTimes(1);
    await wait(1000);
    expect(sent(1)).toEqual([['q-1', 'one two']]);
    expect(hook.state).toBe('saved');
});

it('is not set back by a read that started before the save', async () => {
    stored['q-1'] = saved('q-1', { text: 'old' });
    await open();
    let late = () => {};
    const old = onServer();
    get.mockImplementationOnce(
        () => new Promise((done) => (late = () => done(old))),
    );
    act(() => void client.refetchQueries({ queryKey: attemptKey('a-1') }));
    await type('q-1', 'new');
    await wait(1000);
    await act(async () => late());
    await wait(0);
    expect(hook.answers.get('q-1')!.text).toBe('new');
});

it('follows another tab, also once that tab has sent it', async () => {
    stored['q-1'] = saved('q-1', { text: 'old' });
    await open();
    localStorage.setItem(key('q-1'), raw('theirs'));
    await event(
        window,
        new StorageEvent('storage', {
            key: key('q-1'),
            newValue: raw('theirs'),
        }),
    );
    expect(hook.answers.get('q-1')!.text).toBe('theirs');
    localStorage.removeItem(key('q-1'));
    await event(
        window,
        new StorageEvent('storage', {
            key: key('q-1'),
            oldValue: raw('theirs'),
            newValue: null,
        }),
    );
    expect(hook.answers.get('q-1')!.text).toBe('theirs');
    expect(save).not.toHaveBeenCalled();
});

it('sends for a tab that was closed before it could', async () => {
    await open();
    localStorage.setItem(key('q-1'), raw('theirs'));
    await event(
        window,
        new StorageEvent('storage', {
            key: key('q-1'),
            newValue: raw('theirs'),
        }),
    );
    await wait(14_999);
    expect(save).not.toHaveBeenCalled();
    await wait(1);
    expect(sent(0)).toEqual([['q-1', 'theirs']]);
});

it('waits while there is no network and sends when it is back', async () => {
    save.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    await type('q-1', 'a');
    await wait(1000);
    expect(hook.state).toBe('offline');
    expect(hook.unsent).toEqual(['q-1']);
    await type('q-2', 'b');
    await wait(5000);
    expect(save).toHaveBeenCalledTimes(1);
    await wait(9000);
    expect(save).toHaveBeenCalledTimes(1);
    await wait(1000);
    expect(save).toHaveBeenCalledTimes(2);
    save.mockImplementation(async () => onServer());
    await event(window, new Event('online'));
    expect(save).toHaveBeenCalledTimes(3);
    expect(sent(2).map(([id]) => id)).toEqual(['q-1', 'q-2']);
    expect(hook.state).toBe('saved');
});

it('tries again after a 503', async () => {
    save.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await open();
    await type('q-1', 'a');
    await wait(1000);
    expect(hook.state).toBe('failed');
    await wait(15_000);
    expect(hook.state).toBe('saved');
});

it('waits as long as a 429 says', async () => {
    save.mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED', undefined, 7));
    await open();
    await type('q-1', 'a');
    await wait(1000);
    expect(hook.state).toBe('waiting');
    await wait(6999);
    expect(save).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(hook.state).toBe('saved');
});

it('keeps the answers when the session has ended', async () => {
    save.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED'));
    await open();
    await type('q-1', 'a');
    await wait(1000);
    expect(client.getQueryData(['session'])).toBeNull();
    expect(kept()).toEqual(['q-1']);
    await wait(60_000);
    expect(save).toHaveBeenCalledTimes(1);
});

it.each([
    [400, 'INVALID_REQUEST'],
    [403, 'FORBIDDEN'],
])('does not repeat what was refused with %i', async (status, code) => {
    save.mockRejectedValueOnce(new ApiError(status, code));
    await open();
    await type('q-1', 'a');
    await wait(1000);
    expect(hook.state).toBe('failed');
    expect(hook.error).toMatchObject({ code });
    await wait(60_000);
    await event(window, new Event('online'));
    expect(save).toHaveBeenCalledTimes(1);
    expect(kept()).toEqual(['q-1']);
    await type('q-1', 'b');
    await wait(1000);
    expect(hook.state).toBe('saved');
});

it('says what came too late', async () => {
    save.mockRejectedValue(new ApiError(409, 'ATTEMPT_EXPIRED'));
    await open();
    await type('q-1', 'a');
    await type('q-3', 'c');
    await wait(1000);
    expect(hook.state).toBe('expired');
    expect(hook.unsent).toEqual(['q-1', 'q-3']);
    await wait(60_000);
    expect(save).toHaveBeenCalledTimes(1);
});

it('drops everything once the attempt is closed', async () => {
    save.mockRejectedValue(new ApiError(409, 'ATTEMPT_CLOSED'));
    await open();
    await type('q-1', 'a');
    get.mockResolvedValue(attempt({ status: 'GRADED' }));
    await wait(1000);
    expect(hook.state).toBe('closed');
    expect(kept()).toEqual([]);
    expect(client.getQueryData(attemptKey('a-1'))).toMatchObject({
        status: 'GRADED',
    });
});

it('sends at most 100 answers at a time', async () => {
    await open();
    await act(async () => {
        for (let i = 0; i < 101; i++) hook.change(`q-${i}`, { text: 'x' });
    });
    await wait(1000);
    expect(save.mock.calls.map(([, answers]) => answers.length)).toEqual([
        100, 1,
    ]);
    expect(hook.unsent).toEqual([]);
});

it('flushes at once and says whether everything arrived', async () => {
    await open();
    await type('q-1', 'a');
    let done: boolean | undefined;
    await act(async () => {
        done = await hook.flush();
    });
    expect(done).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    save.mockRejectedValue(new ApiError(403, 'FORBIDDEN'));
    await type('q-1', 'b');
    for (const calls of [2, 3]) {
        // Asking for it tries again, also what was refused before.
        await act(async () => {
            done = await hook.flush();
        });
        expect(done).toBe(false);
        expect(save).toHaveBeenCalledTimes(calls);
    }
});

it('sends the rest when the page is left', async () => {
    await open();
    await type('q-1', 'a');
    Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
    });
    await event(document, new Event('visibilitychange'));
    expect(save).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(document, 'visibilityState');
    await type('q-1', 'b');
    await screen.render(null);
    expect(sent(1)).toEqual([['q-1', 'b']]);
});

it('only stops the tab from closing when an answer would be lost', async () => {
    const leave = async () => {
        const closing = new Event('beforeunload', { cancelable: true });
        await event(window, closing);
        return closing.defaultPrevented;
    };
    await open();
    await type('q-1', 'a');
    expect(await leave()).toBe(false);
    const full = vi
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(() => {
            throw new DOMException('full', 'QuotaExceededError');
        });
    await type('q-1', 'b');
    expect(await leave()).toBe(true);
    await wait(1000);
    expect(await leave()).toBe(false);
    full.mockRestore();
});

// @vitest-environment jsdom
import { act, useEffect, useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Result } from '@/features/speaking/components/result';
import { Room } from '@/features/speaking/components/room';
import { useRoom, type RoomControls } from '@/features/speaking/hooks/use-room';
import type { RoomState } from '@/features/speaking/room/state';
import messages from '../../../../messages/vi.json';
import { settle, setup, text } from '../../render';
import { session } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/features/speaking/hooks/use-room');

const t = messages.speaking.result;
const screen = setup();
const get = vi.mocked(api.getSession);
const fresh = session({
    status: 'CREATED',
    endReason: null,
    endedAt: null,
    grading: null,
    measures: null,
    answers: [],
});
let show: (page: 'room' | 'result') => void;

/** Both pages with one cache, as when the browser goes from one to the other. */
function Pages() {
    const [page, setPage] = useState<'room' | 'result'>('room');
    useEffect(() => {
        show = setPage;
    }, []);
    return page === 'room' ? <Room id="s-1" /> : <Result id="s-1" />;
}
const inRoom = (changes: Partial<RoomState>, room: object = {}) =>
    vi.mocked(useRoom).mockReturnValue({
        state: {
            mode: 'PRACTICE',
            phase: 'WAITING',
            turn: 0,
            parts: [],
            part: null,
            ends: { session: null, part: null, phase: null, silence: null },
            line: null,
            heard: '',
            held: false,
            talk: [],
            reason: null,
            ...changes,
        },
        trouble: null,
        micProblem: null,
        started: true,
        level: () => 0,
        cue: vi.fn(),
        ...room,
    } as unknown as RoomControls);

beforeEach(() => {
    vi.resetAllMocks();
    get.mockResolvedValue(fresh);
    vi.mocked(api.joinQueue).mockResolvedValue({
        sessionId: 's-1',
        state: 'CALLED',
    } as api.Turn);
    inRoom({});
});

it.each([
    ['ended', { phase: 'ENDED' as const, reason: 'LEFT' as const }, {}],
    ['lost for too long', {}, { trouble: 'gone' }],
])('asks for the session again when the room is %s', async (_, state, room) => {
    const client = await screen.render(<Pages />);
    expect(get).toHaveBeenCalledTimes(1);
    get.mockResolvedValue(session());
    inRoom(state, room);
    // The page of the room is drawn again with what its connection says.
    await act(async () =>
        client.setQueryData(['speaking', 'sessions', 's-1'], {
            ...fresh,
            seconds: 1,
        }),
    );
    await settle();
    expect(get).toHaveBeenCalledTimes(2);
    await act(async () => show('result'));
    await settle();
    expect(text()).toContain('6.5/10');
    expect(text()).not.toContain(t.openTitle);
});

it('does not trust what the room knew, and follows it to the score', async () => {
    vi.useFakeTimers();
    try {
        await screen.render(<Pages />);
        // The end is still on its way to the backend.
        await act(async () => show('result'));
        await settle();
        expect(get).toHaveBeenCalledTimes(2);
        expect(text()).toContain(t.openTitle);
        get.mockResolvedValue(session());
        await act(() => vi.advanceTimersByTimeAsync(3_100));
        await settle();
        expect(text()).toContain('6.5/10');
    } finally {
        vi.useRealTimers();
    }
});

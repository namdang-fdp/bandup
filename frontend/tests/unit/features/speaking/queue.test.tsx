// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import type { Turn } from '@/features/speaking/api/speaking';
import { Room } from '@/features/speaking/components/room';
import { useRoom, type RoomControls } from '@/features/speaking/hooks/use-room';
import { alert, askToAlert, chime } from '@/features/speaking/queue/chime';
import { QueueLive } from '@/features/speaking/queue/queue-live';
import { forgetOut } from '@/features/speaking/queue/use-turn';
import { usePreferences } from '@/features/speaking/utils/preferences';
import { ApiError } from '@/lib/api/errors';
import { AccountContext } from '@/lib/auth/use-account';
import { useMyPlan } from '@/lib/billing/use-my-plan';
import type { Frame } from '@/lib/live/live-socket';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text } from '../../render';
import { session } from './fixtures';

const line = vi.hoisted(() => ({
    topic: null as string | null,
    hear: (() => {}) as (frame: unknown) => void,
}));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/features/speaking/hooks/use-room');
vi.mock('@/features/speaking/stage/support');
vi.mock('@/features/speaking/queue/chime', () => ({
    chime: vi.fn(),
    alert: vi.fn(),
    askToAlert: vi.fn(async () => true),
    canAlert: () => true,
}));
vi.mock('@/lib/billing/use-my-plan', async (original) => ({
    ...(await original<object>()),
    useMyPlan: vi.fn(),
}));
const pulse = vi.hoisted(() => ({ open: undefined as string[] | undefined }));
vi.mock('@/lib/control/use-pulse', async (original) => ({
    ...(await original<object>()),
    useFeatures: () => pulse.open,
}));
vi.mock('@/lib/live/live', () => ({
    useLive: (pick: (live: object) => unknown) =>
        pick({ state: 'open', offset: 0 }),
    useLiveConnection: (topic: string, onFrame: (frame: Frame) => void) => {
        line.topic = topic;
        line.hear = onFrame as (frame: unknown) => void;
    },
}));

const t = messages.speaking.queue;
const screen = setup();
const turn = (changes: Partial<Turn> = {}): Turn => ({
    sessionId: 's-1',
    examId: null,
    state: 'WAITING',
    place: 3,
    minutes: 5,
    headStartMinutes: 12,
    passUsed: false,
    passesLeft: 2,
    calledUntil: null,
    missed: 0,
    ...changes,
});
const called = (changes: Partial<Turn> = {}) =>
    turn({
        state: 'CALLED',
        place: 0,
        minutes: 0,
        calledUntil: new Date(Date.now() + 52_000).toISOString(),
        ...changes,
    });
const frame = (data: object, reason?: string) =>
    act(async () => {
        line.hear({ type: 'speaking-queue', reason, data });
        await new Promise((done) => setTimeout(done));
    });
const out = (reason: string) =>
    frame({ sessionId: 's-1', state: 'OUT' }, reason);
const waiting = () =>
    session({ status: 'CREATED', endReason: null, grading: null });

const both = (
    <>
        <Room id="s-1" />
        <QueueLive />
    </>
);

beforeEach(() => {
    vi.clearAllMocks();
    history.replaceState(null, '', '/speaking/s-1/room');
    line.topic = null;
    forgetOut();
    usePreferences.setState({ alerts: false });
    document.title = 'BandUp';
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.mocked(api.getTurn).mockResolvedValue(null);
    vi.mocked(api.getSession).mockResolvedValue(waiting());
    vi.mocked(useMyPlan).mockReturnValue({
        data: { planName: 'Pro Max' },
    } as ReturnType<typeof useMyPlan>);
    vi.mocked(useRoom).mockReturnValue({
        state: null,
        trouble: null,
        micProblem: null,
        started: false,
        cue: vi.fn(),
        level: () => 0,
    } as unknown as RoomControls);
});
afterEach(() => vi.unstubAllGlobals());

it('goes straight in when a place is free', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(called());
    await screen.render(both);
    expect(api.joinQueue).toHaveBeenCalledExactlyOnceWith('s-1', false);
    expect(text()).toContain(messages.speaking.room.readyTitle);
    expect(text()).not.toContain(t.calledTitle);
    expect(chime).not.toHaveBeenCalled();
});

it('does not queue again for a room the learner is in', async () => {
    vi.mocked(api.getSession).mockResolvedValue({
        ...waiting(),
        status: 'LIVE',
    });
    await screen.render(both);
    expect(api.joinQueue).not.toHaveBeenCalled();
    expect(text()).toContain(messages.speaking.room.readyTitle);
});

it('shows the place, then calls, and enters with one press', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(turn());
    await screen.render(both);
    expect(text()).toContain('Bạn thứ 3');
    expect(text()).toContain('khoảng 5 phút');
    expect(text()).toContain('Pro Max · cộng 12 phút');
    expect(line.topic).toBe('speaking-queue:s-1');
    expect(useRoom).not.toHaveBeenCalled();
    expect(button('Dùng vé nhanh · còn 2')).toBeDefined();
    await frame(turn({ place: 2 }));
    expect(text()).toContain('Bạn thứ 2');
    // Nobody goes past the head.
    expect(button('Dùng vé nhanh · còn 2')).toBeUndefined();

    await frame(called());
    expect(text()).toContain(t.calledTitle);
    expect(document.querySelector('[role=timer]')?.textContent).toMatch(
        /00:5[12]/,
    );
    // The clock is not read out.
    expect(document.querySelector('[role=status]')?.textContent).toBe(
        t.calledTitle,
    );
    expect(chime).toHaveBeenCalledTimes(1);
    expect(document.title).toContain(t.calledTitle);
    expect(alert).not.toHaveBeenCalled();
    await click(t.enter);
    expect(text()).toContain(messages.speaking.room.readyTitle);
    await out('ENTERED');
    expect(document.title).toBe('BandUp');
    expect(text()).toContain(messages.speaking.room.readyTitle);
});

it('uses a pass and tells learners without a plan who goes first', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(
        turn({ headStartMinutes: 0, passesLeft: 1 }),
    );
    await screen.render(both);
    expect(button(t.plansFirst)?.getAttribute('href')).toBe('/account/plan');
    vi.mocked(api.joinQueue).mockResolvedValue(
        turn({ headStartMinutes: 8, passUsed: true, passesLeft: 0 }),
    );
    await click('Dùng vé nhanh · còn 1');
    expect(api.joinQueue).toHaveBeenLastCalledWith('s-1', true);
    expect(text()).toContain('vé nhanh · cộng 8 phút');
});

it('asks the browser only after a press, and then tells outside of the page', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(turn());
    await screen.render(both);
    expect(askToAlert).not.toHaveBeenCalled();
    await click(t.alert);
    expect(askToAlert).toHaveBeenCalledTimes(1);
    expect(text()).toContain(t.alertsOn);
    await frame(called());
    expect(alert).toHaveBeenCalledTimes(1);
});

it('leaves the queue', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(turn());
    vi.mocked(api.cancelSession).mockResolvedValue({} as never);
    await screen.render(both);
    await click(t.leave);
    expect(vi.mocked(api.cancelSession).mock.calls[0][0]).toBe('s-1');
    expect(router.push).toHaveBeenCalledWith('/speaking');
});

it.each(['MISSED', 'ABSENT', 'BUSY', 'CLOSED'] as const)(
    'says why the turn is lost: %s',
    async (reason) => {
        vi.mocked(api.joinQueue).mockResolvedValue(turn());
        await screen.render(both);
        await out(reason);
        expect(text()).toContain(t.out[reason]);
        expect(!!button(t.again)).toBe(reason !== 'CLOSED');
    },
);

it('queues again with the same choices', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(turn());
    await screen.render(both);
    await out('MISSED');
    vi.mocked(api.getTest).mockResolvedValue({
        sections: [
            { id: 'p-1', partCode: 'SPEAKING_PART_1' },
            { id: 'p-2', partCode: 'SPEAKING_PART_2' },
            { id: 'p-3', partCode: 'SPEAKING_PART_3' },
        ],
    } as never);
    vi.mocked(api.startSession).mockResolvedValue({ id: 's-2' } as never);
    await click(t.again);
    expect(api.startSession).toHaveBeenCalledWith({
        testId: 't-1',
        sectionIds: ['p-1', 'p-2'],
        mode: 'EXAM',
        examinerId: null,
        voice: 'en-GB-SoniaNeural',
        room: 'EXAM',
    });
    expect(router.push).toHaveBeenCalledWith('/speaking/s-2/room');
});

it('comes back to the queue when the room is busy after all', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(called());
    await screen.render(both);
    const turnedAway = vi.mocked(useRoom).mock.lastCall![1];
    vi.mocked(api.joinQueue).mockResolvedValue(turn({ place: 1 }));
    await act(async () => turnedAway(true));
    await settle();
    expect(text()).toContain('Bạn thứ 1');
    expect(chime).not.toHaveBeenCalled();
});

it('says that the session is over after the third time', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(called());
    await screen.render(both);
    vi.mocked(api.joinQueue).mockRejectedValue(
        new ApiError(409, 'SESSION_OVER'),
    );
    const turnedAway = vi.mocked(useRoom).mock.lastCall![1];
    await act(async () => turnedAway(true));
    await settle();
    expect(text()).toContain(t.out.BUSY);
});

// On other pages

async function elsewhere(path: string, mine: Turn | null) {
    history.replaceState(null, '', path);
    vi.mocked(api.getTurn).mockResolvedValue(mine);
    await screen.render(<QueueLive />);
}

it('keeps a small bar on other pages', async () => {
    await elsewhere('/decks', turn());
    expect(button('Phòng nói · thứ 3 · ~5 phút')?.getAttribute('href')).toBe(
        '/speaking/s-1/room',
    );
    await frame(called());
    expect(chime).toHaveBeenCalledTimes(1);
    expect(button(t.enter)?.getAttribute('href')).toBe('/speaking/s-1/room');
    await out('MISSED');
    expect(text()).toContain(t.out.MISSED);
    await click(t.close);
    expect(document.querySelector('aside')).toBeNull();
});

it('works where nothing says who is there, as in the alley', async () => {
    vi.mocked(api.getTurn).mockResolvedValue(turn());
    history.replaceState(null, '', '/alley');
    await screen.render(
        <AccountContext.Provider value={null}>
            <QueueLive />
        </AccountContext.Provider>,
    );
    expect(document.querySelector('aside')).not.toBeNull();
});

it('leads into the room of the mock exam', async () => {
    await elsewhere('/decks', called({ examId: 'x-1' }));
    expect(button(t.enter)?.getAttribute('href')).toBe('/mock-exams/x-1/room');
});

it.each(['/attempts/a-1', '/mock-exams/x-1'])(
    'does not ring during a test at %s',
    async (path) => {
        usePreferences.setState({ alerts: true });
        await elsewhere(path, turn());
        await frame(called());
        expect(text()).toContain(t.calledTitle);
        expect(chime).not.toHaveBeenCalled();
        expect(alert).not.toHaveBeenCalled();
        expect(document.title).toBe('BandUp');
    },
);

it('finds out by itself that the turn is gone', async () => {
    await elsewhere('/decks', turn());
    vi.mocked(api.getTurn).mockResolvedValue(null);
    vi.mocked(api.getSession).mockResolvedValue(
        session({ status: 'FAILED', endReason: 'EXPIRED' }),
    );
    await act(async () =>
        line.hear({ type: 'joined', topic: 'speaking-queue:s-1' }),
    );
    await settle();
    await settle();
    expect(text()).toContain(t.out.LOST);
});

it('shows nothing to whoever does not wait', async () => {
    await elsewhere('/decks', null);
    expect(document.querySelector('aside')).toBeNull();
    expect(line.topic).toBeNull();
});

it('leads to the alley only when it is open to the learner', async () => {
    vi.mocked(api.joinQueue).mockResolvedValue(turn());
    pulse.open = ['ROOMS'];
    await screen.render(both);
    expect(button(t.alley)).toBeUndefined();
    pulse.open = ['ROOMS', 'ALLEY'];
    await frame(turn({ place: 2 }));
    expect(button(t.alley)?.getAttribute('href')).toBe('/alley');
    pulse.open = undefined;
});

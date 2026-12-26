// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Room } from '@/features/speaking/components/room';
import { useRoom, type RoomControls } from '@/features/speaking/hooks/use-room';
import type { RoomState } from '@/features/speaking/room/state';
import { canDraw } from '@/features/speaking/stage/support';
import { usePreferences } from '@/features/speaking/utils/preferences';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';
import { examiner, session } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('next/dynamic', () => ({
    default: () => () => <div data-testid="stage" />,
}));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/features/speaking/hooks/use-room');
vi.mock('@/features/speaking/stage/support');

const t = messages.speaking.room;
const screen = setup();
const calls = {
    begin: vi.fn(),
    done: vi.fn(),
    leave: vi.fn(),
    start: vi.fn(),
    repeat: vi.fn(),
    explain: vi.fn(),
    skip: vi.fn(),
    mute: vi.fn(),
};
const state = (changes: Partial<RoomState> = {}): RoomState => ({
    mode: 'PRACTICE',
    phase: 'LISTENING',
    turn: 2,
    parts: [
        { number: 1, code: 'SPEAKING_PART_1' },
        { number: 2, code: 'SPEAKING_PART_2' },
    ],
    part: {
        number: 2,
        code: 'SPEAKING_PART_2',
        left: null,
        card: {
            title: 'Situation',
            text: 'Your street is dirty.',
            options: ['More bins', 'Fines'],
            ideas: [],
        },
    },
    ends: {
        session: performance.now() + 65_000,
        part: null,
        phase: performance.now() + 40_000,
        silence: null,
    },
    line: {
        turn: 2,
        take: 1,
        text: 'Which one is the best?',
        seconds: 2,
        audio: 'x',
        visemes: [],
        words: [],
    },
    heard: 'I think',
    held: false,
    talk: [
        { turn: 1, take: 1, text: 'Hello.', heard: 'Hi there' },
        {
            turn: 2,
            take: 1,
            text: 'Which one is the best?',
            heard: 'I think',
        },
    ],
    reason: null,
    ...changes,
});

async function open(
    changes: Partial<RoomState> | null = {},
    room: Partial<RoomControls> = {},
    about = {},
) {
    vi.mocked(useRoom).mockReturnValue({
        state: changes && state(changes),
        trouble: null,
        micProblem: null,
        started: true,
        retryMic: vi.fn(),
        cue: vi.fn(),
        level: () => 0,
        muted: false,
        ...calls,
        ...room,
    } as unknown as RoomControls);
    vi.mocked(api.getSession).mockResolvedValue(
        session({ status: 'LIVE', endReason: null, grading: null, ...about }),
    );
    await screen.render(<Room id="s-1" />);
}
const press = (key: string, target: EventTarget = document.body) =>
    act(async () => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true }),
        );
    });

beforeEach(() => {
    vi.clearAllMocks();
    calls.leave.mockReturnValue(true);
    usePreferences.setState({ captions: true, close: false });
    vi.mocked(canDraw).mockReturnValue(false);
});

it('shows the question, the card, the answer so far and the time', async () => {
    await open();
    expect(text()).toContain('Which one is the best?');
    expect(text()).toContain('Your street is dirty.');
    expect(text()).toContain('More bins');
    expect(text()).toContain('I think');
    expect(text()).toContain(t.phase.LISTENING);
    expect(document.querySelector('[role=timer]')?.textContent).toMatch(
        /01:0[45]/,
    );
    expect(text()).toContain('Phần 2');
});

it('can be used with the keyboard alone', async () => {
    await open();
    await press(' ');
    expect(calls.done).toHaveBeenCalledTimes(1);
    // The focused button is pressed by the browser, and must not count twice.
    await press(' ', button(t.done)!);
    expect(calls.done).toHaveBeenCalledTimes(1);
    await press('Escape');
    expect(text()).toContain(t.leaveTitle);
    expect(calls.leave).not.toHaveBeenCalled();
    await click(
        [...document.querySelectorAll('[role=alertdialog] button')].at(
            -1,
        ) as HTMLElement,
    );
    expect(calls.leave).toHaveBeenCalledTimes(1);
    // The answer of the room leads on.
    expect(router.push).not.toHaveBeenCalled();
});

it.each([
    ['before the start', { started: false }, true],
    ['without a connection', { trouble: 'lost' as const }, false],
])('leaves at once %s', async (_, room, told) => {
    calls.leave.mockReturnValue(told);
    await open({}, room);
    await press('Escape');
    await click(
        [...document.querySelectorAll('[role=alertdialog] button')].at(
            -1,
        ) as HTMLElement,
    );
    expect(calls.leave).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/speaking');
});

it('begins early with the same key', async () => {
    await open({ phase: 'PREPARING' });
    await press(' ');
    expect(calls.begin).toHaveBeenCalledTimes(1);
    expect(calls.done).not.toHaveBeenCalled();
});

it('hides captions when asked, but never the only way to know the question', async () => {
    await open();
    await click(t.settings);
    await click(document.querySelector<HTMLElement>('[role=switch]')!);
    expect(text()).not.toContain('Which one is the best?');
    await open({ line: { ...state().line!, audio: null } });
    expect(text()).toContain('Which one is the best?');
});

it('does not show what was understood in an exam', async () => {
    await open({ mode: 'EXAM' });
    expect(text()).not.toContain('I think');
});

it('warns before it goes on without an answer', async () => {
    await open({
        ends: { ...state().ends, silence: performance.now() + 2_900 },
    });
    expect(text()).toContain('Sang câu sau trong 3 giây');
});

it('works without 3D and draws the examiner where it can', async () => {
    await open({}, {}, { examiner: examiner() });
    expect(document.querySelector('[data-testid=stage]')).toBeNull();
    expect(document.querySelector('svg.bu')).not.toBeNull();
});

it('asks for the stage only with a graphics card and a face', async () => {
    vi.mocked(canDraw).mockReturnValue(true);
    await open({}, {}, { examiner: examiner() });
    expect(document.querySelector('[data-testid=stage]')).not.toBeNull();
});

it('starts only when the learner presses the button', async () => {
    await open({ phase: 'WAITING', line: null }, { started: false });
    expect(calls.start).not.toHaveBeenCalled();
    await click(t.start);
    expect(calls.start).toHaveBeenCalledTimes(1);
});

it('stays at the door while the microphone is blocked', async () => {
    await open(
        { phase: 'WAITING', line: null },
        { started: false, micProblem: 'denied' },
    );
    expect(text()).toContain(messages.speaking.mic.problem.denied);
    await click(t.start);
    expect(calls.start).toHaveBeenCalledTimes(1);
});

it('tells that the connection is lost and the microphone is blocked', async () => {
    await open({}, { trouble: 'lost', micProblem: 'denied' });
    expect(text()).toContain(t.lost);
    expect(text()).toContain(messages.speaking.mic.problem.denied);
    expect(button(t.retryMic)).toBeDefined();
});

it('leaves the session to the other tab', async () => {
    await open({}, { trouble: 'replaced' });
    expect(text()).toContain(t.replacedTitle);
    expect(router.replace).not.toHaveBeenCalled();
});

it('goes to the result after the end, and says when it cost nothing', async () => {
    await open({ phase: 'ENDED', reason: 'COMPLETED' });
    expect(text()).toContain(t.end.COMPLETED.title);
    expect(button(t.result)?.getAttribute('href')).toBe('/speaking/s-1');
    await open({ phase: 'ENDED', reason: 'BUSY' });
    expect(text()).toContain('không mất lượt');
    expect(button(t.back)?.getAttribute('href')).toBe('/speaking/new?test=t-1');
});

it('shows the result instead of a room that is over', async () => {
    await open(null, { started: false }, { status: 'ENDED' });
    expect(router.replace).toHaveBeenCalledWith('/speaking/s-1');
});

it('repeats, explains and pauses, by hand and with the keyboard', async () => {
    await open();
    await click(t.repeat);
    await press('r');
    expect(calls.repeat).toHaveBeenCalledTimes(2);
    await click(t.explain);
    expect(calls.explain).toHaveBeenCalledTimes(1);
    await click(t.mutePractice);
    // A letter does nothing to the button that has the focus.
    await press('m', button(t.mutePractice)!);
    expect(calls.mute.mock.calls).toEqual([[true], [true]]);
    await open({ held: true }, { muted: true });
    expect(text()).toContain(t.held);
    await click(t.unmute);
    expect(calls.mute).toHaveBeenLastCalledWith(false);
});

it('offers in an exam only what a real examiner would do', async () => {
    await open({ mode: 'EXAM' });
    expect(button(t.repeat)).toBeDefined();
    expect(button(t.mute)).toBeDefined();
    expect(button(t.explain)).toBeUndefined();
    expect(button(t.talk)).toBeUndefined();
});

it('asks for nothing while the examiner speaks, but can skip the words', async () => {
    await open({ phase: 'SAYING' });
    expect((button(t.repeat) as HTMLButtonElement).disabled).toBe(true);
    await press('r');
    expect(calls.repeat).not.toHaveBeenCalled();
    await click(t.skip);
    expect(calls.skip).toHaveBeenCalledTimes(1);
});

it('shows the whole conversation when asked', async () => {
    await open();
    expect(text()).not.toContain('Hi there');
    await click(t.talk);
    const panel = document.querySelector(`section[aria-label="${t.talk}"]`)!;
    expect(panel.textContent).toContain('Hello.');
    expect(panel.textContent).toContain('Hi there');
});

it('shows the camera to the learner alone, and closes it again', async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn(async () => ({
        getTracks: () => [{ stop }],
        getVideoTracks: () => [{}],
    }));
    vi.stubGlobal('navigator', {
        ...navigator,
        mediaDevices: { getUserMedia },
    });
    HTMLMediaElement.prototype.play = async () => {};
    await open();
    expect(getUserMedia).not.toHaveBeenCalled();
    await click(t.cameraOn);
    // The microphone is not asked for again.
    expect(getUserMedia).toHaveBeenCalledWith({
        video: { width: 640, height: 480 },
    });
    expect(document.querySelector('video')).not.toBeNull();
    await click(t.cameraOff);
    expect(stop).toHaveBeenCalledTimes(1);
});

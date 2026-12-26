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
const calls = { begin: vi.fn(), done: vi.fn(), leave: vi.fn(), start: vi.fn() };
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
        text: 'Which one is the best?',
        seconds: 2,
        audio: 'x',
        visemes: [],
        words: [],
    },
    heard: 'I think',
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
    usePreferences.setState({ captions: true });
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
    expect(document.querySelector('[aria-current=step]')?.textContent).toBe(
        'Phần 2',
    );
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
    await click(t.captions);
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
    expect(text()).toContain('sang câu sau trong 3 giây');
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
    expect(button(t.back)?.getAttribute('href')).toBe('/speaking?test=t-1');
});

it('shows the result instead of a room that is over', async () => {
    await open(null, { started: false }, { status: 'ENDED' });
    expect(router.replace).toHaveBeenCalledWith('/speaking/s-1');
});

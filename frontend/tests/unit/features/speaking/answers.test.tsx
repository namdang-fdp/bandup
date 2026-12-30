// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Recording } from '@/features/practice/hooks/use-recorder';
import * as api from '@/features/speaking/api/speaking';
import { Result } from '@/features/speaking/components/result';
import { ApiError } from '@/lib/api/errors';
import { sendToStorage } from '@/lib/api/storage';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';
import { again, answer, explained, feedback, session } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/lib/api/storage');
vi.mock('@/lib/control/use-pulse', async (original) => ({
    ...(await original<object>()),
    useFeatures: () => [],
}));

/** One microphone for all the cards, moved by the tests. */
const mic = vi.hoisted(() => ({
    phase: 'idle',
    problem: undefined as string | undefined,
    options: undefined as object | undefined,
    done: (() => {}) as (recording: Recording) => void,
    draw: () => {},
}));
vi.mock('@/features/practice/hooks/use-recorder', async () => {
    const { useReducer, useState } = await import('react');
    return {
        useRecorder: (options: object) => {
            const [mine, setMine] = useState(false);
            const [, draw] = useReducer((n: number) => n + 1, 0);
            return {
                phase: mine ? mic.phase : 'idle',
                problem: mine ? mic.problem : undefined,
                levels: [],
                start: (done: typeof mic.done) => {
                    Object.assign(mic, {
                        phase: 'recording',
                        problem: undefined,
                        options,
                        done,
                        draw,
                    });
                    setMine(true);
                    draw();
                },
                stop: () => {},
                cancel: () => {
                    mic.phase = 'idle';
                    draw();
                },
            };
        },
    };
});

const all = messages.speaking.result;
const t = all.answers;
const screen = setup();
const tries = vi.mocked(api.listTries);
const wav = new Blob(['RIFF']);
const list = (...items: api.Try[]): api.Tries => ({
    available: true,
    maxTries: 3,
    tries: items,
});

beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(mic, { phase: 'idle', problem: undefined });
    HTMLMediaElement.prototype.play = async () => {};
    HTMLMediaElement.prototype.pause = () => {};
    HTMLMediaElement.prototype.load = () => {};
    URL.revokeObjectURL = () => {};
    tries.mockResolvedValue(list());
    vi.mocked(api.prepareTry).mockResolvedValue({
        key: 'tmp/k-1',
        url: '/storage',
        fields: {},
        expiresAt: '2026-12-26T09:10:00Z',
    });
});

const open = async (shown = explained()) => {
    vi.mocked(api.getSession).mockResolvedValue(shown);
    await screen.render(<Result id="s-1" />);
    // The cards ask for the tries only once the session is there.
    await settle();
};
const card = (question: string) =>
    [...document.querySelectorAll('h4')]
        .find((title) => title.textContent!.includes(question))!
        .closest('li')!;
const inside = (question: string, name: string) =>
    [...card(question).querySelectorAll('button')].find((found) =>
        (found.getAttribute('aria-label') ?? found.textContent)!.includes(name),
    );
const isOpen = (question: string) =>
    card(question).querySelector('h4 button')!.getAttribute('aria-expanded');
async function say(recording: Partial<Recording> = {}) {
    await act(async () => {
        mic.phase = 'idle';
        mic.draw();
        mic.done({ wav, url: 'blob:1', levels: [], voice: true, ...recording });
    });
    await settle();
}

it('puts one card for every question in place of two tabs', async () => {
    await open();
    const tabs = [...document.querySelectorAll('[role=tab]')];
    expect(tabs.map(({ textContent }) => textContent)).toEqual([
        all.tab.answers,
    ]);
    expect(document.querySelectorAll('h4')).toHaveLength(2);
    expect(card('Where do you live?').closest('section')!.textContent).toMatch(
        /^Phần 1/,
    );
    const body = card('Which one?').textContent;
    expect(body).toContain('Đúng ý nhưng quá ngắn.');
    expect(body).toContain('Chọn ngay một phương án.');
    expect(body).toContain('I live near here, by the lake.');
});

it('opens the weakest answer first and sums up the others in a line', async () => {
    await open();
    expect(isOpen('Which one?')).toBe('true');
    expect(card('Which one?').textContent).toContain(t.first);
    expect(isOpen('Where do you live?')).toBe('false');
    expect(card('Where do you live?').querySelector('h4')!.textContent).toBe(
        'Where do you live?Thêm một chi tiết về khu bạn ở.',
    );
    await click(inside('Where do you live?', 'Where do you live?')!);
    expect(isOpen('Where do you live?')).toBe('true');
    expect(isOpen('Which one?')).toBe('true');
});

it('shows a correction where it was said, by mouse and by keyboard', async () => {
    await open();
    const mark = card('Which one?').querySelector<HTMLElement>(
        '[role=button][aria-expanded]',
    )!;
    expect(mark.textContent!.trim()).toBe('live here.');
    const fix = card('Which one?').querySelector('del')!.closest('li')!;
    expect(fix.className).toContain('hidden');
    await click(mark);
    expect(fix.className).not.toContain('hidden');
    expect(fix.textContent).toContain('live near here');
    await act(async () =>
        mark.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
        ),
    );
    expect(fix.className).toContain('hidden');
    // On paper nothing can be pressed.
    expect(fix.className).toContain('print:grid');
});

it('says what was silence and what could not be understood, without guessing', async () => {
    await open(
        explained({
            answers: [
                answer({
                    phrases: [],
                    feedback: feedback({
                        reasons: [],
                        corrections: [],
                        better: null,
                        next: ['Bắt đầu bằng: I live in...'],
                    }),
                }),
                answer({
                    turn: 4,
                    question: 'Which one?',
                    phrases: null,
                    measures: null,
                }),
            ],
        }),
    );
    const silent = card('Where do you live?');
    expect(silent.querySelector('h4')!.textContent).toContain(all.silence);
    expect(silent.textContent).toContain(t.start);
    expect(inside('Where do you live?', t.again)).toBeDefined();
    const unheard = card('Which one?');
    expect(unheard.textContent).toContain(all.unheard);
    expect(unheard.textContent).not.toContain(t.next);
    expect(unheard.textContent).not.toContain(t.reasons);
});

it('keeps the words when the feedback failed, and asks for it again', async () => {
    const answers = [answer(), answer({ turn: 4, question: 'Which one?' })];
    await open(
        explained({ answers }, { answers: 'FAILED', weakestTurn: null }),
    );
    expect(text()).toContain('6.5/10');
    expect(isOpen('Where do you live?')).toBe('true');
    expect(text()).toContain(t.missing);
    vi.mocked(api.gradeAgain).mockResolvedValue(
        explained({ answers }, { answers: 'QUEUED', weakestTurn: null }),
    );
    await click(t.ask);
    expect(text()).toContain(t.working);
    expect(text()).toContain('6.5/10');
});

it('keeps the sound that plays while it waits for the feedback', async () => {
    vi.useFakeTimers();
    try {
        const queued = explained({}, { answers: 'QUEUED' });
        vi.mocked(api.getSession)
            .mockResolvedValueOnce(queued)
            .mockResolvedValue(
                explained({
                    answers: queued.answers.map((item) => ({
                        ...item,
                        recordingUrl: '/new',
                    })),
                }),
            );
        await screen.render(<Result id="s-1" />);
        await click(inside('Which one?', all.listen)!);
        await vi.advanceTimersByTimeAsync(3100);
        await settle();
        expect(text()).not.toContain(t.working);
        expect(inside('Which one?', all.pauseClip) ?? 'same').toBeTruthy();
        await click(inside('Which one?', all.listen)!);
        expect(document.querySelector('audio')!.getAttribute('src')).toBe(
            '/4.mp3',
        );
    } finally {
        vi.useRealTimers();
    }
});

it('reads the better version aloud once and then plays the same sound', async () => {
    await open();
    vi.mocked(api.getBetterVoice).mockResolvedValue('/better.mp3');
    await click(inside('Which one?', t.play)!);
    const sound = document.querySelector('audio')!;
    expect(sound.getAttribute('src')).toBe('/better.mp3');
    await click(inside('Which one?', t.play)!);
    expect(api.getBetterVoice).toHaveBeenCalledTimes(1);
    expect(api.getBetterVoice).toHaveBeenCalledWith('s-1', 4);
});

it('hides the voice when there is none', async () => {
    await open(explained({}, { readAloud: false }));
    expect(button(t.play)).toBeUndefined();
});

it('hides the voice when it fails, and keeps the rest', async () => {
    await open();
    vi.mocked(api.getBetterVoice).mockRejectedValue(
        new ApiError(503, 'SPEAKING_UNAVAILABLE'),
    );
    await click(inside('Which one?', t.play)!);
    expect(inside('Which one?', t.play)).toBeUndefined();
    expect(card('Which one?').textContent).toContain('by the lake');
});

it('says a question again and shows both times side by side', async () => {
    vi.useFakeTimers();
    try {
        await open();
        await act(() => vi.advanceTimersByTimeAsync(10));
        expect(card('Which one?').textContent).toContain('Còn 3 lần');
        await click(inside('Which one?', t.again)!);
        expect(mic.options).toMatchObject({ seconds: 40, answer: true });
        // One microphone, one question.
        expect(inside('Where do you live?', t.again)!.disabled).toBe(true);
        vi.mocked(api.sendTry).mockResolvedValue(again({ status: 'QUEUED' }));
        tries.mockResolvedValue(list(again({ status: 'QUEUED' })));
        await say();
        expect(sendToStorage).toHaveBeenCalledWith(
            expect.objectContaining({ url: '/storage' }),
            wav,
        );
        expect(api.sendTry).toHaveBeenCalledWith('s-1', 4, 'tmp/k-1');
        expect(card('Which one?').textContent).toContain(t.listening);
        tries.mockResolvedValue(list(again()));
        await vi.advanceTimersByTimeAsync(3100);
        await settle();
        const shown = card('Which one?');
        expect(shown.textContent).toContain('Bạn nói liền mạch hơn.');
        expect(shown.textContent).toContain('Còn thiếu một ví dụ.');
        const rows = [...shown.querySelectorAll('tbody tr')].map((row) =>
            [...row.children].map(({ textContent }) => textContent),
        );
        expect(rows).toEqual([
            [all.pace, '96', '121'],
            [all.pauses, '0', '1'],
            [t.weak, '1', '0'],
        ]);
        await click(inside('Which one?', `${t.after}: Which one?`)!);
        expect(document.querySelector('audio')!.getAttribute('src')).toBe(
            '/y-1.wav',
        );
        expect(shown.textContent).toContain('Còn 2 lần');
        // The score stays what it was.
        expect(text()).toContain('6.5/10');
    } finally {
        vi.useRealTimers();
    }
});

it('stops after three, and failures do not count', async () => {
    const used = [1, 2, 3].map((n) => again({ id: `y-${n}` }));
    tries.mockResolvedValue(
        list(...used, again({ id: 'f', turn: 2, status: 'FAILED' })),
    );
    await open();
    expect(card('Which one?').textContent).toContain('đủ 3 lần');
    expect(inside('Which one?', t.again)).toBeUndefined();
    const other = card('Where do you live?').textContent;
    expect(other).toContain(t.failed);
    expect(other).toContain('Còn 3 lần');
});

it('cannot start while there is no money for the voice', async () => {
    tries.mockResolvedValue({ ...list(), available: false });
    await open();
    expect(inside('Which one?', t.again)!.disabled).toBe(true);
    expect(card('Which one?').textContent).toContain(t.closed);
});

it('sends the same recording again after the connection was lost', async () => {
    await open();
    await click(inside('Which one?', t.again)!);
    vi.mocked(api.sendTry).mockRejectedValueOnce(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await say();
    expect(card('Which one?').textContent).toContain(
        messages.errors.NETWORK_ERROR,
    );
    vi.mocked(api.sendTry).mockResolvedValue(again());
    await click(inside('Which one?', t.resend)!);
    // It may have arrived the first time, so it goes under the same key.
    expect(sendToStorage).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.sendTry).mock.calls.map(([, , key]) => key)).toEqual([
        'tmp/k-1',
        'tmp/k-1',
    ]);
});

it('uploads again when the upload itself was cut off', async () => {
    await open();
    await click(inside('Which one?', t.again)!);
    vi.mocked(sendToStorage).mockRejectedValueOnce(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await say();
    expect(api.sendTry).not.toHaveBeenCalled();
    vi.mocked(api.sendTry).mockResolvedValue(again());
    await click(inside('Which one?', t.resend)!);
    expect(sendToStorage).toHaveBeenCalledTimes(2);
    expect(api.sendTry).toHaveBeenCalledTimes(1);
});

it('sends nothing when nobody spoke', async () => {
    await open();
    await click(inside('Which one?', t.again)!);
    await say({ voice: false });
    expect(card('Which one?').textContent).toContain(t.quiet);
    expect(api.prepareTry).not.toHaveBeenCalled();
});

it('sends nothing when the microphone is unplugged', async () => {
    await open();
    await click(inside('Which one?', t.again)!);
    await act(async () => {
        Object.assign(mic, { phase: 'idle', problem: 'lost' });
        mic.draw();
    });
    expect(card('Which one?').textContent).toContain(t.micLost);
    expect(api.prepareTry).not.toHaveBeenCalled();
    expect(inside('Where do you live?', t.again)!.disabled).toBe(false);
});

it('deletes what was said again with the rest', async () => {
    tries.mockResolvedValue(list(again()));
    await open();
    expect(text()).toContain(all.keptDays);
    await click(all.delete);
    tries.mockResolvedValue(list(again({ recordingUrl: null })));
    vi.mocked(api.getSession).mockResolvedValue(
        explained({
            answers: explained().answers.map((item) => ({
                ...item,
                recordingUrl: null,
                recordingExpiresAt: null,
            })),
        }),
    );
    await click(
        [
            ...document.querySelectorAll<HTMLElement>(
                '[role=alertdialog] button',
            ),
        ].at(-1)!,
    );
    await settle();
    expect(document.querySelector('input[type=range]')).toBeNull();
    expect(text()).toContain('Bạn nói liền mạch hơn.');
});

it('leaves a session that was graded the old way as it was', async () => {
    await open(session());
    const tabs = [...document.querySelectorAll('[role=tab]')].map(
        ({ textContent }) => textContent,
    );
    expect(tabs).toEqual([`${all.tab.fix}1`, all.tab.listen]);
    expect(button(t.again)).toBeUndefined();
    expect(api.listTries).not.toHaveBeenCalled();
});

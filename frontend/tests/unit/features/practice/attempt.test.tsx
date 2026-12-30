// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { Attempt } from '@/features/practice/components/attempt';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';
import { attempt, group, paper, question, saved, section } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.practice.attempt;
const screen = setup();
const save = vi.mocked(api.saveAnswers);
const submit = vi.mocked(api.submitAttempt);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = (address = '/attempts/a-1') => {
    history.replaceState(null, '', address);
    return screen.render(<Attempt id="a-1" />, { id: 'u-1' });
};
const reading = '/attempts/a-1?part=READING_PASSAGE_1';
const radio = (question: string, n: number) =>
    document.querySelectorAll<HTMLElement>(`#q-${question} [role=radio]`)[n];
const dialog = () => document.querySelector<HTMLElement>('[role=alertdialog]');
const number = (label: string) =>
    [...document.querySelectorAll<HTMLElement>('nav button[aria-label]')].find(
        (b) => b.getAttribute('aria-label')!.startsWith(label),
    )!;

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.resetAllMocks();
    localStorage.clear();
    router.replace.mockImplementation(() => {});
    router.push.mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.mocked(api.serverNow).mockImplementation(() => Date.now());
    vi.mocked(api.getAttempt).mockResolvedValue(attempt());
    vi.mocked(api.getPaper).mockResolvedValue(paper());
    save.mockResolvedValue(attempt());
    submit.mockResolvedValue({
        ...attempt({ status: 'GRADED' }),
        sections: [],
        scores: [],
        ungradedSkills: [],
    } as unknown as api.AttemptResult);
});
afterEach(() => {
    // The answers are for the result page, and must not be asked for before.
    expect(api.getResult).not.toHaveBeenCalled();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('shows one part at a time and keeps it in the address', async () => {
    await open();
    expect(document.querySelector('#q-l-1')).not.toBeNull();
    expect(document.querySelector('#q-r-1')).toBeNull();
    await click('Đọc · Bài đọc 1');
    expect(document.querySelector('#q-l-1')).toBeNull();
    expect(text()).toContain('Nhà ga mở cửa lúc năm giờ.');
    expect(location.search).toBe('?part=READING_PASSAGE_1');
});

it('opens the part of the address, else the first', async () => {
    await open(reading);
    expect(document.querySelector('#q-r-1')).not.toBeNull();
    await open('/attempts/a-1?part=NONSENSE');
    await screen.render(<Attempt key="again" id="a-1" />, { id: 'u-1' });
    expect(document.querySelector('#q-l-1')).not.toBeNull();
});

it('keeps the answers and the place in the recording between parts', async () => {
    await open();
    const audio = document.querySelector('audio')!;
    Object.defineProperty(audio, 'readyState', { value: 1 });
    audio.currentTime = 33;
    await act(async () => audio.dispatchEvent(new Event('timeupdate')));
    await click(radio('l-1', 1));
    await click('Đọc · Bài đọc 1');
    await click('Nghe · Phần 1');
    expect(radio('l-1', 1).ariaChecked).toBe('true');
    expect(text()).toContain('00:33');
});

it('stays at the tabs when a part is opened again', async () => {
    await open();
    await click(number('Câu 2'));
    await click('Đọc · Bài đọc 1');
    button('Nghe · Phần 1')!.focus();
    await click('Nghe · Phần 1');
    expect(document.querySelector('#q-l-2')).not.toBeNull();
    expect(document.activeElement).toBe(button('Nghe · Phần 1'));
});

it('goes to a question, in another part too', async () => {
    await open();
    await click(number('Câu 2'));
    expect(document.activeElement?.id).toBe('q-l-2');
    expect(number('Câu 2').getAttribute('aria-current')).toBe('true');
    await click(t.next);
    expect(document.activeElement?.id).toBe('q-r-1');
    await click(t.previous);
    expect(document.activeElement?.id).toBe('q-l-2');
});

it('marks a question and counts what is answered', async () => {
    await open();
    expect(text()).toContain('0/2 câu phần này');
    expect(text()).toContain('0/5 câu cả bài');
    await click(radio('l-1', 0));
    await click('Đánh dấu câu 2');
    expect(text()).toContain('1/2 câu phần này');
    expect(number('Câu 1').ariaLabel).toContain(t.look.answered);
    expect(number('Câu 2').ariaLabel).toContain(t.look.blank);
    expect(number('Câu 2').ariaLabel).toContain(t.flagged);
    await wait(1000);
    expect(save.mock.calls[0][1]).toEqual([
        { questionId: 'l-1', choices: ['A'], text: '', markedForReview: false },
        { questionId: 'l-2', choices: [], text: '', markedForReview: true },
    ]);
});

it('says whether the answers are safe', async () => {
    await open();
    const live = () => ({
        textContent: [
            ...document.querySelectorAll('[aria-live=polite], [role=status]'),
        ]
            .map((element) => element.textContent)
            .join(' '),
    });
    expect(live().textContent).toContain(t.saved);
    let done!: (now: api.Attempt) => void;
    save.mockReturnValueOnce(new Promise((resolve) => (done = resolve)));
    await click(radio('l-1', 0));
    await wait(1000);
    expect(live().textContent).toContain(t.saving);
    const now = attempt();
    now.sections[0].answers = [saved('l-1', { choices: ['A'] })];
    await act(async () => done(now));
    await settle();
    expect(live().textContent).toContain('Đã lưu');

    save.mockRejectedValueOnce(new ApiError(null, 'NETWORK'));
    await click(radio('l-1', 1));
    await click(radio('l-2', 1));
    await wait(1000);
    expect(live().textContent).toContain('Mất mạng. 2 câu');

    save.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE'));
    await wait(15_000);
    expect(live().textContent).toContain('2 câu chưa lưu được');
    save.mockResolvedValueOnce(now);
    await click(t.retry);
    expect(live().textContent).toContain('Đã lưu');
});

it('asks before it submits, and points to what is missing', async () => {
    const now = attempt();
    now.sections[0].answers = [
        saved('l-1', { choices: ['A'] }),
        saved('l-2', { choices: ['A'], markedForReview: true }),
    ];
    vi.mocked(api.getAttempt).mockResolvedValue(now);
    await open();
    await click(t.submit);
    expect(dialog()!.textContent).toContain('Còn 3 câu chưa trả lời');
    expect(dialog()!.textContent).toContain('1 câu đã đánh dấu');
    expect(dialog()!.textContent).toContain(messages.practice.start.writing);
    const missing = [...dialog()!.querySelectorAll('button')].find((b) =>
        b.ariaLabel?.startsWith('Câu 2'),
    )!;
    await click(missing);
    expect(dialog()).toBeNull();
    expect(submit).not.toHaveBeenCalled();
    expect(document.querySelector('#q-l-2, #q-r-2')).toBe(
        document.activeElement,
    );
});

it('gives the keyboard back to the button when submitting is called off', async () => {
    await open();
    button(t.submit)!.focus();
    await click(t.submit);
    await click(t.stay);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(button(t.submit));
});

const confirm = async () => {
    await click(t.submit);
    const sure = [...dialog()!.querySelectorAll('button')].at(-1)!;
    return sure;
};

it('sends the last answers before it submits, once', async () => {
    const order: string[] = [];
    save.mockImplementation(async () => (order.push('save'), attempt()));
    const result = await submit('a-1');
    submit.mockClear();
    let done = () => {};
    submit.mockImplementation(() => {
        order.push('submit');
        return new Promise((resolve) => (done = () => resolve(result)));
    });
    await open();
    await click(radio('l-1', 0));
    const sure = await confirm();
    await click(sure);
    await click(sure);
    expect(order).toEqual(['save', 'submit']);
    await act(async () => done());
    await settle();
    expect(router.replace).toHaveBeenCalledWith(
        '/attempts/a-1/result?confirm=1',
    );
    expect(localStorage.length).toBe(0);
});

it('does not submit while an answer has not arrived', async () => {
    await open();
    await click(radio('l-1', 0));
    save.mockRejectedValue(new ApiError(null, 'NETWORK'));
    await click(await confirm());
    expect(submit).not.toHaveBeenCalled();
    expect(dialog()!.textContent).toContain('Còn 1 câu chưa gửi được');
    expect(localStorage.length).toBe(1);
});

it('says why submitting failed and keeps the paper open', async () => {
    submit.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE'));
    await open();
    await click(await confirm());
    expect(dialog()!.querySelector('[role=alert]')).not.toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
});

it.each(['SUBMITTED', 'GRADING', 'GRADED'] as const)(
    'sends a %s attempt to its result',
    async (status) => {
        vi.mocked(api.getAttempt).mockResolvedValue(attempt({ status }));
        await open();
        expect(router.replace).toHaveBeenCalledWith('/attempts/a-1/result');
        expect(document.querySelector('#q-l-1')).toBeNull();
    },
);

it('offers to take an abandoned one again, the same way', async () => {
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({ status: 'ABANDONED', deadlineAt: '2026-12-24T01:40:00Z' }),
    );
    vi.mocked(api.startAttempt).mockResolvedValue(attempt({ id: 'a-2' }));
    await open();
    expect(text()).toContain(t.abandonedTitle);
    await click(t.again);
    expect(vi.mocked(api.startAttempt).mock.calls[0][0]).toEqual({
        testId: 't-1',
        sectionIds: attempt().sections.map(({ sectionId }) => sectionId),
        timeLimitSeconds: 2400,
    });
    expect(router.push).toHaveBeenCalledWith('/attempts/a-2');
});

it('does not say whose attempt it is', async () => {
    vi.mocked(api.getAttempt).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    vi.mocked(api.getPaper).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await open();
    expect(text()).toContain(messages.status.notFoundTitle);
});

it('writes beside the task, as plain text', async () => {
    await open('/attempts/a-1?part=WRITING_TASK_1');
    expect(text()).toContain('Viết thư cho bạn.');
    await write(
        document.querySelector<HTMLTextAreaElement>('#q-w-1 textarea')!,
        '<b>Hi</b> there',
    );
    expect(document.querySelector('#q-w-1 b')).toBeNull();
    expect(text()).toContain('2 / 120 từ');
});

it('counts both numbers of a question with two answers', async () => {
    vi.mocked(api.getPaper).mockResolvedValue(
        paper({
            sections: [
                section('READING_PASSAGE_1', [
                    group('MULTI_RESPONSE', [question(21, { points: 2 })]),
                ]),
            ],
        }),
    );
    await open();
    expect(text()).toContain('0/2 câu phần này');
    expect(number('Câu 21–22')).toBeTruthy();
});

/** Opens an attempt with this many seconds left. */
const timed = (seconds: number, changes: Partial<api.Attempt> = {}) => {
    const now = attempt({
        deadlineAt: new Date(Date.now() + seconds * 1000).toISOString(),
        ...changes,
    });
    vi.mocked(api.getAttempt).mockResolvedValue(now);
    save.mockResolvedValue(now);
    return now;
};
const clock = () => document.querySelector('[role=timer]');
const offline = new ApiError(null, 'NETWORK');

it('has no clock when the attempt has no limit', async () => {
    await open();
    expect(clock()).toBeNull();
});

it('shows the time left, and says it aloud twice only', async () => {
    timed(3605);
    await open();
    expect(clock()!.textContent).toMatch(/^1:00:0\d$/);
    expect(clock()!.closest('[aria-live=polite], [role=status]')).toBeNull();
    const said = () =>
        [...document.querySelectorAll('header [role=status]')]
            .map((element) => element.textContent)
            .join('');
    const heard = new Set<string>();
    for (let i = 0; i < 354; i++) {
        await wait(10_000);
        heard.add(said());
    }
    expect([...heard]).toEqual(['', 'Còn 5 phút']);
    expect(said()).toBe('');
    await wait(5500);
    expect(said()).toBe('Còn 1 phút');
    await wait(10_000);
    expect(said()).toBe('');
}, 20_000);

it('does not warn about a moment that was over before it opened', async () => {
    timed(180);
    await open();
    await wait(2000);
    expect(text()).not.toContain('Còn 5 phút');
    expect(text()).not.toContain('Còn 3 phút');
});

it('locks the paper, sends the rest and submits once when time is up', async () => {
    timed(5);
    await open();
    await wait(4000);
    await click(radio('l-1', 0));
    await click(t.submit);
    const order: string[] = [];
    const now = await save('', []);
    const result = await submit('');
    save.mockReset().mockImplementation(async () => (order.push('save'), now));
    let done = () => {};
    submit.mockReset().mockImplementation(() => {
        order.push('submit');
        return new Promise((resolve) => (done = () => resolve(result)));
    });
    await wait(1500);
    expect(order).toEqual(['save', 'submit']);
    expect(dialog()!.textContent).toContain(t.timeUp);
    expect(document.querySelectorAll('[role=alertdialog]')).toHaveLength(1);
    expect((radio('l-1', 1) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => done());
    await wait(5000);
    expect(order).toEqual(['save', 'submit']);
    expect(router.replace).toHaveBeenCalledWith(
        '/attempts/a-1/result?confirm=1',
    );
    expect(toast.success).toHaveBeenCalledWith(
        messages.practice.toast.timeUp.title,
        messages.practice.toast.timeUp.text,
    );
    expect(localStorage.length).toBe(0);
});

it('does not submit twice when time runs out while it is submitting', async () => {
    timed(3);
    await open();
    submit.mockImplementation(() => new Promise(() => {}));
    await click(await confirm());
    await wait(4000);
    expect(submit).toHaveBeenCalledTimes(1);
});

it('waits for the network when time is up, then sends and submits', async () => {
    const now = timed(3);
    await open();
    save.mockRejectedValue(offline);
    await click(radio('l-1', 0));
    await wait(4000);
    expect(submit).not.toHaveBeenCalled();
    expect(dialog()!.textContent).toContain('Còn 1 câu chưa gửi được');
    save.mockResolvedValue(now);
    await act(async () => window.dispatchEvent(new Event('online')));
    await settle();
    expect(submit).toHaveBeenCalledTimes(1);
    expect(localStorage.length).toBe(0);
});

it('submits by itself when a later try to send gets through', async () => {
    const now = timed(3);
    await open();
    save.mockRejectedValue(offline);
    await click(radio('l-1', 0));
    await wait(4000);
    save.mockResolvedValue(now);
    await wait(16_000);
    expect(submit).toHaveBeenCalledTimes(1);
});

it('says what did not arrive in time, and submits the rest when told to', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
        ...navigator,
        userAgent: navigator.userAgent,
        clipboard: { writeText },
    });
    timed(5);
    await open('/attempts/a-1?part=WRITING_TASK_1');
    save.mockRejectedValue(offline);
    await write(
        document.querySelector<HTMLTextAreaElement>('#q-w-1 textarea')!,
        'Dear Lan',
    );
    await click('Nghe · Phần 1');
    await click(radio('l-2', 0));
    await wait(5000);
    expect(submit).not.toHaveBeenCalled();
    await wait(31_000);
    expect(submit).not.toHaveBeenCalled();
    expect(dialog()!.textContent).toContain(
        'Câu trả lời mới nhất của 2 câu không gửi kịp',
    );
    expect(dialog()!.textContent).toContain('Nghe · Phần 1: câu 2');
    await click(t.copy);
    expect(writeText).toHaveBeenCalledWith('Dear Lan');
    save.mockClear();
    await click(t.submitSaved);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith(
        '/attempts/a-1/result?confirm=1',
    );
});

it('does not call an answer lost when only its flag did not arrive', async () => {
    const now = timed(3);
    now.sections[0].answers = [saved('l-1', { choices: ['A'] })];
    await open();
    save.mockRejectedValue(offline);
    await click(document.querySelector<HTMLElement>('#q-l-1 [aria-pressed]')!);
    await wait(3000);
    expect(submit).not.toHaveBeenCalled();
    await wait(31_000);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(
        '/attempts/a-1/result?confirm=1',
    );
});

it('believes the server when that says time is up', async () => {
    timed(600);
    await open();
    save.mockRejectedValue(new ApiError(409, 'ATTEMPT_EXPIRED'));
    await click(radio('l-1', 0));
    await wait(1500);
    expect(dialog()!.textContent).toContain('1 câu không gửi kịp');
    expect(submit).not.toHaveBeenCalled();
});

it('leaves submitting to the learner when time was up before it opened', async () => {
    const now = timed(-600);
    now.sections[0].answers = [saved('l-1', { choices: ['A'] })];
    await open();
    await wait(5000);
    expect(submit).not.toHaveBeenCalled();
    expect(dialog()!.textContent).toContain('Bài đã lưu 1/5 câu');
    await click(
        [...dialog()!.querySelectorAll('button')].find(
            (b) => b.textContent === t.submit,
        )!,
    );
    expect(submit).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
});

it('keeps the button when submitting at the end fails', async () => {
    timed(2);
    submit.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE'));
    await open();
    await wait(3000);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(dialog()!.querySelector('[role=alert]')).not.toBeNull();
    await click(
        [...dialog()!.querySelectorAll('button')].find(
            (b) => b.textContent === t.submit,
        )!,
    );
    expect(router.replace).toHaveBeenCalledWith(
        '/attempts/a-1/result?confirm=1',
    );
});

/** Every event that was sent, in order. */
const told = () =>
    vi.mocked(api.reportActivity).mock.calls.flatMap(([, events]) => events);
const types = () => told().map(({ type }) => type);

it('tells what the learner did, in order and without gaps', async () => {
    await open();
    await click(radio('l-1', 0));
    await click(radio('l-1', 1));
    await click('Đánh dấu câu 2');
    await click(number('Câu 2'));
    await click('Đọc · Bài đọc 1');
    expect(api.reportActivity).not.toHaveBeenCalled();
    await wait(15_000);
    expect(types()).toEqual([
        'ATTEMPT_OPEN',
        'PART_OPEN',
        'ANSWER_CHANGE',
        'ANSWER_CHANGE',
        'QUESTION_FLAG',
        'QUESTION_VIEW',
        'PART_OPEN',
    ]);
    expect(told().map(({ seq }) => seq)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(told()[3]).toMatchObject({
        sectionId: 's-LISTENING_PART_1',
        questionId: 'l-1',
        payload: {
            from: { choices: ['A'], text: '' },
            to: { choices: ['B'], text: '' },
        },
    });
    expect(told()[5].payload).toEqual({ via: 'BAR' });
});

it('tells a typed answer once, when typing rests or the field is left', async () => {
    const typed = paper({
        sections: [
            section('READING_PASSAGE_1', [
                group('SENTENCE_COMPLETION', [
                    question(1, { id: 'r-1', options: [] }),
                    question(2, { id: 'r-2', options: [] }),
                ]),
            ]),
        ],
    });
    vi.mocked(api.getPaper).mockResolvedValue(typed);
    save.mockImplementation(async (_, sent) => {
        const now = attempt();
        now.sections[0].answers = sent.map((one) =>
            saved(one.questionId, { text: one.text }),
        );
        return now;
    });
    await open(reading);
    const [one, two] =
        document.querySelectorAll<HTMLInputElement>('[id^="q-r"] input');
    await act(async () => one.focus());
    await write(one, 'sta');
    await write(one, 'station');
    await wait(2100);
    await write(one, 'stations');
    await act(async () => two.focus());
    await wait(15_000);
    expect(
        told()
            .filter(({ type }) => type === 'ANSWER_CHANGE')
            .map(({ payload }) => [payload.from.text, payload.to.text]),
    ).toEqual([
        ['', 'station'],
        ['station', 'stations'],
    ]);
    // Told before the next question is, or the time would go to that one.
    expect(types().slice(-2)).toEqual(['ANSWER_CHANGE', 'QUESTION_VIEW']);
});

it('keeps drafts ten seconds apart, and the last one when leaving', async () => {
    await open('/attempts/a-1?part=WRITING_TASK_1');
    const field = () =>
        document.querySelector<HTMLTextAreaElement>('#q-w-1 textarea')!;
    await write(field(), 'Dear');
    await wait(4000);
    await write(field(), 'Dear Lan');
    await wait(6000);
    await write(field(), 'Dear Lan,');
    await wait(5500);
    await write(field(), 'Dear Lan, hi');
    await screen.render(null);
    const texts = told().filter(({ type }) => type === 'WRITING_DRAFT');
    expect(texts.map(({ payload }) => payload.text)).toEqual([
        'Dear Lan',
        'Dear Lan, hi',
    ]);
    expect(types()).not.toContain('ANSWER_CHANGE');
    expect(
        told()
            .filter(({ type }) => type === 'WRITING_PAUSE')
            .map(({ payload }) => Math.round(payload.ms / 1000)),
    ).toEqual([6, 6]);
});

it('hears the recording, but not what the player does by itself', async () => {
    await open();
    const audio = document.querySelector('audio')!;
    Object.defineProperty(audio, 'readyState', { value: 1 });
    const fire = (type: string) =>
        act(async () => void audio.dispatchEvent(new Event(type)));
    // The player goes to its place once a link has loaded.
    await fire('seeking');
    await fire('ratechange');
    await fire('play');
    audio.currentTime = 30;
    await fire('timeupdate');
    for (const to of [25, 18, 12]) {
        audio.currentTime = to;
        await fire('seeking');
    }
    await wait(600);
    await fire('pause');
    await wait(15_000);
    expect(
        told()
            .filter(({ type }) => type.startsWith('AUDIO_'))
            .map(({ type, payload }) => [type, payload]),
    ).toEqual([
        ['AUDIO_PLAY', { mediaId: 'm-1', at: 0 }],
        ['AUDIO_SEEK', { mediaId: 'm-1', at: 30, seekTo: 12 }],
        ['AUDIO_PAUSE', { mediaId: 'm-1', at: 12 }],
    ]);
});

it.each([
    ['nothing about it can be sent', new ApiError(null, 'NETWORK_ERROR')],
    ['the server refuses it', new ApiError(400, 'INVALID_REQUEST')],
])('takes the test all the same when %s', async (_, error) => {
    vi.mocked(api.reportActivity).mockRejectedValue(error);
    await open();
    await click(radio('l-1', 0));
    await wait(40_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role=alert]')).toBeNull();
    await click(t.submit);
    await click(
        [...dialog()!.querySelectorAll('button')].find((one) =>
            one.textContent!.includes(t.submit),
        )!,
    );
    expect(router.replace).toHaveBeenCalledWith(
        '/attempts/a-1/result?confirm=1',
    );
});

it('gives the room of the activity to an answer when the browser is full', async () => {
    await open();
    localStorage.setItem('bandup.activity.u-1.a-0.s-0', '[]');
    const set = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
        this: Storage,
        key,
        value,
    ) {
        if (Object.keys(this).some((one) => one.startsWith('bandup.activity.')))
            throw new DOMException('full', 'QuotaExceededError');
        set.call(this, key, value);
    });
    await click(radio('l-1', 0));
    expect(localStorage.getItem('bandup.answer.u-1.a-1.l-1')).toContain('"A"');
    expect(localStorage.getItem('bandup.activity.u-1.a-0.s-0')).toBeNull();
});

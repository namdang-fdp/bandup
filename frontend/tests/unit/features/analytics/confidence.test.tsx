// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/analytics/api/analytics';
import { ConfidenceStep } from '@/features/analytics/components/confidence-step';
import { Feelings } from '@/features/analytics/components/feelings';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { analysis, signal } from './fixtures';

vi.mock('@/features/analytics/api/analytics');

const t = messages.analytics;
const screen = setup();
const get = vi.mocked(api.getAnalysis);
const confirm = vi.mocked(api.confirmConfidence);
const done = vi.fn();
const labels = new Map([
    ['l-14', 'Nghe · Câu 14'],
    ['r-7', 'Đọc · Câu 7'],
    ['r-8', 'Đọc · Câu 8'],
]);
const guesses = analysis([
    signal('r-7', {
        inferred: 'UNSURE',
        signs: ['SLOW'],
        totalTimeMs: 24_000,
        medianMs: 10_000,
    }),
    signal('l-14', {
        skill: 'LISTENING',
        inferred: 'UNSURE',
        signs: ['CHANGED', 'FLAGGED'],
        changeCount: 3,
    }),
    signal('r-8'),
]);
const step = (sent = () => Promise.resolve(true)) =>
    screen.render(
        <ConfidenceStep
            attemptId="a-1"
            title="Chuyến tàu sớm"
            labels={labels}
            sent={sent}
            onDone={done}
        />,
    );
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.resetAllMocks();
    get.mockResolvedValue(guesses);
    confirm.mockResolvedValue(guesses);
});
afterEach(() => void vi.useRealTimers());

it('says why it asks, in the order of the paper, and never what was right', async () => {
    await step();
    const rows = [...document.querySelectorAll('li')].map(
        (row) => row.textContent,
    );
    expect(rows).toEqual([
        'Nghe · Câu 14 Đổi đáp án 3 lần · Còn đánh dấu lúc nộp',
        'Đọc · Câu 7 Lâu gấp 2,4 lần nhịp của bạn',
    ]);
    expect(text()).not.toMatch(/đúng|sai/);
});

it('sends an answer for every question it showed', async () => {
    await step();
    await click(document.querySelectorAll<HTMLElement>('[role=checkbox]')[1]);
    await click('Xác nhận 1 câu');
    expect(confirm.mock.calls[0]).toEqual([
        'a-1',
        {
            skipped: false,
            answers: [
                { questionId: 'l-14', confidence: 'UNSURE' },
                { questionId: 'r-7', confidence: 'SURE' },
            ],
        },
    ]);
    expect(done).toHaveBeenCalledTimes(1);
});

it('goes to the score at once when it is skipped, whatever the server says', async () => {
    confirm.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR'));
    await step();
    await click(t.confirm.skip);
    expect(confirm.mock.calls[0][1]).toEqual({ skipped: true, answers: [] });
    expect(done).toHaveBeenCalledTimes(1);
});

it('says so when the answers do not arrive, and can still be skipped', async () => {
    confirm.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await step();
    await click('Xác nhận 2 câu');
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(done).not.toHaveBeenCalled();
    await click(t.confirm.skip);
    expect(done).toHaveBeenCalled();
});

it.each([
    ['nobody seemed unsure', analysis([signal('r-8')])],
    [
        'it was answered before',
        { ...guesses, confirmation: 'SKIPPED' as const },
    ],
])('asks nothing when %s', async (_, data) => {
    get.mockResolvedValue(data);
    await step();
    expect(done).toHaveBeenCalled();
    expect(document.querySelector('[role=checkbox]')).toBeNull();
});

it('asks again while the guesses are not ready, for three seconds at most', async () => {
    get.mockResolvedValue(analysis([], { status: 'PENDING' }));
    await step();
    await wait(2500);
    expect(get.mock.calls.length).toBeGreaterThan(3);
    expect(done).not.toHaveBeenCalled();
    await wait(600);
    expect(done).toHaveBeenCalled();
});

it('does not guess from half of the story', async () => {
    await step(() => Promise.resolve(false));
    expect(get).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalled();
});

it('waits three seconds at most for the sending too', async () => {
    await step(() => new Promise(() => {}));
    await wait(2900);
    expect(done).not.toHaveBeenCalled();
    await wait(200);
    expect(done).toHaveBeenCalled();
});

it('counts what the learner said over what was guessed', async () => {
    get.mockResolvedValue(
        analysis([
            signal('1', { correct: false }),
            signal('2', { correct: false, confirmed: 'UNSURE' }),
            signal('3', { inferred: 'UNSURE' }),
            signal('4'),
            signal('5'),
            signal('6', { inferred: null, correct: false }),
        ]),
    );
    await screen.render(<Feelings attemptId="a-1" />);
    expect(text()).toContain('chắc 60%');
    expect(text()).toContain('1 câu chắc mà sai');
    expect(button('Xem 1 câu')!.getAttribute('href')).toBe(
        '/attempts/a-1/review?show=sure',
    );
    expect(
        [...document.querySelectorAll('dl > div')].map(
            (one) => one.textContent,
        ),
    ).toEqual(['chắc và đúng2', 'phân vân mà đúng1', 'phân vân và sai1']);
});

it('says when there is too little to know, and nothing for writing alone', async () => {
    get.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await screen.render(<Feelings attemptId="a-1" />);
    expect(text()).toContain(t.feelings.missing);
    get.mockResolvedValue(analysis([signal('1', { inferred: null })]));
    await screen.render(<Feelings key="2" attemptId="a-2" />);
    expect(text()).toContain(t.feelings.missing);
    get.mockResolvedValue(analysis([]));
    await screen.render(<Feelings key="3" attemptId="a-3" />);
    expect(text()).not.toContain(t.feelings.title);
});

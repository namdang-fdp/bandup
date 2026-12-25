// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as decks from '@/features/vocabulary/api/decks';
import * as api from '@/features/vocabulary/api/reviews';
import { ReviewPage } from '@/features/vocabulary/components/review-page';
import { ReviewRound } from '@/features/vocabulary/components/review-round';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';
import { card } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');
vi.mock('@/features/vocabulary/api/reviews');
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));

const t = messages.wordReview;
const screen = setup();
let user = 0;
let sent: [string, string][];
let today: api.Today[];

const due = (
    term: string,
    meaning: string,
    deckId: string,
    changes: Partial<api.DueWord> = {},
): api.DueWord => ({
    deckId,
    card: card(term, meaning),
    hardDays: 2,
    goodDays: 6,
    sameMeaning: [],
    ...changes,
});
const counts = (enVi: number, viEn: number): api.Today[] => [
    { direction: 'EN_VI', dueCount: enVi, newCount: 0, waitingCount: 0 },
    { direction: 'VI_EN', dueCount: viEn, newCount: 0, waitingCount: 0 },
];
const open = (page: ReactNode) => screen.render(page, { id: `r-${user}` });
const press = async (key: string) => {
    await act(async () => {
        const target = document.activeElement ?? document.body;
        const event = new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
        });
        target.dispatchEvent(event);
        // What a browser does for a button that has the focus.
        if (
            !event.defaultPrevented &&
            (key === 'Enter' || key === ' ') &&
            target instanceof HTMLButtonElement
        )
            target.click();
    });
    await settle();
};
const grade = async (key: string) => {
    await press(' ');
    await press(key);
};
const submit = async (typed: string) => {
    const field = document.querySelector<HTMLInputElement>('input')!;
    await write(field, typed);
    await act(async () => field.form!.requestSubmit());
    await settle();
};

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    user++;
    sent = [];
    today = counts(2, 3);
    vi.mocked(api.getToday).mockImplementation(async () => today);
    vi.mocked(api.getDue).mockResolvedValue([
        due('commute', 'đi lại', 'd-1'),
        due('landfill', 'bãi rác', 'd-2'),
    ]);
    vi.mocked(decks.sendAnswers).mockImplementation(async (deck, answers) => {
        for (const { itemId, rating } of answers)
            sent.push([deck, `${itemId} ${rating}`]);
        return [];
    });
});
afterEach(() => vi.restoreAllMocks());

it('reviews the words of every deck and sends each answer to its own', async () => {
    await open(<ReviewRound direction="EN_VI" />);
    await press(' ');
    expect(button('Hơi nhớ')!.textContent).toBe('Hơi nhớ2 ngày');
    expect(button('Nhớ rõ')!.textContent).toBe('Nhớ rõ6 ngày');
    expect(button('Quên rồi')!.textContent).toBe('Quên rồiHôm nay');
    await press('1');
    await grade('3');
    // It comes back, and what was worked out before the mistake no longer holds.
    expect(text()).toContain('commute');
    await press(' ');
    expect(button('Nhớ rõ')!.textContent).toBe('Nhớ rõ');
    today = counts(0, 3);
    await press('3');
    expect(sent).toEqual([
        ['d-1', 'c-commute AGAIN'],
        ['d-1', 'c-commute GOOD'],
        ['d-2', 'c-landfill GOOD'],
    ]);
    expect(text()).toContain(t.done.title);
    expect(text()).toContain('1 từ còn vấp');
    expect(button('Việt → Anh: 3 từ')!.getAttribute('href')).toBe(
        '/review/vi-en',
    );
    expect(button('Ôn tiếp')).toBeUndefined();
});

it('goes on with the next words', async () => {
    today = counts(5, 0);
    await open(<ReviewRound direction="EN_VI" />);
    await grade('3');
    await grade('3');
    vi.mocked(api.getDue).mockResolvedValue([due('renewable', 'x', 'd-3')]);
    await click('Ôn tiếp 5 từ');
    expect(text()).toContain('renewable');
    expect(text()).toContain('0/1');
});

it('says when a typed word comes back', async () => {
    vi.mocked(api.getDue).mockResolvedValue([
        due('begin', 'bắt đầu', 'd-1', { sameMeaning: ['start'] }),
        due('landfill', 'bãi rác', 'd-2'),
    ]);
    await open(<ReviewRound direction="VI_EN" />);
    await submit('start');
    expect(text()).toContain(messages.vocabulary.type.other);
    await submit('begin');
    expect(text()).toContain('Ôn lại sau 6 ngày.');
    await press('Enter');
    await submit('landfil');
    expect(text()).toContain(messages.vocabulary.type.near);
    expect(text()).toContain('Ôn lại sau 2 ngày.');
    await press('Enter');
    expect(sent.map(([, answer]) => answer)).toEqual([
        'c-begin GOOD',
        'c-landfill HARD',
    ]);
});

it('does not ask again what still waits in this browser', async () => {
    vi.mocked(decks.sendAnswers).mockRejectedValue(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await open(<ReviewRound direction="EN_VI" />);
    await grade('3');
    await open(<div />);
    await open(<ReviewRound direction="EN_VI" />);
    expect(text()).toContain('0/1');
    expect(text()).toContain('landfill');
});

it('waits for the answers of the last visit before it asks what is due', async () => {
    let arrive = () => {};
    vi.mocked(decks.sendAnswers).mockImplementation(
        () => new Promise((done) => (arrive = () => done([]))),
    );
    await open(<ReviewRound direction="EN_VI" />);
    await grade('3');
    await open(<div />);
    vi.mocked(api.getDue).mockClear();
    await open(<ReviewRound direction="EN_VI" />);
    expect(api.getDue).not.toHaveBeenCalled();
    await act(async () => arrive());
    await settle();
    expect(api.getDue).toHaveBeenCalledTimes(1);
});

it('says that today is done', async () => {
    vi.mocked(api.getDue).mockResolvedValue([]);
    await open(<ReviewRound direction="EN_VI" />);
    expect(text()).toContain(t.round.emptyTitle);
    expect(button(t.round.back)!.getAttribute('href')).toBe('/review');
});

const word = (
    term: string,
    days: [number | null, number | null],
): api.Word => ({
    id: `c-${term}`,
    term,
    meaningVi: `nghĩa ${term}`,
    ipa: null,
    deckId: 'd-1',
    deckTitle: 'Môi trường',
    directions: [
        { direction: 'EN_VI', dueInDays: days[0] },
        { direction: 'VI_EN', dueInDays: days[1] },
    ],
});

it('shows what is due and when every word comes back', async () => {
    today = [
        { direction: 'EN_VI', dueCount: 100, newCount: 0, waitingCount: 40 },
        { direction: 'VI_EN', dueCount: 0, newCount: 0, waitingCount: 0 },
    ];
    vi.mocked(api.listWords).mockResolvedValue({
        data: [word('commute', [6, 0]), word('<img src=x>', [null, 1])],
        meta: { total: 2 },
    });
    await open(<ReviewPage />);
    expect(text()).toContain('100 từ hôm nay · 40 từ nữa để hôm sau');
    expect(text()).toContain(t.nothing);
    expect(button(t.start)!.closest('a')!.getAttribute('href')).toBe(
        '/review/en-vi',
    );
    expect(text()).toContain('Anh → Việt: Sau 6 ngày');
    expect(text()).toContain('Việt → Anh: Hôm nay');
    expect(text()).toContain('Anh → Việt: Chưa ôn');
    expect(document.querySelector('img[src=x]')).toBeNull();
    await click(t.list.HARD);
    expect(vi.mocked(api.listWords).mock.lastCall![0].filter).toBe('HARD');
});

it('leads a learner without words to the decks', async () => {
    today = counts(0, 0);
    vi.mocked(api.listWords).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    await open(<ReviewPage />);
    expect(text()).toContain(t.list.emptyTitle);
    expect(button(t.list.decks)!.getAttribute('href')).toBe('/decks');
});

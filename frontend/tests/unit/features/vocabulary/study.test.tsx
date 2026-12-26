// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/vocabulary/api/decks';
import { ChoiceRound } from '@/features/vocabulary/components/choice-round';
import { ClozeRound } from '@/features/vocabulary/components/cloze-round';
import { DeckTest } from '@/features/vocabulary/components/deck-test';
import { FlipRound } from '@/features/vocabulary/components/flip-round';
import { MatchRound } from '@/features/vocabulary/components/match-round';
import { TypeRound } from '@/features/vocabulary/components/type-round';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';
import { card, deck, server, words } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.vocabulary;
const screen = setup();
let backend: ReturnType<typeof server>;
let user = 0;

/** The id tells users apart, because the store of a user lives as long as the tab. */
const open = async (page: ReactNode, address = '/') => {
    history.replaceState(null, '', address);
    return screen.render(page, { id: `s-${user}` });
};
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
const field = () => document.querySelector<HTMLInputElement>('input')!;
const submit = async (typed: string) => {
    await write(field(), typed);
    await act(async () => field().form!.requestSubmit());
    await settle();
};
const next = () => click(t.study.next);
/** Everything the learner answered, sent or not. */
const given = () =>
    [
        ...backend.answers,
        ...Object.values({ ...localStorage })
            .map((raw) => JSON.parse(raw))
            .sort((a, b) => a.order - b.order)
            .map(({ answer }) => answer as api.Answer),
    ].map(({ itemId, rating, activity, typedAnswer, confusedItemId }) =>
        [itemId, activity, rating, typedAnswer ?? confusedItemId]
            .filter(Boolean)
            .join(' '),
    );

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    localStorage.clear();
    user++;
    backend = server(deck());
    vi.mocked(api.getDeck).mockImplementation(async () => backend.deck);
    vi.mocked(api.sendAnswers).mockImplementation(backend.send);
});
afterEach(() => vi.restoreAllMocks());

it('flips cards with the keyboard, and a forgotten one comes back', async () => {
    await open(<FlipRound id="d-1" />);
    // Nothing to grade before the card was turned.
    await press('3');
    expect(given()).toEqual([]);
    for (const grade of ['1', '2', '3', '3']) {
        await press(' ');
        await press(grade);
    }
    expect(text()).toContain('3/4');
    await press(' ');
    await click(t.flip.GOOD);
    expect(text()).toContain('Xong 4 thẻ');
    expect(text()).toContain('3 thẻ đúng ngay lần đầu. Cả bộ đã thuộc 4/4.');
    expect(text()).toContain('1 thẻ phải trả lời lại');
    // The end of a round sends at once.
    expect(backend.answers).toHaveLength(5);
    expect(given()).toEqual([
        'c-commute FLASHCARD AGAIN',
        'c-landfill FLASHCARD HARD',
        'c-cut-down-on FLASHCARD GOOD',
        'c-renewable FLASHCARD GOOD',
        'c-commute FLASHCARD GOOD',
    ]);
    expect(backend.answers[0].durationMs).toBeGreaterThanOrEqual(0);
    await click('Học 4 thẻ tiếp');
    expect(text()).toContain('0/4');
});

it('keeps the pronunciation back while asking for the English word', async () => {
    await open(<FlipRound id="d-1" />, '/?direction=vi-en');
    const front = () =>
        document.querySelector('[aria-hidden=false]')!.textContent;
    expect(front()).toContain('đi lại hằng ngày');
    expect(front()).not.toContain('/kəˈmjuːt/');
    expect(front()).not.toContain('commute');
    await press(' ');
    expect(front()).toContain('/kəˈmjuːt/');
    await open(<ChoiceRound id="d-1" />, '/?direction=vi-en');
    expect(text()).not.toContain('/kəˈmjuːt/');
    await open(<TypeRound id="d-1" />);
    expect(text()).not.toContain('/kəˈmjuːt/');
});

const options = () =>
    [...document.querySelectorAll<HTMLButtonElement>('ol button')].map(
        (element) => element.textContent!.slice(1),
    );

it('says at once whether a choice was right', async () => {
    await open(<ChoiceRound id="d-1" />);
    expect(options()).toHaveLength(4);
    const wrong = options().indexOf('cắt giảm') + 1;
    await press(String(wrong));
    expect(document.querySelector('[role=status] b')!.textContent).toBe(
        'commute',
    );
    expect(text()).toContain(t.study.comesBack);
    // Once is enough.
    await press('1');
    expect(given()).toEqual(['c-commute CHOICE AGAIN c-cut-down-on']);
    await press('Enter');
    expect(text()).toContain('landfill');
    await press(String(options().indexOf('bãi chôn rác') + 1));
    expect(text()).toContain(t.study.right);
    expect(given()[1]).toBe('c-landfill CHOICE GOOD');
});

it('checks what was typed', async () => {
    await open(<TypeRound id="d-1" />);
    expect(document.activeElement).toBe(field());
    // Digits are only text here.
    await press('1');
    expect(given()).toEqual([]);
    await submit('computer');
    expect(text()).toContain('Đáp án: commute');
    await press('Enter');
    await submit(' Landfill.');
    expect(text()).toContain(t.study.right);
    await next();
    await submit('cut dwon on');
    expect(text()).toContain(t.type.near);
    expect(text()).not.toContain(t.study.comesBack);
    await next();
    await click(t.type.giveUp);
    expect(given()).toEqual([
        'c-commute TYPING AGAIN computer',
        'c-landfill TYPING GOOD  Landfill.',
        'c-cut-down-on TYPING HARD cut dwon on',
        'c-renewable TYPING AGAIN',
    ]);
});

it('lets the learner try again after another word with the same meaning', async () => {
    backend = server(
        deck([card('begin', 'bắt đầu'), card('start', 'bắt đầu')]),
    );
    await open(<TypeRound id="d-1" />);
    await submit('start');
    expect(text()).toContain(t.type.other);
    expect(given()).toEqual([]);
    await submit('begin');
    expect(given()).toEqual(['c-begin TYPING GOOD begin']);
});

it('asks for the word that is missing in an example, and only where there is one', async () => {
    backend = server(
        deck([
            card('take up', 'bắt đầu', {
                ipa: '/teɪk/',
                exampleEn: 'She took up yoga.',
                exampleVi: 'Cô ấy bắt đầu tập yoga.',
            }),
            card('landfill', 'bãi chôn rác', {
                exampleEn: 'It ends up in landfill.',
            }),
            card('renewable', 'tái tạo được'),
        ]),
    );
    vi.mocked(api.sendAnswers).mockImplementation(backend.send);
    await open(<ClozeRound id="d-1" />);
    expect(text()).toContain('0/2');
    expect(text()).toContain('She chỗ trống yoga.');
    expect(text()).toContain('Cô ấy bắt đầu tập yoga.');
    expect(text()).not.toContain('took');
    await submit('take up');
    expect(text()).toContain(t.cloze.near);
    expect(text()).toContain('Đáp án: took up');
    expect(text()).not.toContain('/teɪk/');
    await next();
    // Without a translation the meaning has to do.
    expect(text()).toContain('bãi chôn rác');
    await submit('landfill');
    await next();
    expect(text()).toContain('Xong 2 thẻ');
    expect(backend.answers.map(({ direction }) => direction)).toEqual([
        'VI_EN',
        'VI_EN',
    ]);
    expect(given()).toEqual([
        'c-take-up CLOZE HARD take up',
        'c-landfill CLOZE GOOD landfill',
    ]);
});

it('goes on when the card on screen is deleted elsewhere', async () => {
    const client = await open(<FlipRound id="d-1" />);
    await press(' ');
    backend.deck = deck(words().slice(1));
    await act(() => client.invalidateQueries());
    await settle();
    expect(text()).toContain('0/3');
    expect(text()).toContain('landfill');
    await press('3');
    expect(given()).toEqual([]);
});

it('keeps going offline and says how much waits', async () => {
    vi.mocked(api.sendAnswers).mockRejectedValue(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await open(<FlipRound id="d-1" />);
    for (let i = 0; i < 4; i++) {
        await press(' ');
        await press('3');
    }
    expect(text()).toContain('Cả bộ đã thuộc 4/4');
    expect(text()).toContain('4 câu trả lời được giữ trên máy này');
});

it('says why a refused answer is not saved, and tries again', async () => {
    backend = server(deck([card('a', 'b')]));
    vi.mocked(api.sendAnswers)
        .mockImplementation((id, batch) => backend.send(id, batch))
        .mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN'));
    await open(<FlipRound id="d-1" />);
    await press(' ');
    await press('3');
    expect(text()).toContain(messages.errors.FORBIDDEN);
    await click(t.study.retry);
    expect(backend.answers).toHaveLength(1);
});

const radio = (question: number, answer: string) =>
    [
        ...document
            .querySelectorAll('[role=radiogroup]')
            [question].querySelectorAll('label'),
    ]
        .find((label) => label.textContent === answer)!
        .querySelector<HTMLElement>('[role=radio]')!;

it('marks a test only after it is submitted, and leaves blanks out', async () => {
    await open(<DeckTest id="d-1" />);
    await click(radio(0, 'cắt giảm'));
    await click(radio(0, 'đi lại hằng ngày'));
    await click(radio(1, 'cắt giảm'));
    expect(text()).toContain('đã trả lời 2/4');
    expect(text()).not.toContain(t.choice.rightAnswer);
    expect(given()).toEqual([]);
    const closing = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(closing);
    expect(closing.defaultPrevented).toBe(true);

    await click(t.test.submit);
    expect(text()).toContain('Còn 2 câu chưa trả lời');
    await click(t.test.keepGoing);
    expect(given()).toEqual([]);
    await click(t.test.submit);
    await click(
        document.querySelector<HTMLElement>(
            '[role=alertdialog] button:last-child',
        )!,
    );
    expect(text()).toContain('Đúng 1/4 câu');
    expect(text()).toContain(t.choice.rightAnswer);
    expect(text()).toContain(t.test.blank);
    expect(backend.answers.map(({ durationMs }) => durationMs)).toEqual([
        undefined,
        undefined,
    ]);
    expect(given()).toEqual([
        'c-commute CHOICE GOOD',
        'c-landfill CHOICE AGAIN c-cut-down-on',
    ]);
    expect(button(t.test.submit)).toBeUndefined();
});

const evil = (n: number) => `<img src=x onerror=alert\`${n}\`>`;
it.each([
    ['flip', FlipRound],
    ['choice', ChoiceRound],
    ['type', TypeRound],
    ['cloze', ClozeRound],
    ['test', DeckTest],
])('shows HTML as text: %s', async (_name, Page) => {
    backend = server(
        deck(
            [1, 2, 3, 4].map((n) =>
                card(evil(n), evil(n + 10), {
                    id: `c-${n}`,
                    ipa: evil(20),
                    exampleEn: `${evil(21)} ${evil(n)}`,
                    exampleVi: evil(22),
                }),
            ),
        ),
    );
    await open(<Page id="d-1" />);
    await press(' ');
    await press('1');
    if (field()) await submit('x');
    expect(text()).toContain('onerror');
    expect(document.querySelector('img[src=x]')).toBeNull();
});

it.each([
    ['choice', ChoiceRound, t.modes.locked.options],
    ['test', DeckTest, t.modes.locked.options],
    ['cloze', ClozeRound, t.modes.locked.example],
    ['match', MatchRound, t.modes.locked.pairs],
])('explains a deck too small for %s', async (_name, Page, why) => {
    backend = server(deck(words().slice(0, 1)));
    await open(<Page id="d-1" />);
    expect(text()).toContain(why);
});

it('explains an empty deck', async () => {
    backend = server(deck([]));
    await open(<FlipRound id="d-1" />);
    expect(text()).toContain(t.study.emptyText);
});

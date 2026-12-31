// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { AttemptReview } from '@/features/practice/components/attempt-review';
import { ReadingHint } from '@/features/practice/components/reading-hint';
import { noMarks, type MarkContent } from '@/features/practice/utils/reader';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import {
    attempt,
    attemptWords,
    deckWord,
    group,
    paper,
    partDeck,
    question,
    result,
    savedWord,
    section,
    wrong,
} from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice.review;
const reader = messages.practice.reader;
const wordText = messages.practice.words;
const screen = setup();
const filler = ' Rain fell on the quiet town.'.repeat(6);
const test = paper({
    sections: [
        section(
            'READING_PASSAGE_1',
            [
                group('MCQ_SINGLE', [question(1), question(2), question(3)]),
                group('COMPLETION', [
                    question(4, { text: 'The ferry ____.', options: [] }),
                ]),
            ],
            { passage: `The **old** ferry sank.${filler}` },
        ),
    ],
});
const evidence = [{ start: 0, end: 19 }];
const highlight = (start: number, end: number, note = '') => ({
    start,
    end,
    color: 'YELLOW' as const,
    note,
});
const marks = (changes: Partial<MarkContent>) =>
    vi.mocked(api.getMarks).mockResolvedValue([
        {
            ...noMarks,
            ...changes,
            sectionId: test.sections[0].id,
            revision: 2,
        },
    ]);
const outcome = result(
    {},
    {
        'q-1': { ...wrong, evidence },
        'q-2': { ...wrong, evidence },
        'q-3': { evidence },
        'q-4': {
            ...wrong,
            choices: [],
            text: 'swam',
            answers: ['sank', 'sunk'],
            evidence,
        },
    },
    test,
);
const at = (id: string) => document.querySelector<HTMLElement>(`#q-${id}`)!;
const open = () => screen.render(<AttemptReview id="a-1" />);

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.mocked(api.getWords).mockResolvedValue(attemptWords());
    // jsdom draws nothing, so it has no places either.
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    vi.mocked(api.getResult).mockResolvedValue(outcome);
    vi.mocked(api.getPaper).mockResolvedValue(test);
    vi.mocked(api.getAttempt).mockResolvedValue(attempt({ status: 'GRADED' }));
    marks({});
});

it('says that the right sentence was found, about wrong answers only', async () => {
    marks({ highlights: [highlight(8, 13)] });
    await open();
    expect(at('q-1').textContent).toContain(t.finding.found);
    expect(at('q-3').textContent).not.toContain(t.finding.found);
    expect(at('q-3').textContent).toContain(t.look);
});

it('shows where the answer is when it was not found', async () => {
    marks({ highlights: [highlight(30, 40)] });
    await open();
    expect(at('q-1').textContent).toContain(t.finding.missed);
});

it('leads to the sentence, with highlights and without', async () => {
    await open();
    expect(at('q-1').textContent).not.toContain(t.finding.missed);
    expect(document.querySelector('mark')).toBeNull();
    const look = [...at('q-1').querySelectorAll('button')].find(
        (one) => one.textContent === t.look,
    )!;
    await click(look);
    const shown = [...document.querySelectorAll<HTMLElement>('mark')];
    expect(shown.map((one) => one.textContent).join('')).toBe(
        'The old ferry sank.',
    );
    expect(document.activeElement).toBe(shown[0]);
});

it('shows notes and the scratch pad, and changes nothing', async () => {
    marks({
        highlights: [highlight(8, 13, 'chiếc phà'), highlight(30, 40)],
        scratch: 'A = 1912',
    });
    await open();
    const [noted, plain] = document.querySelectorAll<HTMLElement>('mark');
    expect([noted.tabIndex, plain.tabIndex]).toEqual([0, -1]);
    await click(noted);
    expect(text()).toContain('chiếc phà');
    expect(button(reader.color.PINK)).toBeUndefined();
    await click(reader.scratch);
    const pad = document.querySelector<HTMLTextAreaElement>('textarea')!;
    expect([pad.value, pad.readOnly]).toEqual(['A = 1912', true]);
    expect(api.saveMarks).not.toHaveBeenCalled();
});

it('tells when the right answer was ruled out', async () => {
    marks({ struck: { 'q-1': ['A', 'C'], 'q-3': ['B'] } });
    await open();
    expect(at('q-1').textContent).toContain(t.struckRight);
    expect(at('q-1').querySelectorAll('.line-through')).toHaveLength(2);
    expect(at('q-3').textContent).not.toContain(t.struckRight);
});

it('shows both answers in the blank of the sentence', async () => {
    await open();
    const title = document.querySelector('#title-q-4')!;
    expect(title.textContent).toBe(
        `4.The ferry ${t.chosenWrong}: swam${t.answer}: sank / sunk.`,
    );
    expect(at('q-4').textContent!.split('sank / sunk')).toHaveLength(2);
    expect(at('q-4').textContent).toContain(t.look);
});

/** Which words the passage lets the learner open. */
const dotted = () =>
    [...document.querySelectorAll<HTMLElement>('mark[role=button]')].map(
        (mark) => mark.textContent,
    );
const words = (list: ReturnType<typeof deckWord>[]) =>
    vi
        .mocked(api.getWords)
        .mockResolvedValue(
            attemptWords({ decks: [partDeck({ words: list })] }),
        );
/** What a mark of the passage opened. */
const box = () => document.querySelector('[role=group].grid.gap-2');
const press = (element: HTMLElement, key: string) =>
    act(async () => {
        element.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true }),
        );
    });

it('shows at most three words of the sentence under a wrong answer, those not known first', async () => {
    words([
        deckWord('The', 0, { known: true }),
        deckWord('old', 4),
        deckWord('ferry', 8),
        deckWord('sank', 14),
        deckWord('Rain', 20),
    ]);
    await open();
    const shown = [...at('q-1').querySelectorAll('li [lang=en]:first-child')];
    expect(shown.map((one) => one.textContent)).toEqual([
        'old',
        'ferry',
        'sank',
    ]);
    // Right answers need none.
    expect(at('q-3').textContent).not.toContain(wordText.ofAnswer);
});

it('keeps a word from under an answer, and leaves the focus there', async () => {
    words([deckWord('ferry', 8)]);
    const after = attemptWords({
        decks: [partDeck({ words: [deckWord('ferry', 8, { saved: true })] })],
    });
    vi.mocked(api.addWords).mockImplementation(async () => {
        vi.mocked(api.getWords).mockResolvedValue(after);
        return after;
    });
    await open();
    const keep = at('q-1').querySelector<HTMLElement>(
        'button[aria-label="Lưu ferry"]',
    )!;
    keep.focus();
    await click(keep);
    expect(api.addWords).toHaveBeenCalledWith('a-1', 'k-ferry');
    expect(keep.getAttribute('aria-label')).toBe('Đã lưu ferry');
    expect(document.activeElement).toBe(keep);
    await click(keep);
    expect(api.addWords).toHaveBeenCalledOnce();
});

it('opens a word of the passage with a click and with Enter', async () => {
    words([deckWord('ferry', 8), deckWord('absent', null)]);
    await open();
    expect(dotted()).toEqual(['ferry']);
    const mark = document.querySelector<HTMLElement>('mark[role=button]')!;
    await click(mark);
    expect(box()?.textContent).toContain('/ferry/ · noun');
    expect(box()?.textContent).toContain('nghĩa ferry');
    await press(document.body, 'Escape');
    expect(box()).toBeNull();
    mark.focus();
    await press(mark, 'Enter');
    // Where a screen reader goes on, and back again.
    expect(box()?.contains(document.activeElement)).toBe(true);
    await press(document.activeElement as HTMLElement, 'Escape');
    expect(box()).toBeNull();
    expect(document.activeElement).toBe(mark);
});

it('hides the words of the passage, and remembers that', async () => {
    words([deckWord('ferry', 8)]);
    await open();
    await click(reader.vocabulary);
    expect(dotted()).toEqual([]);
    expect(localStorage.getItem('bandup.vocabulary')).toBe('off');
    expect(at('q-1').textContent).toContain(wordText.ofAnswer);
    await screen.render(<AttemptReview key="2" id="a-1" />);
    expect(dotted()).toEqual([]);
    expect(button(reader.vocabulary)!.getAttribute('aria-pressed')).toBe(
        'false',
    );
});

it('shows a highlight, its note and a word that share letters', async () => {
    words([deckWord('ferry', 8)]);
    marks({ highlights: [highlight(4, 13, 'chiếc phà')] });
    await open();
    const [old, , ferry] = document.querySelectorAll<HTMLElement>('mark');
    expect([old.textContent, ferry.textContent]).toEqual(['old', 'ferry']);
    expect(ferry.className).toContain('bg-mark-yellow');
    await click(ferry);
    expect(box()?.textContent).toContain('/ferry/');
    expect(box()?.textContent).toContain('chiếc phà');
    await click(old);
    expect(box()?.textContent).not.toContain('/ferry/');
    expect(box()?.textContent).toContain('chiếc phà');
});

it('lists the saved words of the part under the passage', async () => {
    vi.mocked(api.getWords).mockResolvedValue(
        attemptWords({
            saved: [
                savedWord('ferry'),
                savedWord('museum', { partCode: 'READING_PASSAGE_2' }),
            ],
        }),
    );
    await open();
    expect(text()).toContain('nghĩa ferry');
    expect(text()).not.toContain('nghĩa museum');
});

it('still shows the review when the marks cannot be read', async () => {
    vi.mocked(api.getMarks).mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await open();
    expect(at('q-1').textContent).toContain(t.chosenWrong);
});

it.each([
    [[highlight(8, 13)], '/decks?goal=BOOKS&group=PARAPHRASE'],
    [[highlight(30, 40)], '/practice?skill=READING'],
    [[], undefined],
])('hints at what to practise next: %j', async (highlights, href) => {
    marks({ highlights });
    await screen.render(<ReadingHint result={outcome} paper={test} />);
    expect(document.querySelector('a')?.getAttribute('href')).toBe(href);
});

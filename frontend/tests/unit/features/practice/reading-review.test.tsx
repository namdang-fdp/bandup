// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { AttemptReview } from '@/features/practice/components/attempt-review';
import { ReadingHint } from '@/features/practice/components/reading-hint';
import { noMarks, type MarkContent } from '@/features/practice/utils/reader';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text, write } from '../../render';
import {
    attempt,
    group,
    paper,
    question,
    result,
    section,
    wrong,
} from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice.review;
const reader = messages.practice.reader;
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

it('offers saved words with a meaning to a deck', async () => {
    marks({ words: [{ text: 'ferry', sentence: 'It sank.', start: 8 }] });
    await open();
    expect(button('vào bộ thẻ')).toBeUndefined();
    await write(
        document.querySelector<HTMLInputElement>(
            'input[aria-label="Nghĩa của ferry"]',
        )!,
        'phà',
    );
    expect(button('Thêm 1 từ vào bộ thẻ')).toBeDefined();
});

it('still shows the review when the marks cannot be read', async () => {
    vi.mocked(api.getMarks).mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await open();
    expect(at('q-1').textContent).toContain(t.chosenWrong);
});

it.each([
    [[highlight(8, 13)], '/decks/shared?title=Paraphrase'],
    [[highlight(30, 40)], '/practice?skill=READING'],
    [[], undefined],
])('hints at what to practise next: %j', async (highlights, href) => {
    marks({ highlights });
    await screen.render(<ReadingHint result={outcome} paper={test} />);
    expect(document.querySelector('a')?.getAttribute('href')).toBe(href);
});

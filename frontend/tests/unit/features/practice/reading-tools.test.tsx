// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { Attempt } from '@/features/practice/components/attempt';
import type { MarkContent } from '@/features/practice/utils/reader';
import { noMarks } from '@/features/practice/utils/reader';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, write } from '../../render';
import { attempt, group, paper, question, result, section } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
const { toast } = vi.hoisted(() => ({
    toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.practice.reader;
const labels = messages.practice.attempt;
const screen = setup();
const save = vi.mocked(api.saveMarks);
const passage = 'The **old** ferry sank.\n\nNobody saw it that night.';
const test = paper({
    sections: [
        section(
            'READING_PASSAGE_1',
            [
                group('MCQ_SINGLE', [question(1)]),
                group('COMPLETION', [
                    question(2, { text: 'The ____ sank.', options: [] }),
                    question(3, { text: 'From ____ to ____.', options: [] }),
                    question(4, { text: 'What sank?', options: [] }),
                ]),
            ],
            { passage },
        ),
        section('LISTENING_PART_1', [group('MCQ_SINGLE', [question(5)])]),
    ],
});
const place = test.sections[0].id;
let stored: MarkContent;

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = (address = '/attempts/a-1') => {
    history.replaceState(null, '', address);
    return screen.render(<Attempt id="a-1" />, { id: 'u-1' });
};
/** Selects letters of the passage, as a mouse or Shift and the arrows would. */
async function select(from: string, to = from) {
    const letters = (part: string) => {
        const piece = [...document.querySelectorAll('[data-at]')].find((one) =>
            one.textContent!.includes(part),
        )!;
        const at = piece.textContent!.indexOf(part);
        return [piece.firstChild!, at, at + part.length] as const;
    };
    const [first, start] = letters(from);
    const [last, , end] = letters(to);
    await act(async () => {
        document.getSelection()!.setBaseAndExtent(first, start, last, end);
        document.dispatchEvent(new Event('selectionchange'));
    });
    await wait(200);
}
const press = (key: string, more: KeyboardEventInit = {}) =>
    act(async () => {
        const event = new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
            ...more,
        });
        (document.activeElement ?? document.body).dispatchEvent(event);
        blocked = event.defaultPrevented;
    });
let blocked = false;
const marks = () =>
    [...document.querySelectorAll<HTMLElement>('mark')].map(
        ({ textContent }) => textContent,
    );
const toolbar = () => document.querySelector('[role=toolbar]');

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.resetAllMocks();
    // jsdom draws nothing, so it has no places either.
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    localStorage.clear();
    sessionStorage.clear();
    stored = noMarks;
    router.replace.mockImplementation(() => {});
    vi.mocked(api.serverNow).mockImplementation(() => Date.now());
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({
            sections: test.sections.map(({ id, partCode, skill }) => ({
                sectionId: id,
                partCode,
                skill,
                answers: [],
            })),
        }),
    );
    vi.mocked(api.getPaper).mockResolvedValue(test);
    vi.mocked(api.getMarks).mockResolvedValue([]);
    vi.mocked(api.saveAnswers).mockResolvedValue(attempt());
    vi.mocked(api.submitAttempt).mockResolvedValue(result({}, {}, test));
    save.mockImplementation(async (_, sectionId, { revision, ...body }) => {
        stored = { ...noMarks, ...(body as object) };
        return { ...stored, sectionId, revision: revision + 1 };
    });
});
afterEach(() => {
    document.getSelection()?.removeAllRanges();
    vi.useRealTimers();
});

it('highlights what is selected, across bold letters and paragraphs', async () => {
    await open();
    expect(toolbar()).toBeNull();
    await select('old', 'Nobody');
    await click(t.color.GREEN);
    expect(marks()).toEqual(['old', ' ferry sank.', 'Nobody']);
    expect(toolbar()).toBeNull();
    await wait(1000);
    expect(stored.highlights).toEqual([
        { start: 4, end: 26, color: 'GREEN', note: '' },
    ]);
    expect(save.mock.calls[0].slice(0, 2)).toEqual(['a-1', place]);
});

it('opens a highlight to add a note, change its colour and delete it', async () => {
    await open();
    await select('ferry');
    await click(t.note);
    const note = document.querySelector<HTMLTextAreaElement>(
        `textarea[aria-label="${t.note}"]`,
    )!;
    await write(note, 'phà');
    await wait(1000);
    expect(stored.highlights).toEqual([
        { start: 8, end: 13, color: 'YELLOW', note: 'phà' },
    ]);
    await click(document.querySelector('mark')!);
    await click(t.color.PINK);
    await wait(1000);
    expect(stored.highlights).toEqual([
        { start: 8, end: 13, color: 'PINK', note: 'phà' },
    ]);
    expect(document.querySelector('mark')!.className).toContain('wavy');
    await click(document.querySelector('mark')!);
    await click(t.remove);
    expect(marks()).toEqual([]);
});

it('works with the keyboard alone', async () => {
    await open();
    // Without a selection these are letters like any other.
    await press('1');
    expect([blocked, marks()]).toEqual([false, []]);
    await select('ferry');
    await press('3');
    expect(marks()).toEqual(['ferry']);
    const mark = document.querySelector<HTMLElement>('mark')!;
    expect([mark.tabIndex, mark.getAttribute('role')]).toEqual([0, 'button']);
    await act(async () => mark.focus());
    await press('n');
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
    await press('2');
    expect(blocked).toBe(false);
    await act(async () => document.querySelector<HTMLElement>('mark')!.focus());
    await press('Delete');
    expect(marks()).toEqual([]);
});

it('leads from the selection to the toolbar with Tab', async () => {
    await open();
    await select('ferry');
    await press('Tab');
    expect(document.activeElement).toBe(button(t.color.YELLOW));
});

it('keeps words with their sentence', async () => {
    await open();
    await select('ferry');
    await click(t.keepWord);
    await wait(1000);
    expect(stored.words).toEqual([
        { text: 'ferry', sentence: 'The old ferry sank.', start: 8 },
    ]);
    await click(document.querySelector('mark')!);
    await click(t.forgetWord);
    await wait(1000);
    expect(stored.words).toEqual([]);
});

it('has a scratch pad that stays open beside the test', async () => {
    await open();
    await click(t.scratch);
    await write(
        document.querySelector<HTMLTextAreaElement>(
            `textarea[aria-label="${t.scratch}"]`,
        )!,
        'A = 1912',
    );
    await click(document.querySelector<HTMLElement>('[role=radio]')!);
    expect(document.querySelector('[role=dialog]')).not.toBeNull();
    await wait(1000);
    expect(stored.scratch).toBe('A = 1912');
});

it('rules options out without answering, until one is chosen', async () => {
    await open();
    await click('Gạch phương án B');
    await click('Gạch phương án C');
    expect(button('Gạch phương án B')!.ariaPressed).toBe('true');
    await wait(1000);
    expect(stored.struck).toEqual({ 'q-1': ['B', 'C'] });
    expect(api.saveAnswers).not.toHaveBeenCalled();
    await click(document.querySelectorAll<HTMLElement>('[role=radio]')[1]);
    expect(button('Gạch phương án B')).toBeUndefined();
    await wait(1000);
    expect(stored.struck).toEqual({ 'q-1': ['C'] });
});

it('has no tools for listening', async () => {
    await open('/attempts/a-1?part=LISTENING_PART_1');
    expect(document.querySelector('#q-q-5')).not.toBeNull();
    expect(button('Gạch phương án A')).toBeUndefined();
    expect(button(t.scratch)).toBeUndefined();
});

it('puts the field into the one blank of a sentence', async () => {
    await open();
    const field = (id: string) =>
        document.querySelector<HTMLInputElement>(`#q-${id} input[type=text]`)!;
    const title = document.querySelector('#title-q-2')!;
    expect(title.contains(field('q-2'))).toBe(true);
    expect(title.textContent).not.toContain('_');
    for (const id of ['q-3', 'q-4'])
        expect(field(id).closest(`#title-${id}`)).toBeNull();
    const before = field('q-2');
    await act(async () => before.focus());
    await write(before, 'ferry');
    // The same field, or typing would stop after every letter.
    expect(field('q-2')).toBe(before);
    expect(document.activeElement).toBe(before);
    expect(before.value).toBe('ferry');
});

it('hands in whatever happens to the marks', async () => {
    save.mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await open();
    await click('Gạch phương án B');
    await click(labels.submit);
    await click(
        [
            ...document.querySelectorAll<HTMLElement>(
                '[role=alertdialog] button',
            ),
        ].find((one) => one.textContent === labels.submit)!,
    );
    expect(save).toHaveBeenCalled();
    expect(api.submitAttempt).toHaveBeenCalledTimes(1);
});

it('hands in after two seconds when the marks do not arrive', async () => {
    save.mockReturnValue(new Promise(() => {}));
    await open();
    await click('Gạch phương án B');
    await click(labels.submit);
    await click(
        [
            ...document.querySelectorAll<HTMLElement>(
                '[role=alertdialog] button',
            ),
        ].find((one) => one.textContent === labels.submit)!,
    );
    expect(api.submitAttempt).not.toHaveBeenCalled();
    await wait(2000);
    expect(api.submitAttempt).toHaveBeenCalledTimes(1);
});

it('stops the first search of an attempt', async () => {
    await open();
    await press('f', { ctrlKey: true });
    expect(blocked).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(
        'Phòng thi không có tìm kiếm',
        'Bấm lần nữa để mở.',
    );
    for (const [key, more] of [
        ['f', { metaKey: true }],
        ['F3', {}],
        ['g', { ctrlKey: true }],
    ] as const) {
        await press(key, more);
        expect(blocked).toBe(false);
    }
    expect(toast.error).toHaveBeenCalledTimes(1);
});

// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import * as exams from '@/features/practice/api/mock-exams';
import { Attempt } from '@/features/practice/components/attempt';
import { AttemptReview } from '@/features/practice/components/attempt-review';
import { MockExam } from '@/features/practice/components/mock-exam/exam';
import { noMarks, type MarkContent } from '@/features/practice/utils/reader';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';
import { exam } from './exam-fixtures';
import {
    attempt,
    group,
    paper,
    question,
    result,
    section,
    succeeded,
    ungraded,
} from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/practice/api/mock-exams');

const t = messages.practice.attempt;
const reader = messages.practice.reader;
const media = messages.content.media;
const screen = setup();
const save = vi.mocked(api.saveMarks);

const picture = (id: string) => ({
    id,
    kind: 'IMAGE' as const,
    mimeType: 'image/png',
    url: `https://files.test/${id}.png`,
});
const prompt = 'The chart shows **ferry** tickets sold in one town.';
const task = (
    number: number,
    type: 'WRITING_TASK1_ACADEMIC' | 'WRITING_TASK2',
) =>
    section(
        `WRITING_TASK_${number}`,
        [
            group(
                type,
                [
                    question(1, {
                        id: `w-${number}`,
                        text: prompt,
                        options: [],
                        media: number === 1 ? [picture('own')] : [],
                    }),
                ],
                {
                    id: `g-w-${number}`,
                    instructions: 'Write about the chart.',
                    media: number === 1 ? [picture('shared')] : [],
                },
            ),
        ],
        { media: number === 1 ? [picture('part')] : [] },
    );
const both = paper({
    examCode: 'IELTS',
    sections: [task(1, 'WRITING_TASK1_ACADEMIC'), task(2, 'WRITING_TASK2')],
});
const others = paper({
    sections: [
        section(
            'READING_PASSAGE_1',
            [group('MCQ_SINGLE', [question(1)], { media: [picture('map')] })],
            { passage: 'The ferry sank.', media: [picture('plan')] },
        ),
        section(
            'LISTENING_PART_1',
            [
                group('MCQ_SINGLE', [question(2)], {
                    media: [picture('street')],
                    text: 'Look at the street.',
                }),
            ],
            { media: [picture('town')] },
        ),
    ],
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = async (address = '/attempts/a-1') => {
    history.replaceState(null, '', address);
    return screen.render(<Attempt key={address} id="a-1" />, { id: 'u-1' });
};
const take = (test: api.Paper, changes: Partial<api.Attempt> = {}) => {
    vi.mocked(api.getPaper).mockResolvedValue(test);
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({
            sections: test.sections.map(({ id, partCode, skill }) => ({
                sectionId: id,
                partCode,
                skill,
                answers: [],
            })),
            ...changes,
        }),
    );
};
const essay = () =>
    document.querySelector<HTMLTextAreaElement>('[id^=q-] textarea')!;
const outline = () =>
    document.querySelector<HTMLTextAreaElement>(
        `textarea[aria-label="${reader.outline}"]`,
    );
const dialog = () => document.querySelector<HTMLElement>('[role=alertdialog]');
const words = (count: number) => 'word '.repeat(count);
/** Whether one stands before the other on the page. */
const before = (one: Node, other: Node) =>
    !!(one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
const image = (id: string) =>
    document.querySelector<HTMLElement>(`img[src$="${id}.png"]`)!;
/** The deepest element that holds these words. */
const holding = (words: string) =>
    [...document.querySelectorAll('main *')].findLast((one) =>
        one.textContent!.includes(words),
    )!;
const press = async (key: string) => {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
    });
    await act(async () => {
        (document.activeElement ?? document.body).dispatchEvent(event);
    });
    return event.defaultPrevented;
};
async function select(part: string) {
    const piece = [...document.querySelectorAll('[data-at]')].find((one) =>
        one.textContent!.includes(part),
    )!;
    const at = piece.textContent!.indexOf(part);
    await act(async () => {
        document
            .getSelection()!
            .setBaseAndExtent(
                piece.firstChild!,
                at,
                piece.firstChild!,
                at + part.length,
            );
        document.dispatchEvent(new Event('selectionchange'));
    });
    await wait(200);
}
const submit = async () => {
    await click(t.submit);
    await click([...dialog()!.querySelectorAll('button')].at(-1)!);
};
let visibility = 'visible';
const see = (state: 'visible' | 'hidden') =>
    act(async () => {
        visibility = state;
        document.dispatchEvent(new Event('visibilitychange'));
    });

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.resetAllMocks();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
        () => visibility as DocumentVisibilityState,
    );
    // jsdom draws nothing, so it has no places either.
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Element.prototype.scrollBy = () => {};
    localStorage.clear();
    sessionStorage.clear();
    router.replace.mockImplementation(() => {});
    vi.mocked(api.serverNow).mockImplementation(() => Date.now());
    vi.mocked(api.getMarks).mockResolvedValue([]);
    vi.mocked(api.saveAnswers).mockResolvedValue(attempt());
    vi.mocked(api.submitAttempt).mockResolvedValue(result({}, {}, both));
    save.mockImplementation(async (_, sectionId, { revision, ...body }) => ({
        ...noMarks,
        ...(body as object),
        sectionId,
        revision: revision + 1,
    }));
    take(both);
});
afterEach(() => {
    document.getSelection()?.removeAllRanges();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const isBelow = () => {
    const words = holding('tickets sold');
    expect(before(holding('Write about the chart.'), words)).toBe(true);
    for (const id of ['own', 'shared', 'part'])
        expect(before(words, image(id)), id).toBe(true);
};

it('puts the pictures below the task while it is taken', async () => {
    await open();
    isBelow();
    // As large as the column, where others are kept low.
    expect(image('own').className).not.toContain('max-h-96');
});

it('does so in a mock exam, with the same tools and no second clock', async () => {
    vi.mocked(exams.getExam).mockResolvedValue(exam({ skill: 'WRITING' }));
    vi.mocked(exams.getExamPaper).mockResolvedValue({
        examId: 'e-1',
        paper: both,
        recordings: [],
    });
    await screen.render(
        <MockExam
            id="e-1"
            speaking={{
                choices: { examinerId: 'x-1', voice: null, room: 'EXAM' },
                check: null,
            }}
        />,
        { id: 'u-1' },
    );
    // The paper is asked for once the exam is there.
    await wait(20);
    isBelow();
    expect(document.querySelectorAll('[role=timer]')).toHaveLength(1);
    expect(button('Đã viết 0 phút')).toBeUndefined();
    await write(outline()!, 'plan');
    await wait(1000);
    expect(save).toHaveBeenCalledWith(
        'e-1',
        both.sections[0].id,
        expect.objectContaining({ scratch: 'plan', words: [], struck: {} }),
    );
    await write(essay(), words(12));
    await click('Nộp phần Viết');
    expect(dialog()!.textContent).toContain(
        'Bài 1 mới có 12 từ, đề yêu cầu 150',
    );
});

it('does so in the review, with what was marked and planned', async () => {
    const marked: MarkContent = {
        ...noMarks,
        scratch: 'First the rise,\nthen the fall',
        highlights: [{ start: 16, end: 21, color: 'GREEN', note: 'phà' }],
    };
    vi.mocked(api.getMarks).mockResolvedValue([
        { ...marked, sectionId: both.sections[0].id, revision: 1 },
    ]);
    vi.mocked(api.getResult).mockResolvedValue(
        result({}, { 'w-1': ungraded, 'w-2': ungraded }, both),
    );
    await screen.render(<AttemptReview id="a-1" />);
    isBelow();
    expect(document.querySelector('mark')!.textContent).toBe('ferry');
    expect(before(image('part'), holding('then the fall'))).toBe(true);
    expect(outline()).toBeNull();
    await click(document.querySelector('mark')!);
    expect(text()).toContain('phà');
    await click('Bài 2');
    expect(text()).not.toContain(reader.outline);

    // Beside the feedback the task is folded away.
    vi.mocked(api.getResult).mockResolvedValue(
        result(
            {},
            { 'w-1': { ...ungraded, grading: succeeded() }, 'w-2': ungraded },
            both,
        ),
    );
    history.replaceState(null, '', '/');
    await screen.render(<AttemptReview key="graded" id="a-1" />);
    expect(document.querySelector('mark')).toBeNull();
    await click(t.task);
    isBelow();
    expect(document.querySelector('mark')!.textContent).toBe('ferry');
    expect(text()).toContain('then the fall');
});

it('leaves the pictures of reading and listening where they were', async () => {
    take(others);
    await open();
    expect(before(image('plan'), holding('The ferry sank.'))).toBe(true);
    expect(before(image('map'), holding('Câu hỏi số 1?'))).toBe(true);
    expect(image('plan').className).toContain('max-h-96');
    expect(button(reader.outline)).toBeUndefined();
    await click('Nghe · Phần 1');
    expect(before(image('town'), holding('Look at the street.'))).toBe(true);
    expect(before(image('street'), holding('Look at the street.'))).toBe(true);
    // They open all the same.
    await click(image('street').closest('button')!);
    expect(document.querySelector('[role=dialog]')).not.toBeNull();
});

it('opens a picture, shows its real size and gives the focus back', async () => {
    const size = (name: string, value: number) =>
        vi
            .spyOn(HTMLElement.prototype, name as 'offsetWidth', 'get')
            .mockReturnValue(value);
    size('offsetWidth', 800);
    size('offsetHeight', 600);
    await open();
    const opener = image('own').closest('button')!;
    expect(opener.getAttribute('aria-label')).toBe(media.zoom);
    opener.focus();
    await click(opener);
    const shown = () =>
        document.querySelector<HTMLImageElement>('[role=dialog] img')!;
    const load = async (width: number) => {
        Object.defineProperties(shown(), {
            naturalWidth: { configurable: true, value: width },
            naturalHeight: { configurable: true, value: 500 },
        });
        await act(async () => shown().dispatchEvent(new Event('load')));
        await settle();
    };
    // One that fits has no other size to show.
    await load(700);
    expect(button(media.realSize)).toBeUndefined();
    await press('Escape');
    await settle();
    await click(opener);
    await load(1600);
    expect(shown().className).toContain('object-contain');
    await click(media.realSize);
    expect(button(media.realSize)!.ariaPressed).toBe('true');
    expect(shown().className).toContain('max-w-none');
    await press('Escape');
    await settle();
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(document.activeElement).toBe(opener);
});

it('asks for another link when the one of a picture has expired', async () => {
    await open();
    expect(api.getPaper).toHaveBeenCalledTimes(1);
    await act(async () => image('own').dispatchEvent(new Event('error')));
    await settle();
    expect(api.getPaper).toHaveBeenCalledTimes(2);
});

it('keeps an outline that is no part of the essay', async () => {
    await open();
    await write(outline()!, 'one two three');
    expect(outline()!.maxLength).toBe(5000);
    expect(text()).toContain('0 / 150 từ');
    await wait(1000);
    expect(save.mock.calls[0]).toEqual([
        'a-1',
        both.sections[0].id,
        { ...noMarks, scratch: 'one two three', revision: 0 },
    ]);
    expect(api.saveAnswers).not.toHaveBeenCalled();
    // The other task has its own.
    await click('Bài 2');
    expect(outline()!.value).toBe('');

    vi.mocked(api.getMarks).mockResolvedValue([
        {
            ...noMarks,
            scratch: 'one two three',
            sectionId: both.sections[0].id,
            revision: 1,
        },
    ]);
    await screen.render(null);
    await open();
    expect(outline()!.value).toBe('one two three');
});

it('remembers that the outline was closed', async () => {
    await open();
    const fold = () =>
        document.querySelector<HTMLElement>(
            '[data-slot=collapsible-trigger][aria-expanded]',
        )!;
    await click(fold());
    expect(outline()).toBeNull();
    await screen.render(null);
    await open();
    expect(fold().ariaExpanded).toBe('false');
    await click(fold());
    expect(outline()).not.toBeNull();
});

it('opens the outline from below on a phone, beside the essay', async () => {
    await open();
    await click(
        document.querySelector<HTMLElement>('[data-slot=sheet-trigger]')!,
    );
    const sheet = document.querySelector('[data-slot=sheet-content]')!;
    await write(sheet.querySelector('textarea')!, 'plan');
    await click(essay());
    expect(document.querySelector('[data-slot=sheet-content]')).not.toBeNull();
    await wait(1000);
    expect(save.mock.calls[0][2].scratch).toBe('plan');
});

it('highlights the task with the mouse and the keys, and keeps no words', async () => {
    await open();
    await select('ferry');
    expect(button(reader.color.PINK)).toBeDefined();
    expect(button(reader.keepWord)).toBeUndefined();
    expect(await press('2')).toBe(true);
    expect(document.querySelector('mark')!.textContent).toBe('ferry');
    await wait(1000);
    expect(save.mock.calls[0][2].highlights).toEqual([
        { start: 16, end: 21, color: 'GREEN', note: '' },
    ]);
});

it('leaves the keys to whoever is typing', async () => {
    await open();
    await click(reader.caret);
    await select('ferry');
    for (const field of [essay(), outline()!]) {
        await act(async () => field.focus());
        for (const key of ['1', '2', '3', 'n', 'Delete', 'ArrowLeft'])
            expect(await press(key), key).toBe(false);
    }
    expect(document.querySelector('mark')).toBeNull();
});

it('has nothing to highlight when a part has two questions', async () => {
    const part = task(1, 'WRITING_TASK1_ACADEMIC');
    part.groups[0].questions.push(question(2, { id: 'w-9', options: [] }));
    take(paper({ sections: [part] }));
    await open();
    expect(document.querySelector('[data-at]')).toBeNull();
    expect(button(reader.caret)).toBeUndefined();
    expect(outline()).not.toBeNull();
});

const clock = () =>
    [...document.querySelectorAll<HTMLElement>('header button')].find((one) =>
        one.ariaLabel?.startsWith('Đã viết'),
    );
const seconds = () => {
    const [minutes, rest] = clock()!.textContent!.split(':').map(Number);
    return minutes * 60 + rest;
};

it('counts the time on a part, but not while the page is hidden', async () => {
    await open();
    await wait(10_000);
    expect(seconds()).toBeGreaterThanOrEqual(9);
    await see('hidden');
    const then = seconds();
    await wait(60_000);
    await see('visible');
    expect(seconds()).toBe(then);
    await wait(5_000);
    expect(seconds()).toBeGreaterThanOrEqual(then + 4);
    expect(seconds()).toBeLessThanOrEqual(then + 7);

    const last = seconds();
    await screen.render(null);
    await wait(30_000);
    await open();
    expect(seconds()).toBeGreaterThanOrEqual(last);
    expect(seconds()).toBeLessThanOrEqual(last + 2);
    // The other task starts at nothing.
    await click('Bài 2');
    expect(seconds()).toBeLessThan(3);
});

it('hides the time when asked, and warns once it is over', async () => {
    localStorage.setItem(
        'bandup.time.u-1.a-1',
        JSON.stringify({ [both.sections[0].id]: 1195 }),
    );
    await open();
    expect(clock()!.className).not.toContain('bg-warning-soft');
    await wait(7000);
    expect(clock()!.className).toContain('bg-warning-soft');
    expect(clock()!.ariaLabel).toBe('Đã viết 20 phút');
    await click(clock()!);
    expect([clock()!.textContent, clock()!.ariaPressed]).toEqual(['', 'false']);
    await screen.render(null);
    await open();
    expect(clock()!.textContent).toBe('');
});

it('shows no such time beside a deadline, or outside of writing', async () => {
    take(both, { deadlineAt: new Date(Date.now() + 600_000).toISOString() });
    await open();
    expect(document.querySelector('[role=timer]')).not.toBeNull();
    expect(clock()).toBeUndefined();
    take(others);
    await screen.render(null);
    await open();
    expect(clock()).toBeUndefined();
});

it('names every task that is too short, and hands in all the same', async () => {
    await open();
    await write(essay(), words(12));
    await click('Bài 2');
    await write(essay(), words(249));
    await click(t.submit);
    expect(dialog()!.textContent).toContain(
        'Bài 1 mới có 12 từ, đề yêu cầu 150',
    );
    expect(dialog()!.textContent).toContain(
        'Bài 2 mới có 249 từ, đề yêu cầu 250',
    );
    await click([...dialog()!.querySelectorAll('button')].at(-1)!);
    expect(api.submitAttempt).toHaveBeenCalledTimes(1);
    // Neither the time nor a draft stays behind.
    expect(localStorage).toHaveLength(0);
});

it('says nothing about a task that is long enough or empty', async () => {
    await open();
    await write(essay(), words(150));
    await click(t.submit);
    expect(dialog()!.textContent).not.toContain('đề yêu cầu');
    expect(dialog()!.textContent).toContain('Còn 1 câu chưa trả lời');
});

it('hands in when the outline cannot be saved', async () => {
    save.mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await open();
    await write(outline()!, 'plan');
    await submit();
    expect(save).toHaveBeenCalled();
    expect(api.submitAttempt).toHaveBeenCalledTimes(1);
});

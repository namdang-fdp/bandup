// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { TestEditor } from '@/features/content/components/test-editor';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { draft, media } from './fixtures';
import { button, click, settle, setup, text, write } from '../../render';

const router = vi.hoisted(() => ({ push: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');

type Section = api.TestDraft['sections'][number];
type Group = Section['groups'][number];
type Question = Group['questions'][number];
const question = (number: number, changes: Partial<Question> = {}) => ({
    id: `q-${number}`,
    number,
    points: 1,
    prompt: {
        text: `Prompt ${number}`,
        options: ['A', 'B', 'C', 'D'].map((key) => ({
            key,
            text: `${key}${number}`,
        })),
    },
    answers: ['A'],
    explanation: { vi: null, en: null },
    media: [],
    ...changes,
});
const group = (
    questionType: Group['questionType'],
    questions: Question[],
    options: { key: string; text: string | null }[] = [],
): Group => ({
    id: `g-${questionType}`,
    questionType,
    instructions: null,
    content: { text: null, options, transcript: null },
    media: [],
    questions,
});
const section = (partCode: string, groups: Group[]): Section => ({
    id: partCode,
    skill: partCode.split('_')[0] as Section['skill'],
    partCode,
    title: null,
    instructions: null,
    durationSeconds: null,
    content: { passage: null, transcript: null },
    media: [],
    groups,
});
const test = (
    sections: Section[],
    changes: Partial<api.TestDraft> = {},
): api.TestDraft => ({ ...draft(), sections, ...changes });
const own = { prompt: { text: 'Prompt', options: [] }, answers: [] };

const c = messages.content;
const screen = setup();
const save = vi.mocked(api.saveTest);
/** The body of the last save, 2 seconds after the last change. */
async function saved() {
    await act(() => vi.advanceTimersByTimeAsync(2000));
    return save.mock.lastCall![2];
}
const questions = (body: api.SaveTest) =>
    body.sections!.flatMap((s) => s.groups!.flatMap((g) => g.questions!));
const field = (label: string, at = 0) =>
    [
        ...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            'input, textarea',
        ),
    ].filter(
        (input) =>
            input.getAttribute('aria-label') === label ||
            [...(input.labels ?? [])].some((l) => l.textContent === label),
    )[at];
const within = (path: string, label: string) =>
    [
        ...document
            .getElementById(path)!
            .querySelectorAll<HTMLElement>('button'),
    ].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === label)!;
let problems: api.Problem[];

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    problems = [];
    vi.mocked(api.getReviews).mockResolvedValue([]);
    vi.mocked(api.submitTest).mockResolvedValue({} as never);
    save.mockImplementation(async (_id, version) => ({
        ...draft(),
        editVersion: version + 1,
        problems,
    }));
});
afterEach(() => vi.useRealTimers());

const two = () =>
    test(
        [
            section('READING_PASSAGE_1', [
                group('MCQ_SINGLE', [question(1), question(2), question(3)]),
            ]),
            section('READING_PASSAGE_2', [group('MCQ_SINGLE', [question(4)])]),
        ],
        { kind: 'SKILL' },
    );

it('shows one part at a time', async () => {
    await screen.render(<TestEditor test={two()} />);
    const prompts = () =>
        [...document.querySelectorAll('textarea')].map((t) => t.value);
    expect(prompts()).toContain('Prompt 1');
    expect(prompts()).not.toContain('Prompt 4');
    await click('Bài đọc 2');
    expect(prompts()).toContain('Prompt 4');
    expect(prompts()).not.toContain('Prompt 1');
});

it('marks the answer by its letter, and keeps it while the text changes', async () => {
    await screen.render(<TestEditor test={two()} />);
    await click(within('sections.0.groups.0.questions.1', 'B'));
    await write(field(c.editor.optionText.replace('{key}', 'B'), 1), 'New');
    const [, second] = questions(await saved());
    expect(second.answers).toEqual(['B']);
    expect(second.prompt!.options![1]).toEqual({ key: 'B', text: 'New' });
});

it('answers matching questions with the options of the group', async () => {
    await screen.render(
        <TestEditor
            test={test([
                section('READING_PASSAGE_1', [
                    group(
                        'MATCHING_HEADINGS',
                        [question(1, own), question(2, own)],
                        [
                            { key: 'A', text: 'First' },
                            { key: 'B', text: 'Second' },
                            { key: 'C', text: 'Third' },
                        ],
                    ),
                ]),
            ])}
        />,
    );
    await click(within('sections.0.groups.0.questions.0', 'C'));
    await click(within('sections.0.groups.0.questions.1', 'B'));
    // The letters move up, and the answers go with them.
    await click('Xoá lựa chọn B');
    const body = await saved();
    expect(body.sections![0].groups![0].content!.options).toEqual([
        { key: 'A', text: 'First' },
        { key: 'B', text: 'Third' },
    ]);
    expect(questions(body).map((q) => q.answers)).toEqual([['B'], []]);
});

it('takes several spellings of a gap', async () => {
    await screen.render(
        <TestEditor
            test={test([
                section('READING_PASSAGE_1', [
                    group('COMPLETION', [question(1, own)]),
                ]),
            ])}
        />,
    );
    await write(field('Cách viết 1'), 'colour');
    await click(c.editor.spellingAdd);
    await write(field('Cách viết 2'), 'color');
    expect(questions(await saved())[0].answers).toEqual(['colour', 'color']);
    await click('Xoá cách viết 1');
    expect(questions(await saved())[0].answers).toEqual(['color']);
});

it('counts again when a question comes, goes, or takes two numbers', async () => {
    await screen.render(
        <TestEditor
            test={test([
                section('LISTENING_PART_1', [
                    group('MULTI_RESPONSE', [
                        question(1, { answers: ['A', 'B'] }),
                        question(3, { answers: ['A', 'B'] }),
                    ]),
                ]),
            ])}
        />,
    );
    const numbers = async () => questions(await saved()).map((q) => q.number);
    await click(within('sections.0.groups.0.questions.0', 'C'));
    expect(await numbers()).toEqual([1, 4]);
    await click(c.editor.addQuestion);
    expect(await numbers()).toEqual([1, 4, 6]);
    await click('Thao tác với Câu 1 đến 3');
    await click(c.editor.removeQuestion);
    // It has answers, and two seconds later it would be gone for good.
    expect(text()).toContain(c.editor.removeQuestionTitle);
    expect(await numbers()).toEqual([1, 4, 6]);
    await click(c.editor.delete);
    expect(await numbers()).toEqual([1, 3]);
    expect(text()).toContain('Câu 1 đến 2');
    // The one that was just added is still empty.
    await click('Thao tác với Câu 3');
    await click(c.editor.removeQuestion);
    expect(text()).not.toContain(c.editor.removeQuestionTitle);
    expect(await numbers()).toEqual([1]);
});

it('counts part practice from the number the author gives', async () => {
    await screen.render(
        <TestEditor
            test={test(
                [
                    section('READING_PASSAGE_2', [
                        group('MCQ_SINGLE', [question(14), question(15)]),
                    ]),
                ],
                { kind: 'PART' },
            )}
        />,
    );
    await write(field(c.editor.firstNumber), '21');
    expect(questions(await saved()).map((q) => q.number)).toEqual([21, 22]);
});

it('says what is wrong next to the question, and how much in the list', async () => {
    const wrong = two();
    wrong.problems = [
        { path: 'sections[0].groups[0].questions[1]', code: 'ANSWER' },
        { path: 'sections[0].groups[0].questions[1]', code: 'OPTIONS' },
        { path: 'sections[0]', code: 'PASSAGE_MISSING' },
        { path: 'sections[1].groups[0].questions[0]', code: 'BRAND_NEW' },
    ];
    await screen.render(<TestEditor test={wrong} />);
    expect(
        document.getElementById('sections.0.groups.0.questions.1')!.textContent,
    ).toContain(c.problem.ANSWER);
    expect(button('Bài đọc 1')!.textContent).toContain('2 chỗ cần sửa');
    expect(text()).toContain('Còn 3 chỗ');
    await click('Bài đọc 2');
    expect(text()).toContain(c.problem.OTHER);
});

it('leads to the first problem instead of submitting', async () => {
    problems = [{ path: 'sections[1].groups[0].questions[0]', code: 'ANSWER' }];
    await screen.render(<TestEditor test={two()} />);
    await write(field(c.editor.prompt), 'Changed');
    await click(c.editor.submit);
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
    expect(api.submitTest).not.toHaveBeenCalled();
    expect(document.activeElement!.id).toBe('sections.1.groups.0.questions.0');
});

it('saves what is left, then submits', async () => {
    await screen.render(<TestEditor test={two()} />);
    await write(field(c.editor.prompt), 'Changed');
    await click(c.editor.submit);
    await settle();
    expect(questions(save.mock.lastCall![2])[0].prompt!.text).toBe('Changed');
    expect(vi.mocked(api.submitTest).mock.calls[0][0]).toBe('test-1');
    expect(save.mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(api.submitTest).mock.invocationCallOrder[0],
    );
    expect(router.push).toHaveBeenCalledWith('/my/tests');
});

it('shows the problems a refused submit answers with', async () => {
    vi.mocked(api.submitTest).mockRejectedValue(
        new ApiError(422, 'TEST_INVALID', {
            problems: [
                { path: 'sections[0].groups[0]', code: 'QUESTION_TYPE' },
            ],
        }),
    );
    await screen.render(<TestEditor test={two()} />);
    await click(c.editor.submit);
    await settle();
    expect(text()).toContain(c.problem.QUESTION_TYPE);
    expect(document.activeElement!.id).toBe('sections.0.groups.0');
    expect(router.push).not.toHaveBeenCalled();
});

it('does not submit a test without a title', async () => {
    await screen.render(<TestEditor test={two()} />);
    await click(c.editor.info);
    await write(field(c.field.title), '');
    await click('Bài đọc 2');
    await click(c.editor.submit);
    await settle();
    expect(api.submitTest).not.toHaveBeenCalled();
    expect(text()).toContain(c.validation.title);
    expect(document.activeElement).toBe(field(c.field.title));
});

it('adds a missing part where it belongs', async () => {
    const one = two();
    one.sections = [one.sections[1]];
    one.problems = [{ path: 'READING_PASSAGE_1', code: 'PART_MISSING' }];
    await screen.render(<TestEditor test={one} />);
    await click(c.editor.info);
    await click('Bài đọc 1');
    const body = await saved();
    expect(body.sections!.map((s) => s.partCode)).toEqual([
        'READING_PASSAGE_1',
        'READING_PASSAGE_2',
    ]);
    expect(questions(body).map((q) => q.number)).toEqual(
        questions(body).map((_, i) => i + 1),
    );
});

it('asks which version to keep when another tab saved', async () => {
    save.mockRejectedValueOnce(new ApiError(409, 'TEST_CHANGED'));
    vi.mocked(api.getTest).mockResolvedValue({
        ...two(),
        title: 'Theirs',
        editVersion: 9,
    });
    await screen.render(<TestEditor test={two()} />);
    await write(field(c.editor.prompt), 'Mine');
    await saved();
    expect(document.querySelector('[role=alertdialog]')).not.toBeNull();
    await click(c.editor.conflict.take);
    await settle();
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    expect(document.querySelector('h1')!.textContent).toBe('Theirs');
    expect(field(c.editor.prompt).value).toBe('Prompt 1');
});

it('keeps the text and offers another try when saving fails', async () => {
    save.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await screen.render(<TestEditor test={two()} />);
    await write(field(c.editor.prompt), 'Kept');
    await saved();
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
    await click(c.retry);
    expect(save).toHaveBeenCalledTimes(2);
    expect(field(c.editor.prompt).value).toBe('Kept');
    expect(text()).not.toContain(messages.errors.SERVICE_UNAVAILABLE);
});

it('shows why a reviewer sent the test back', async () => {
    vi.mocked(api.getReviews).mockResolvedValue([
        {
            id: 'r-1',
            action: 'REQUEST_CHANGES',
            note: 'Câu 2 <b>sai</b>',
            actorId: null,
            actorName: null,
            createdAt: '2026-12-20T03:00:00Z',
        } as unknown as api.TestReview,
    ]);
    await screen.render(<TestEditor test={two()} />);
    await settle();
    expect(text()).toContain('Câu 2 <b>sai</b>');
});

const p = c.paste;
const paste = async (answer: object) => {
    await click(p.open);
    await write(
        document.querySelector<HTMLTextAreaElement>('[role=dialog] textarea')!,
        '```json\n' + JSON.stringify(answer) + '\n```',
    );
    await click(p.use);
};
/** An answer for the first passage of an IELTS test. */
const passage = (numbers: number[], changes: object = {}) => ({
    examCode: 'IELTS',
    kind: 'SKILL',
    title: 'Not the title of the test',
    sourceType: 'BOOK',
    sections: [
        {
            partCode: 'READING_PASSAGE_1',
            content: { passage: 'New <b>words</b>' },
            groups: [
                {
                    questionType: 'SHORT_ANSWER',
                    questions: numbers.map((number) => ({
                        number,
                        prompt: { text: `Pasted ${number}` },
                        answers: number === 1 ? ['one'] : [],
                    })),
                },
            ],
        },
    ],
    ...changes,
});

it('pastes into an empty part at once, and saves it', async () => {
    const blank = question(1, own);
    blank.prompt = { text: '', options: [] };
    await screen.render(
        <TestEditor
            test={test([
                section('READING_PASSAGE_1', [group('SHORT_ANSWER', [blank])]),
                section('READING_PASSAGE_2', [
                    group('MCQ_SINGLE', [question(2)]),
                ]),
            ])}
        />,
    );
    await paste(passage([1, 2, 3]));
    expect(text()).not.toContain(p.replaceTitle);
    expect(document.querySelector('[role=dialog]')).toBeNull();
    const body = await saved();
    expect(body.title).toBe('A test');
    expect(body.sections![0].content!.passage).toBe('New <b>words</b>');
    // The next part counts on from here.
    expect(questions(body).map((q) => [q.number, q.answers])).toEqual([
        [1, ['one']],
        [2, []],
        [3, []],
        [4, ['A']],
    ]);
    expect(document.querySelector('b')).toBeNull();
});

it('asks before it replaces words, and keeps every file', async () => {
    const file = (id: string, kind: 'AUDIO' | 'IMAGE' = 'IMAGE') =>
        media(id, id, kind);
    const old = section('READING_PASSAGE_1', [
        {
            ...group('MCQ_SINGLE', [
                question(1, { media: [file('q1')] }),
                question(2),
            ]),
            media: [file('g')],
        },
        group('MCQ_SINGLE', [question(3, { media: [file('q3')] })]),
    ]);
    old.media = [file('s')];
    await screen.render(<TestEditor test={test([old])} />);
    await paste(passage([1, 2]));
    expect(text()).toContain(p.replaceTitle);
    await click(c.cancel);
    expect(field(c.editor.passage).value).toBe('');
    // The answer is still there.
    await click(p.use);
    await click(p.replace);
    expect(field(c.editor.passage).value).toBe('New <b>words</b>');
    const [pasted] = (await saved()).sections!;
    const ids = (owner: { media?: { id?: string }[] }) =>
        owner.media!.map(({ id }) => id);
    expect(ids(pasted.groups![0].questions![0])).toEqual(['q1']);
    expect(ids(pasted.groups![0])).toEqual(['g']);
    // Question 3 is gone, its picture is not.
    expect(ids(pasted)).toEqual(['s', 'q3']);
});

it('leaves a jump in the numbers for the next save to report', async () => {
    await screen.render(<TestEditor test={two()} />);
    await paste(passage([1, 2, 4]));
    await click(p.replace);
    expect(
        questions(await saved())
            .slice(0, 3)
            .map((q) => q.number),
    ).toEqual([1, 2, 4]);
});

it('refuses the answer of another part or exam', async () => {
    await screen.render(<TestEditor test={two()} />);
    const misfit = p.otherPart.replace('{part}', 'Đọc · Bài đọc 1');
    await paste(passage([1], { examCode: 'VSTEP' }));
    expect(text()).toContain(misfit);
    await click(c.close);
    await paste(
        passage([1], { sections: [{ partCode: 'READING_PASSAGE_2' }] }),
    );
    expect(text()).toContain(misfit);
    expect(save).not.toHaveBeenCalled();
});

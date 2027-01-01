// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as real from '@/features/vocabulary/api/ideas';
import { IdeaResult } from '@/features/vocabulary/components/idea-result';
import { IdeaWrite } from '@/features/vocabulary/components/idea-write';
import { Ideas } from '@/features/vocabulary/components/ideas';
import {
    draftOf,
    levelOf,
    nextQuestion,
} from '@/features/vocabulary/utils/ideas';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/ideas');

const api = vi.mocked(real);
const t = messages.ideas;
const screen = setup();
const question = (
    id: string,
    changes: Partial<real.IdeaQuestion> = {},
): real.IdeaQuestion => ({
    id,
    topic: 'ENVIRONMENT',
    kind: 'SPEAKING_1',
    promptEn: `Question ${id}?`,
    promptVi: `Câu hỏi ${id}?`,
    latest: null,
    ...changes,
});
const answered = (status: 'SUBMITTED' | 'FAILED' | 'FEEDBACK_READY') => ({
    id: 'i-9',
    status,
    createdAt: '2026-12-25T01:00:00Z',
    missingCount: 2,
});
const ideas = (changes: Partial<real.Ideas> = {}): real.Ideas => ({
    available: true,
    leftToday: 4,
    questions: [question('q-1'), question('q-2', { topic: 'TRAVEL' })],
    ...changes,
});
const answer = 'I use túi vải because it help.';
const term: real.MissingTerm = {
    id: 't-1',
    exerciseId: 'i-1',
    termVi: 'túi vải',
    suggestedEn: 'a cloth bag',
    deckId: null,
};
const waiting: real.Idea = {
    id: 'i-1',
    status: 'SUBMITTED',
    question: {
        id: 'q-1',
        topic: 'ENVIRONMENT',
        kind: 'SPEAKING_1',
        promptEn: 'Question q-1?',
        promptVi: 'Câu hỏi q-1?',
    },
    targetLevel: 'B2',
    upgradeLevel: 'C1',
    answer,
    feedback: null,
    terms: [],
    reused: [],
};
const ready: real.Idea = {
    ...waiting,
    status: 'FEEDBACK_READY',
    feedback: {
        praise: 'Ý rõ ràng.',
        segments: [
            { text: 'I use', kind: 'KEEP', replacement: null, note: null },
            { text: ' ', kind: null, replacement: null, note: null },
            {
                text: 'túi vải',
                kind: 'GAP',
                replacement: 'cloth bags',
                note: 'Số nhiều.',
            },
            { text: ' because it ', kind: null, replacement: null, note: null },
            {
                text: 'help',
                kind: 'FIX',
                replacement: 'helps',
                note: 'Ngôi thứ ba.',
            },
            { text: '.', kind: null, replacement: null, note: null },
        ],
        sample: { text: 'Sample.', translation: 'Mẫu.', note: 'Vì sao.' },
        upgrade: { text: 'Upgrade.', translation: 'Nâng.', note: 'Hay hơn.' },
    },
    terms: [term],
    reused: ['sort waste'],
};
const box = () => document.querySelector('textarea')!;
const draft = draftOf('author-1', 'q-1');

beforeEach(() => {
    vi.resetAllMocks();
    for (const go of [router.push, router.replace])
        go.mockImplementation((href: string) =>
            history.replaceState(null, '', href),
        );
    localStorage.clear();
    api.getIdeas.mockResolvedValue(ideas());
    api.getIdea.mockResolvedValue(ready);
    api.listMissing.mockResolvedValue({ data: [term], meta: { total: 1 } });
});

it('takes the starting level from the goal', () => {
    expect(levelOf({})).toBe('B2');
    expect(levelOf({ targetExam: 'VSTEP', targetLevel: 'C1' })).toBe('C1');
    const ielts = ['5.0', '5.5', '6.5', '7.0', null].map((targetLevel) =>
        levelOf({ targetExam: 'IELTS', targetLevel }),
    );
    expect(ielts).toEqual(['B1', 'B2', 'B2', 'C1', 'B2']);
});

it('goes on with an open question of the same topic, then with any', () => {
    const done = { latest: answered('FEEDBACK_READY') };
    const list = [
        question('a'),
        question('b', { topic: 'TRAVEL' }),
        question('c', done),
        question('d'),
    ];
    expect(nextQuestion(list, 'a')?.id).toBe('d');
    expect(nextQuestion(list, 'd')?.id).toBe('a');
    expect(nextQuestion(list, 'b')?.id).toBe('d');
    expect(nextQuestion([question('a')], 'a')).toBeUndefined();
});

it('lists questions with what became of my answers, and my missing words', async () => {
    api.getIdeas.mockResolvedValue(
        ideas({
            questions: [
                question('q-1', { latest: answered('FEEDBACK_READY') }),
                question('q-2', { topic: 'TRAVEL' }),
            ],
        }),
    );
    history.replaceState(null, '', '/?topic=ENVIRONMENT');
    await screen.render(<Ideas />);
    expect(text()).toContain('Hôm nay còn 4 lượt nhận xét');
    expect(text()).toContain('Xem lại · 2 từ còn thiếu');
    expect(button('Question q-1?')!.getAttribute('href')).toBe('/ideas/i-9');
    expect(text()).not.toContain('Question q-2?');
    expect(text()).toContain('a cloth bag');
    await click('Viết');
    expect(router.replace).toHaveBeenLastCalledWith(
        '/?topic=ENVIRONMENT&kind=WRITING',
        { scroll: false },
    );
});

it('suggests an open question and shows a row for each topic', async () => {
    history.replaceState(null, '', '/');
    api.getIdeas.mockResolvedValue(
        ideas({
            questions: [
                question('q-1', { latest: answered('FEEDBACK_READY') }),
                question('q-2', { topic: 'TRAVEL' }),
            ],
        }),
    );
    await screen.render(<Ideas />);
    expect(text()).toContain(t.suggested);
    expect(button(t.start)!.getAttribute('href')).toBe('/ideas/questions/q-2');
    expect(text()).toContain(t.topic.ENVIRONMENT);
    expect(text()).toContain(t.topic.TRAVEL);
    expect(
        document.querySelector('a[href="/ideas?topic=TRAVEL"]'),
    ).toBeTruthy();
});

it('suggests nothing while no answer can be submitted', async () => {
    history.replaceState(null, '', '/');
    api.getIdeas.mockResolvedValue(ideas({ available: false }));
    await screen.render(<Ideas />);
    expect(text()).toContain(t.off.unavailable);
    expect(text()).not.toContain(t.suggested);
});

it('submits an answer that mixes in Vietnamese and forgets its draft', async () => {
    api.submitIdea.mockResolvedValue(waiting);
    await screen.render(<IdeaWrite id="q-1" />, {
        profile: { targetExam: 'VSTEP', targetLevel: 'B1' },
    });
    expect(button(t.submit)!.hasAttribute('disabled')).toBe(true);
    await write(box(), answer);
    expect(draft.read()).toBe(answer);
    await click('C1');
    await click(t.submit);
    expect(api.submitIdea.mock.calls[0][0]).toEqual({
        questionId: 'q-1',
        targetLevel: 'C1',
        answer,
    });
    expect(router.push).toHaveBeenCalledWith('/ideas/i-1');
    expect(draft.read()).toBe('');
});

it('keeps the text when it cannot be submitted', async () => {
    api.submitIdea.mockRejectedValue(new ApiError(409, 'IDEA_LIMIT_REACHED'));
    await screen.render(<IdeaWrite id="q-1" />);
    await write(box(), answer);
    await click(t.submit);
    expect(text()).toContain(messages.errors.IDEA_LIMIT_REACHED);
    expect(box().value).toBe(answer);
    expect(draft.read()).toBe(answer);
    await screen.render(<IdeaWrite key="later" id="q-1" />);
    expect(box().value).toBe(answer);
    await screen.render(<IdeaWrite key="other" id="q-1" />, { id: 'other' });
    expect(box().value).toBe('');
});

it.each([
    [t.off.unavailable, ideas({ available: false })],
    [t.off.none, ideas({ leftToday: 0 })],
    [
        t.off.waiting,
        ideas({
            questions: [
                question('q-1'),
                question('q-2', { latest: answered('SUBMITTED') }),
            ],
        }),
    ],
])(
    'can still be written when nothing can be submitted: %s',
    async (why, now) => {
        api.getIdeas.mockResolvedValue(now);
        await screen.render(<IdeaWrite id="q-1" />);
        await write(box(), answer);
        expect(text()).toContain(why);
        expect(button(t.submit)!.hasAttribute('disabled')).toBe(true);
        expect(draft.read()).toBe(answer);
    },
);

it('keeps the page when the list cannot be read again', async () => {
    const client = await screen.render(<IdeaWrite id="q-1" />);
    await write(box(), answer);
    api.getIdeas.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await act(() => client.invalidateQueries());
    await settle();
    expect(box().value).toBe(answer);
});

it('says when a question does not exist', async () => {
    await screen.render(<IdeaWrite id="nope" />);
    expect(text()).toContain(messages.errors.NOT_FOUND);
});

it('waits for the feedback and then shows all of it', async () => {
    vi.useFakeTimers();
    try {
        api.getIdea.mockResolvedValueOnce(waiting);
        await screen.render(<IdeaResult id="i-1" />);
        expect(text()).toContain(t.status.SUBMITTED);
        expect(text()).toContain(answer);
        await act(() => vi.advanceTimersByTimeAsync(2100));
        await settle();
    } finally {
        vi.useRealTimers();
    }
    expect(document.querySelector('[role=status]')!.textContent).toBe(
        t.status.FEEDBACK_READY,
    );
    for (const part of [
        'Ý rõ ràng.',
        'cloth bags',
        'Ngôi thứ ba.',
        'Câu mẫu bậc B2',
        'Lên bậc C1',
        'Nâng.',
        'sort waste',
    ])
        expect(text()).toContain(part);
    // Not only a colour says what a piece is.
    expect(text()).toContain(`${t.mark.GAP}: túi vải`);
    expect(text()).toContain(`${t.mark.FIX}: help`);
    expect(button(t.next)!.getAttribute('href')).toBe('/ideas/questions/q-2');
});

it('saves a missing word and moves on to its deck', async () => {
    api.saveMissing.mockImplementation(async (item) => {
        const saved = { ...item, deckId: 'd-1' };
        api.getIdea.mockResolvedValue({ ...ready, terms: [saved] });
        return saved;
    });
    api.saveMissing.mockRejectedValueOnce(new ApiError(409, 'TOO_MANY_DECKS'));
    await screen.render(<IdeaResult id="i-1" />);
    await click('Lưu a cloth bag thành thẻ');
    expect(text()).toContain(messages.errors.TOO_MANY_DECKS);
    await click('Lưu a cloth bag thành thẻ');
    await settle();
    const link = button('Đã lưu a cloth bag, mở bộ thẻ')!;
    expect(link.getAttribute('href')).toBe('/decks/d-1');
    expect(document.activeElement).toBe(link);
});

it('keeps the text of an answer the AI failed on, to retry or to edit', async () => {
    api.getIdea.mockResolvedValue({ ...waiting, status: 'FAILED' });
    api.submitIdea
        .mockRejectedValueOnce(new ApiError(503, 'IDEA_UNAVAILABLE'))
        .mockResolvedValue({ ...waiting, id: 'i-2' });
    await screen.render(<IdeaResult id="i-1" />);
    await click(t.retry);
    expect(text()).toContain(messages.errors.IDEA_UNAVAILABLE);
    expect(text()).toContain(answer);
    await click(t.edit);
    expect(draft.read()).toBe(answer);
    expect(router.push).toHaveBeenCalledWith('/ideas/questions/q-1');
    await click(t.retry);
    expect(api.submitIdea.mock.lastCall![0]).toEqual({
        questionId: 'q-1',
        targetLevel: 'B2',
        answer,
    });
    expect(router.replace).toHaveBeenCalledWith('/ideas/i-2');
});

it('shows markup from the learner or the AI as plain text', async () => {
    const evil = '<img src=x onerror=alert(1)> [x](javascript:alert(1)) **b**';
    const version = { text: evil, translation: evil, note: evil };
    api.getIdea.mockResolvedValue({
        ...ready,
        answer: evil,
        feedback: {
            praise: evil,
            segments: [
                { text: evil, kind: 'GAP', replacement: evil, note: evil },
            ],
            sample: version,
            upgrade: version,
        },
        terms: [{ ...term, termVi: evil, suggestedEn: evil }],
        reused: [evil],
    });
    await screen.render(<IdeaResult id="i-1" />);
    expect(text().split(evil).length).toBeGreaterThan(10);
    expect(document.querySelector('[onerror], [src=x]')).toBeNull();
    expect(document.querySelector('a[href^=javascript]')).toBeNull();
    expect(document.querySelector('b, script')).toBeNull();
});

it('lets staff look over pasted questions before everybody sees them', async () => {
    const found = [
        {
            topic: 'TRAVEL',
            kind: 'WRITING',
            promptEn: 'Is flying worth it?',
            promptVi: 'Đi máy bay có đáng không?',
        } as const,
    ];
    api.getIdeas.mockResolvedValue(ideas());
    api.addQuestions.mockResolvedValue([question('q-3', found[0])]);
    await screen.render(<Ideas />);
    expect(button(t.manage.add)).toBeUndefined();

    await screen.render(<Ideas key="staff" />, {
        permissions: ['idea:manage'],
    });
    await click(t.manage.add);
    const paste = (questions: object[]) =>
        write(
            document.querySelector<HTMLTextAreaElement>(
                '[role=dialog] textarea',
            )!,
            '```json\n' + JSON.stringify({ questions }) + '\n```',
        );
    await paste([{ ...found[0], topic: 'SPORT' }]);
    await click(t.manage.check);
    expect(text()).toContain('questions[0].topic');
    await paste(found);
    await click(t.manage.check);
    expect(text()).toContain('Đi máy bay có đáng không?');
    expect(api.addQuestions).not.toHaveBeenCalled();
    await click('Thêm 1 câu');
    expect(api.addQuestions.mock.calls[0][0]).toEqual(found);
    expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('asks staff before it deletes a question', async () => {
    api.getIdeas.mockResolvedValue(
        ideas({
            questions: [
                question('q-1'),
                question('q-2', { latest: answered('FEEDBACK_READY') }),
            ],
        }),
    );
    api.deleteQuestion.mockRejectedValueOnce(
        new ApiError(409, 'IDEA_QUESTION_ANSWERED'),
    );
    history.replaceState(null, '', '/?topic=ENVIRONMENT');
    await screen.render(<Ideas />, { permissions: ['idea:manage'] });
    expect(button('Xoá câu hỏi: Question q-2?')).toBeUndefined();
    await click('Xoá câu hỏi: Question q-1?');
    expect(api.deleteQuestion).not.toHaveBeenCalled();
    await click(messages.vocabulary.delete.confirm);
    expect(text()).toContain(messages.errors.IDEA_QUESTION_ANSWERED);
    await click(messages.vocabulary.delete.confirm);
    expect(api.deleteQuestion).toHaveBeenLastCalledWith('q-1');
});

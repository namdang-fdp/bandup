import { expect, it } from 'vitest';
import {
    addOption,
    adoptMediaIds,
    rebaseMedia,
    removeOption,
    renumber,
    retype,
    toForm,
    toRequest,
} from '@/features/content/utils/test-form';
import { draft, media } from './fixtures';

const numbers = (form: ReturnType<typeof toForm>) =>
    form.sections.flatMap((s) =>
        s.groups.flatMap((g) => g.questions.map((q) => q.number)),
    );

it('keeps the fields the editor does not show', () => {
    const request = toRequest(toForm(draft()));
    // Leaving them out would keep what the server has, even after they were erased.
    expect(request).toMatchObject({ book: 'Cambridge IELTS 18', bookTest: 3 });
    expect(toRequest({ ...toForm(draft()), book: '' }).book).toBe('');
    const [listening, reading] = request.sections!;
    expect(request).toMatchObject({
        title: 'A test',
        description: 'About it',
        durationSeconds: 3600,
        sourceRef: 'A book',
        topic: 'HEALTH',
        difficulty: 'HARD',
    });
    expect(listening).toMatchObject({
        title: 'Part title',
        durationSeconds: 600,
        content: { transcript: 'Hello.' },
        media: [{ kind: 'AUDIO', id: 'm-1' }],
    });
    expect(listening.groups![0].content).toMatchObject({
        text: 'Shared text',
        transcript: 'Group words',
    });
    const question = listening.groups![0].questions![0];
    expect(question.explanation).toEqual({ vi: 'Vì vậy.', en: 'Because.' });
    expect(question.media).toEqual([{ kind: 'IMAGE', id: 'm-2' }]);
    expect(reading.groups![0].questions![0].answers).toEqual([
        'colour',
        'color',
    ]);
    expect(JSON.stringify(request)).not.toMatch(/localId|files\.test/);
});

it('leaves out answers nobody typed', () => {
    const form = toForm(draft());
    form.sections[1].groups[0].questions[0].answers = ['colour', ' ', ''];
    expect(
        toRequest(form).sections![1].groups![0].questions![0].answers,
    ).toEqual(['colour']);
});

it('numbers each skill from 1 and counts every answer', () => {
    expect(numbers(renumber(toForm(draft())))).toEqual([1, 3, 1]);
});

it('keeps the first number of part practice', () => {
    const form = { ...toForm(draft()), kind: 'PART' as const };
    form.sections.length = 1;
    form.sections[0].groups[0].questions[1].number = 5;
    expect(numbers(renumber(form))).toEqual([21, 23]);
});

it('gives files their new ids where they are now', () => {
    const saved = toForm(draft());
    const now = structuredClone(saved);
    // While the save ran, the author added a question before the picture, and a second file.
    now.sections[0].groups[0].questions.unshift({
        ...now.sections[1].groups[0].questions[0],
        media: [
            { localId: 'new', kind: 'IMAGE', uploadKey: 'key', url: 'blob:1' },
        ],
    });
    const response = draft();
    response.sections[0].media = [media('m-1b', 'one.mp3')];
    response.sections[0].groups[0].questions[0].media = [
        media('m-2b', 'two.png', 'IMAGE'),
    ];
    const adopted = adoptMediaIds(now, saved, response);
    const [audio] = adopted.sections[0].media;
    expect(audio.id).toBe('m-1b');
    // Still the old signature: the player must not start over.
    expect(audio.url).toBe('https://files.test/one.mp3?signature=m-1');
    const questions = adopted.sections[0].groups[0].questions;
    expect(questions[1].media[0].id).toBe('m-2b');
    expect(questions[0].media[0]).toMatchObject({ uploadKey: 'key' });
});

it('turns a sent upload into a stored file', () => {
    const saved = toForm(draft());
    saved.sections[0].media = [
        { localId: 'x', kind: 'AUDIO', uploadKey: 'key', url: 'blob:1' },
    ];
    const adopted = adoptMediaIds(saved, saved, draft());
    expect(adopted.sections[0].media[0]).toMatchObject({
        id: 'm-1',
        uploadKey: undefined,
        url: 'https://files.test/one.mp3?signature=m-1',
    });
});

it('finds its files again in a newer version', () => {
    const form = toForm(draft());
    form.sections[1].media = [
        { localId: 'x', kind: 'IMAGE', uploadKey: 'key', url: 'blob:1' },
    ];
    const latest = draft();
    latest.sections[0].media = [];
    latest.sections[0].groups[0].questions[0].media = [];
    latest.sections[1].media = [media('m-9', 'one.mp3')];
    const { form: rebased, dropped } = rebaseMedia(form, latest);
    expect(rebased.sections[0].media[0].id).toBe('m-9');
    expect(rebased.sections[0].groups[0].questions[0].media).toEqual([]);
    expect(rebased.sections[1].media[0].uploadKey).toBe('key');
    expect(dropped).toBe(1);
});

it('keeps the texts when the kind of question changes', () => {
    const [group] = toForm(draft()).sections[0].groups;
    const single = retype(group, 'MCQ_SINGLE');
    expect(single.questions[0].prompt).toEqual(group.questions[0].prompt);
    expect(single.questions[0].answers).toEqual([]);
    const matching = retype(group, 'MATCHING_FEATURES');
    expect(matching.content.options.map((o) => o.key)).toEqual(['A', 'B', 'C']);
    expect(matching.questions[0].prompt).toEqual({
        text: 'Which two?',
        options: [],
    });
    expect(
        retype(matching, 'MCQ_SINGLE').questions[0].prompt.options,
    ).toHaveLength(4);
});

it('closes the gap when an option goes', () => {
    const options = ['A', 'B', 'C'].map((key) => ({ key, text: key }));
    const { options: left, rename } = removeOption(options, 1);
    expect(left).toEqual([
        { key: 'A', text: 'A' },
        { key: 'B', text: 'C' },
    ]);
    expect(['A', 'B', 'C'].map(rename)).toEqual(['A', null, 'B']);
    const roman = ['i', 'ii', 'iii'].map((key) => ({ key, text: '' }));
    expect(removeOption(roman, 0).options.map((o) => o.key)).toEqual([
        'ii',
        'iii',
    ]);
    expect(addOption(left).at(-1)).toEqual({ key: 'C', text: '' });
});

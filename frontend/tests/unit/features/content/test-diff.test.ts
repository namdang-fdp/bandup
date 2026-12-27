import { expect, it } from 'vitest';
import {
    compare,
    diffText,
    type Change,
    type Version,
} from '@/features/content/utils/test-diff';
import { draft, media } from './fixtures';

const names = {
    answer: (code: string) => `<${code}>`,
    type: (code: string) => code,
    exam: (code: string) => code,
    source: (code: string) => code,
    topic: (code: string) => code,
    difficulty: (code: string) => code,
};

let id = 0;
type Question =
    Version['sections'][number]['groups'][number]['questions'][number];
const question = (
    number: number,
    text: string | null,
    answers = ['B'],
    options = ['cat', 'dog', 'cow'],
): Question => ({
    id: `q${id++}`,
    number,
    points: 1,
    prompt: {
        text,
        options: options.map((text, i) => ({ key: 'ABC'[i], text })),
    },
    answers,
    explanation: { vi: null, en: null },
    media: [],
});
const passage = (
    n: number,
    questions: Question[],
    more: Partial<Version['sections'][number]['groups'][number]> = {},
): Version['sections'][number] => ({
    id: `s${id++}`,
    skill: 'READING',
    partCode: `READING_PASSAGE_${n}`,
    title: null,
    instructions: null,
    durationSeconds: null,
    content: { passage: `Passage number ${n}`, transcript: null },
    media: [],
    groups: [
        {
            id: `g${id++}`,
            questionType: 'MCQ_SINGLE',
            instructions: 'Choose.',
            content: { text: null, options: [], transcript: null },
            media: [],
            questions,
            ...more,
        },
    ],
});
const test = (...sections: Version['sections']): Version => ({
    ...draft(),
    sections,
});
/** Numbered from `first`, like a real paper. */
const about = (first: number, ...texts: string[]) =>
    texts.map((text, i) => question(first + i, text));

const brief = (changes: Change[]) =>
    changes.map(({ kind, unit, before, after, fields }) =>
        [
            kind,
            unit,
            before?.from ?? '-',
            after?.from ?? '-',
            ...fields.map(({ name }) => name),
        ].join(' '),
    );
const run = (before: Version, after: Version) =>
    brief(compare(before, after, names));

it('finds nothing in a copy with other ids and other links', () => {
    const copy = JSON.parse(
        JSON.stringify(draft())
            .replaceAll(/"id":"([^"]+)"/g, '"id":"new-$1"')
            .replaceAll('signature=', 'signature=new'),
    ) as Version;
    expect(copy.sections[0].id).toBe('new-s-1');
    expect(run(draft(), copy)).toEqual([]);
    // Nothing written is nothing written, however it is stored.
    copy.sections[1].instructions = '';
    copy.sections[1].content.passage = 'Text\r\n';
    expect(run(draft(), copy)).toEqual([]);
});

it('finds an added, a removed and a changed question', () => {
    const before = test(passage(1, about(1, 'One', 'Two')));
    const added = test(passage(1, about(1, 'One', 'Two', 'Three')));
    expect(run(before, added)).toEqual([
        'ADDED QUESTION - 3 text options answers',
    ]);
    expect(run(added, before)).toEqual([
        'REMOVED QUESTION 3 - text options answers',
    ]);
    const edited = test(passage(1, about(1, 'One', 'Two, again')));
    expect(run(before, edited)).toEqual(['CHANGED QUESTION 2 2 text']);
});

it('calls the same question in another place moved', () => {
    expect(
        run(
            test(passage(1, about(1, 'One', 'Two', 'Three'))),
            test(passage(1, about(1, 'Two', 'One', 'Three'))),
        ),
    ).toEqual(['MOVED QUESTION 2 1', 'MOVED QUESTION 1 2']);
    expect(
        run(
            test(
                passage(1, about(1, 'One', 'Two')),
                passage(2, about(3, 'Three')),
            ),
            test(
                passage(1, about(1, 'One')),
                passage(2, about(2, 'Three', 'Two')),
            ),
        ),
    ).toEqual(['MOVED QUESTION 2 3']);
});

it('says once that a whole passage moved', () => {
    const [one, two] = [
        passage(1, about(1, 'One', 'Two')),
        passage(2, about(3, 'Three', 'Four')),
    ];
    const swapped = test(
        { ...passage(1, about(1, 'Three', 'Four')), content: two.content },
        { ...passage(2, about(3, 'One', 'Two')), content: one.content },
    );
    expect(run(test(one, two), swapped)).toEqual([
        'MOVED PART 3 1',
        'MOVED PART 1 3',
    ]);
});

it.each([
    ['in place', [question(1, 'One', ['C']), question(2, 'Two')], 1],
    ['after a move', [question(1, 'Two'), question(2, 'One', ['C'])], 2],
])('always shows another answer: %s', (_, questions, at) => {
    const changes = compare(
        test(passage(1, about(1, 'One', 'Two'))),
        test(passage(1, questions)),
        names,
    );
    expect(changes).toContainEqual(
        expect.objectContaining({
            kind: 'CHANGED',
            after: expect.objectContaining({ from: at }),
            fields: [{ name: 'answers', before: 'B. dog', after: 'C. cow' }],
        }),
    );
});

it('sees that swapped options change the answer behind the same letter', () => {
    const before = test(passage(1, [question(1, 'One')]));
    const after = test(
        passage(1, [question(1, 'One', ['B'], ['dog', 'cat', 'cow'])]),
    );
    expect(run(before, after)).toEqual([
        'CHANGED QUESTION 1 1 options answers',
    ]);
    const shared = (...texts: string[]) =>
        test(
            passage(1, [question(1, 'One', ['A'], [])], {
                questionType: 'MATCHING_FEATURES',
                content: {
                    text: null,
                    transcript: null,
                    options: texts.map((text, i) => ({ key: 'AB'[i], text })),
                },
            }),
        );
    expect(run(shared('x', 'y'), shared('y', 'x'))).toEqual([
        'CHANGED GROUP 1 1 options',
        'CHANGED QUESTION 1 1 answers',
    ]);
});

it('never takes swapped answers of gaps for moved questions', () => {
    const gaps = (...answers: string[]) =>
        test(
            passage(
                1,
                answers.map((answer, i) => question(i + 1, null, [answer], [])),
                {
                    questionType: 'COMPLETION',
                    content: {
                        text: 'The (1) is (2).',
                        options: [],
                        transcript: null,
                    },
                },
            ),
        );
    expect(run(gaps('sky', 'blue'), gaps('blue', 'sky'))).toEqual([
        'CHANGED QUESTION 1 1 answers',
        'CHANGED QUESTION 2 2 answers',
    ]);
});

it('does not repeat a shift of numbers for every question', () => {
    const groups = (...first: string[]) => {
        const section = passage(1, about(1, ...first));
        section.groups.push(
            passage(1, about(first.length + 1, 'Eight', 'Nine')).groups[0],
        );
        return test(section, passage(2, about(first.length + 3, 'Ten')));
    };
    expect(run(groups('One'), groups('One', 'Two'))).toEqual([
        'ADDED QUESTION - 2 text options answers',
        'MOVED GROUP 2 3',
        'MOVED PART 4 5',
    ]);
});

it('compares files, transcripts, passages and what is said about the test', () => {
    const after = draft();
    after.title = 'Another';
    after.durationSeconds = 1800;
    after.sections[0].media = [media('m-1', 'other.mp3')];
    after.sections[0].content.transcript = 'Hello there.';
    after.sections[0].groups[0].questions[0].media = [];
    after.sections[1].content.passage = 'Other';
    after.sections[1].groups[0].questions[0].explanation.vi = 'Vì sao';
    expect(run(draft(), after)).toEqual([
        'CHANGED TEST - - title minutes',
        'CHANGED PART 21 21 transcript media',
        'CHANGED QUESTION 21 21 media',
        'CHANGED PART 1 1 passage',
        'CHANGED QUESTION 1 1 explanationVi',
    ]);
    const field = compare(draft(), after, names)[1].fields[1];
    expect(field).toMatchObject({
        before: [{ url: expect.stringContaining('one.mp3') }],
        after: [{ url: expect.stringContaining('other.mp3') }],
    });
});

it('shows a whole part that came or went, answers included', () => {
    const one = passage(1, about(1, 'One'));
    const both = test(one, passage(2, about(2, 'Two')));
    expect(run(test(one), both)).toEqual([
        'ADDED PART - 2 passage',
        'ADDED GROUP - 2 type instructions',
        'ADDED QUESTION - 2 text options answers',
    ]);
    expect(run(both, test(one))).toHaveLength(3);
});

it('marks words inside a line that changed and keeps both texts complete', () => {
    const before = 'First line.\nThe cat sat on the mat.\nLast line.';
    const after = 'First line.\nThe dog sat on the mat.\nLast line.\nMore.';
    const pieces = diffText(before, after);
    expect(pieces).toContainEqual({ kind: 'removed', text: 'cat' });
    expect(pieces).toContainEqual({ kind: 'added', text: 'dog' });
    const without = (kind: string) =>
        pieces
            .filter((piece) => piece.kind !== kind)
            .map(({ text }) => text)
            .join('');
    expect(without('added')).toBe(before);
    expect(without('removed')).toBe(after);
    expect(diffText('', 'New')).toEqual([{ kind: 'added', text: 'New' }]);
    expect(diffText('One two', 'Something else')).toHaveLength(2);
});

it('stays quick with two long texts that share nothing', () => {
    const text = (word: string) =>
        Array.from({ length: 8000 }, (_, i) => word + i).join(' ');
    const started = performance.now();
    expect(diffText(text('a'), text('b')).length).toBeGreaterThan(0);
    expect(performance.now() - started).toBeLessThan(2000);
});

import {
    choicesOf,
    fixedKeys,
    shapeOf,
    slotsOf,
} from '@/lib/exam/exam-structure';
import type { PreviousVersion, TestDraft } from '../api/tests';
import { file } from './test-form';

type Section = TestDraft['sections'][number];
type Group = Section['groups'][number];
type Question = Group['questions'][number];
export type Media = Section['media'][number];

/** What two versions of a test have in common, whether one is a draft or a copy of it. */
export type Version = Pick<TestDraft, Exclude<keyof PreviousVersion, 'at'>>;

export type Unit = 'TEST' | 'PART' | 'GROUP' | 'QUESTION';
export type FieldName =
    | 'title'
    | 'description'
    | 'minutes'
    | 'exam'
    | 'source'
    | 'topic'
    | 'difficulty'
    | 'instructions'
    | 'passage'
    | 'transcript'
    | 'type'
    | 'text'
    | 'options'
    | 'answers'
    | 'explanationVi'
    | 'explanationEn'
    | 'media';
export type Field = { name: FieldName } & (
    { before: string; after: string } | { before: Media[]; after: Media[] }
);
export type Place = {
    /** Position in its own version. */
    section: number;
    partCode: string;
    /** The question numbers it covers, or none. */
    from?: number;
    to?: number;
    /** Of the element that shows it in the whole test. */
    id: string;
};
export type Change = {
    kind: 'ADDED' | 'REMOVED' | 'CHANGED' | 'MOVED';
    unit: Unit;
    /** Both are there and differ when a changed part of the test has also moved. */
    before?: Place;
    after?: Place;
    fields: Field[];
};
/** Turns codes into words, so an answer reads the same as on the page. */
export type Names = Record<
    'answer' | 'type' | 'exam' | 'source' | 'topic' | 'difficulty',
    (code: string) => string
>;

type Value = string | Media[];
type Node = {
    unit: Unit;
    place: Place;
    order: number[];
    values: Partial<Record<FieldName, Value>>;
    /** The words it is known by. Without any only its position tells it from others. */
    own: string | null;
    /** Everything in it, down to the last answer. */
    whole: string;
    children: Node[];
};

const clean = (text: string | null | undefined) =>
    (text ?? '').replaceAll('\r\n', '\n').trimEnd();
const minutes = (seconds: number | null) =>
    seconds ? String(Math.round(seconds / 6) / 10) : '';
const list = (options: { key: string; text: string | null }[]) =>
    options
        .map(({ key, text }) => (text ? `${key}. ${clean(text)}` : key))
        .join('\n');
/** Ids and signed links are new every time; the address of the file is not. */
const comparable = (value: Value | undefined) =>
    typeof value === 'object' ? value.map(({ url }) => file(url)) : value;
const signature = (values: Node['values']) =>
    Object.entries(values).map(([name, value]) => [name, comparable(value)]);
const known = (...texts: string[]) =>
    texts.some(Boolean) ? JSON.stringify(texts) : null;

function node(
    part: Omit<Node, 'whole' | 'children'>,
    children: Node[] = [],
): Node {
    const whole = JSON.stringify([
        signature(part.values),
        children.map((child) => child.whole),
    ]);
    return { ...part, whole, children };
}

function questionNode(
    question: Question,
    group: Group,
    place: Omit<Place, 'id'>,
    order: number[],
    names: Names,
): Node {
    const type = group.questionType;
    const { number, prompt, explanation, media, id } = question;
    const filled = (options: Group['content']['options']) =>
        options.map(({ key, text }) => ({ key, text: clean(text) }));
    const choices = choicesOf(
        type,
        filled(prompt.options),
        filled(group.content.options),
    );
    // With the words of the option: two options that swap letters change the answer too.
    const answers = question.answers.map((answer) => {
        if (fixedKeys(type).includes(answer)) return names.answer(answer);
        const text = choices.find(({ key }) => key === answer)?.text;
        return text ? `${answer}. ${text}` : answer;
    });
    if (shapeOf(type) === 'MANY') answers.sort();
    const text = clean(prompt.text);
    const options = list(prompt.options);
    return node({
        unit: 'QUESTION',
        place: {
            ...place,
            from: number,
            to: number + slotsOf(type, question.answers.length) - 1,
            id,
        },
        order,
        own: known(text, options),
        values: {
            text,
            options,
            answers: answers.join('\n'),
            explanationVi: clean(explanation.vi),
            explanationEn: clean(explanation.en),
            media,
        },
    });
}

/** The numbers its questions cover. */
const range = (children: Node[]) => ({
    from: children[0]?.place.from,
    to: children.at(-1)?.place.to,
});

function groupNode(
    group: Group,
    place: Omit<Place, 'id'>,
    order: number[],
    names: Names,
): Node {
    const { id, questionType, instructions, content, media, questions } = group;
    const children = questions.map((question, i) =>
        questionNode(question, group, place, [...order, i], names),
    );
    const text = clean(content.text);
    const options = list(content.options);
    return node(
        {
            unit: 'GROUP',
            place: { ...place, ...range(children), id },
            order,
            own: known(text, options),
            values: {
                type: names.type(questionType),
                instructions: clean(instructions),
                text,
                options,
                transcript: clean(content.transcript),
                media,
            },
        },
        children,
    );
}

function sectionNode(section: Section, i: number, names: Names): Node {
    const { id, partCode, title, instructions, content, media } = section;
    const place = { section: i, partCode };
    const children = section.groups.map((group, g) =>
        groupNode(group, place, [i, g], names),
    );
    const passage = clean(content.passage);
    const transcript = clean(content.transcript);
    return node(
        {
            unit: 'PART',
            place: { ...place, ...range(children), id },
            order: [i],
            own: known(passage, transcript),
            values: {
                title: clean(title),
                minutes: minutes(section.durationSeconds),
                instructions: clean(instructions),
                passage,
                transcript,
                media,
            },
        },
        children,
    );
}

const testNode = (test: Version, names: Names): Node =>
    node({
        unit: 'TEST',
        place: { section: 0, partCode: '', id: '' },
        order: [],
        own: null,
        values: {
            title: clean(test.title),
            description: clean(test.description),
            minutes: minutes(test.durationSeconds),
            exam: `${test.examCode} · ${names.exam(test.kind)}`,
            source: [names.source(test.sourceType), clean(test.sourceRef)]
                .filter(Boolean)
                .join(': '),
            topic: test.topic ? names.topic(test.topic) : '',
            difficulty: test.difficulty
                ? names.difficulty(test.difficulty)
                : '',
        },
    });

/** A node, the name of the pair its parent belongs to, and its position there. */
type Placed = {
    node: Node;
    parent: string;
    home: string;
    /** Its first number, counted from the start of the parent. */
    offset: number;
};
type Pair = { before?: Placed; after?: Placed };

/** Pairs what is the same thing in both versions, the surest matches first. */
function match(before: Placed[], after: Placed[]): Pair[] {
    const old = new Set(before);
    const pairs = new Map<Placed, Placed>();
    function pass(keyOf: (item: Placed) => string | null) {
        const waiting = new Map<string | null, Placed[]>();
        for (const item of old) {
            const key = keyOf(item);
            waiting.set(key, [...(waiting.get(key) ?? []), item]);
        }
        for (const item of after) {
            const key = keyOf(item);
            if (pairs.has(item) || key === null) continue;
            const found = waiting.get(key)?.shift();
            if (!found) continue;
            pairs.set(item, found);
            old.delete(found);
        }
    }
    const keys = (of: (node: Node) => string | null) => {
        for (const near of ['home', 'parent', null] as const)
            pass((item) => {
                const key = of(item.node);
                return key && JSON.stringify([key, near && item[near]]);
            });
    };
    pass(({ node, home }) => JSON.stringify([node.whole, home]));
    // Without words of its own, the same answer elsewhere is another question.
    keys(({ own, whole }) => own && whole);
    keys(({ own }) => own);
    pass(({ home }) => home);
    return [
        ...after.map((item) => ({ before: pairs.get(item), after: item })),
        ...[...old].map((item) => ({ before: item })),
    ];
}

const fieldsOf = (before?: Node, after?: Node) =>
    Object.keys({ ...before?.values, ...after?.values }).flatMap((key) => {
        const name = key as FieldName;
        const [was, is] = [before?.values[name], after?.values[name]];
        const empty = Array.isArray(was ?? is) ? [] : '';
        const field = { name, before: was ?? empty, after: is ?? empty };
        return JSON.stringify(comparable(field.before)) ===
            JSON.stringify(comparable(field.after))
            ? []
            : [field as Field];
    });

/**
 * Everything that differs, in the order of the newer version. Ids change with every save, so parts
 * and questions are matched by what they say and where they are.
 */
export function compare(
    before: Version,
    after: Version,
    names: Names,
): Change[] {
    const changes: { change: Change; order: number[] }[] = [];

    function report(pair: { before?: Node; after?: Node }, moved: boolean) {
        const { before, after } = pair;
        const fields = fieldsOf(before, after);
        const kind = !before
            ? 'ADDED'
            : !after
              ? 'REMOVED'
              : fields.length
                ? 'CHANGED'
                : 'MOVED';
        if (kind === 'MOVED' && !moved) return;
        changes.push({
            change: {
                kind,
                unit: (after ?? before)!.unit,
                before: before?.place,
                after: after?.place,
                fields,
            },
            order: (after ?? before)!.order,
        });
    }

    function level(old: Placed[], next: Placed[]) {
        if (!old.length && !next.length) return;
        const children: [Placed[], Placed[]] = [[], []];
        match(old, next).forEach((pair, i) => {
            const { before, after } = pair;
            const same =
                !!before && !!after && before.node.whole === after.node.whole;
            const elsewhere =
                before?.parent !== after?.parent ||
                before?.node.place.partCode !== after?.node.place.partCode;
            const shifted = before?.offset !== after?.offset;
            const { unit } = (after ?? before)!.node;
            report(
                { before: before?.node, after: after?.node },
                // Whoever has changed inside tells of its own numbers.
                elsewhere || (shifted && (same || unit !== 'PART')),
            );
            if (same) return;
            [before, after].forEach((item, side) => {
                // Only a pair gives its children the same address.
                const parent =
                    before && after ? `${unit}${i}` : `${unit}${i}/${side}`;
                const start = item?.node.place.from ?? 0;
                item?.node.children.forEach((node, position) =>
                    children[side].push({
                        node,
                        parent,
                        home: `${parent}#${position}`,
                        offset: (node.place.from ?? start) - start,
                    }),
                );
            });
        });
        level(...children);
    }

    const sections = (test: Version) =>
        test.sections.map((section, i): Placed => {
            const node = sectionNode(section, i, names);
            return {
                node,
                parent: '',
                home: node.place.partCode,
                offset: node.place.from ?? 0,
            };
        });
    report(
        { before: testNode(before, names), after: testNode(after, names) },
        false,
    );
    level(sections(before), sections(after));
    return changes
        .sort((a, b) => {
            const i = a.order.findIndex((n, at) => n !== b.order[at]);
            // A part comes before the questions in it.
            return i < 0
                ? a.order.length - b.order.length
                : a.order[i] - (b.order[i] ?? -1);
        })
        .map(({ change }) => change);
}

export type Piece = { kind: 'same' | 'removed' | 'added'; text: string };

/** The longest common subsequence, as pieces of `a` and `b` in order. */
function align(a: string[], b: string[]): Piece[] {
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start])
        start++;
    let [endA, endB] = [a.length, b.length];
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--;
        endB--;
    }
    const pieces: Piece[] = [];
    const add = (kind: Piece['kind'], text: string) => {
        const last = pieces.at(-1);
        if (last?.kind === kind) last.text += text;
        else if (text) pieces.push({ kind, text });
    };
    add('same', a.slice(0, start).join(''));
    const rows = endA - start;
    const columns = endB - start;
    // shortcut: two very long texts with nothing in common show as one replaced block.
    if (rows * columns > 4_000_000) {
        add('removed', a.slice(start, endA).join(''));
        add('added', b.slice(start, endB).join(''));
    } else {
        const width = columns + 1;
        const best = new Uint16Array((rows + 1) * width);
        for (let i = rows - 1; i >= 0; i--)
            for (let j = columns - 1; j >= 0; j--)
                best[i * width + j] =
                    a[start + i] === b[start + j]
                        ? best[(i + 1) * width + j + 1] + 1
                        : Math.max(
                              best[(i + 1) * width + j],
                              best[i * width + j + 1],
                          );
        let [i, j] = [0, 0];
        while (i < rows || j < columns)
            if (i < rows && j < columns && a[start + i] === b[start + j]) {
                add('same', a[start + i]);
                i++;
                j++;
            } else if (
                j >= columns ||
                (i < rows &&
                    best[(i + 1) * width + j] >= best[i * width + j + 1])
            )
                add('removed', a[start + i++]);
            else add('added', b[start + j++]);
    }
    add('same', a.slice(endA).join(''));
    return pieces;
}

const size = (pieces: Piece[], kind: Piece['kind']) =>
    pieces
        .filter((piece) => piece.kind === kind)
        .reduce((sum, { text }) => sum + text.trim().length, 0);

/** Compares line by line, then word by word where lines have changed. */
export function diffText(before: string, after: string): Piece[] {
    const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    const words = (text: string) => text.match(/\s+|[^\s]+/g) ?? [];
    const pieces = align(lines(before), lines(after));
    const result: Piece[] = [];
    for (let i = 0; i < pieces.length; i++) {
        const [piece, next] = [pieces[i], pieces[i + 1]];
        if (piece.kind === 'same' || !next || next.kind === 'same') {
            result.push(piece);
            continue;
        }
        const [old, now] =
            piece.kind === 'removed' ? [piece, next] : [next, piece];
        const fine = align(words(old.text), words(now.text));
        const longer = Math.max(old.text.trim().length, now.text.trim().length);
        // Two sentences that only share small words read better one after the other.
        result.push(...(size(fine, 'same') < longer * 0.3 ? [old, now] : fine));
        i++;
    }
    return result;
}

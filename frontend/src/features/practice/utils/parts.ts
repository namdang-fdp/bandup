import {
    minutesOf,
    type ExamCode,
    type Skill,
} from '@/lib/exam/exam-structure';
import type {
    ReadingReturn,
    TakenPart,
    TestPart,
    TestParts,
} from '../api/attempts';

/** One card: some parts of one test. */
export type Unit = {
    test: TestParts;
    parts: TestPart[];
    /** Every part was handed in. */
    done: boolean;
    /** Only for a single part that has right and wrong answers. */
    score?: { raw: number; max: number };
};

/** "1" of READING_PASSAGE_1. */
export const numberOfPart = (code: string) => Number(code.split('_').at(-1));

export const unitKey = ({ test, parts }: Unit) =>
    [test.testId, ...parts.map(({ sectionId }) => sectionId)].join();

const takenKey = (testId: string, partCode: string) => `${testId} ${partCode}`;

export const takenBy = (taken: TakenPart[]) =>
    new Map(taken.map((part) => [takenKey(part.testId, part.partCode), part]));

function unitOf(
    test: TestParts,
    parts: TestPart[],
    taken: ReturnType<typeof takenBy>,
): Unit {
    const found = parts.map(({ partCode }) =>
        taken.get(takenKey(test.testId, partCode)),
    );
    const [only] = found;
    return {
        test,
        parts,
        done: found.every(Boolean),
        score:
            parts.length === 1 && only?.rawScore != null && only.maxScore
                ? { raw: only.rawScore, max: only.maxScore }
                : undefined,
    };
}

/**
 * The cards of one skill: without a choice one per part, else one per test that has every chosen
 * part. What was done goes last.
 */
export function unitsOf(
    tests: TestParts[],
    skill: Skill,
    chosen: number[],
    taken: ReturnType<typeof takenBy>,
): Unit[] {
    const units = tests.flatMap((test) => {
        const own = test.parts.filter((part) => part.skill === skill);
        if (!chosen.length)
            return own.map((part) => unitOf(test, [part], taken));
        const picked = own.filter(({ partCode }) =>
            chosen.includes(numberOfPart(partCode)),
        );
        return picked.length === chosen.length
            ? [unitOf(test, picked, taken)]
            : [];
    });
    return units.sort((a, b) => Number(a.done) - Number(b.done));
}

export const secondsOf = (
    examCode: ExamCode,
    part: Pick<TestPart, 'durationSeconds' | 'partCode'>,
) => part.durationSeconds ?? minutesOf(examCode, part.partCode) * 60;

const nameless =
    /^(passage|reading passage|part|listening part|task|writing task|bài đọc|bài|phần)?\s*\d*$/i;

/** Null when the part is only numbered. */
export const nameOf = ({ title }: Pick<TestPart, 'title'>) => {
    const name = title?.trim();
    return name && !nameless.test(name) ? name : null;
};

export const matches = (unit: Unit, search: string, type?: string) => {
    const wanted = search.trim().toLowerCase();
    return (
        (!type ||
            unit.parts.some(({ questionTypes }) =>
                questionTypes.some((own) => own === type),
            )) &&
        (!wanted ||
            [unit.test.title, ...unit.parts.map((part) => part.title ?? '')]
                .join('\n')
                .toLowerCase()
                .includes(wanted))
    );
};

/** What it takes to start some parts of one test. */
export type StartUnit = {
    test: { testId: string; title: string; parts: StartPart[] };
    parts: StartPart[];
};
export type StartPart = Pick<
    TestPart,
    'sectionId' | 'partCode' | 'skill' | 'title' | 'durationSeconds'
>;

export type Reason =
    | { kind: 'KNOWN'; known: number; count: number }
    | { kind: 'WEAK'; part: number; right: number; total: number }
    | { kind: 'NEVER'; skill: Skill }
    | { kind: 'LONG_AGO'; skill: Skill; at: string };

/**
 * What to suggest today, the best first: parts done before whose words are known now, the weak
 * parts, then skills never handed in, then the one
 * handed in longest ago. Apart from the first only parts not done yet.
 *
 * @param last when each skill was last handed in, null for never; a skill that is missing is not
 *     known and gives no reason
 */
export function suggestions(
    tests: TestParts[],
    taken: ReturnType<typeof takenBy>,
    weak: { skill: Skill; partCode: string; right: number; total: number }[],
    last: Partial<Record<Skill, string | null>>,
    returns: ReadingReturn[] = [],
): { unit: Unit; reason: Reason }[] {
    const open = (skill: Skill, part?: number) =>
        unitsOf(tests, skill, [], taken).find(
            (unit) =>
                !unit.done &&
                (!part || numberOfPart(unit.parts[0].partCode) === part),
        );
    const skills = Object.keys(last) as Skill[];
    const wanted: { unit?: Unit; reason: Reason }[] = [
        ...returns.map(({ testId, partCode, knownCount, itemCount }) => {
            const test = tests.find((one) => one.testId === testId);
            const part = test?.parts.find((one) => one.partCode === partCode);
            return {
                unit: test && part && unitOf(test, [part], taken),
                reason: {
                    kind: 'KNOWN' as const,
                    known: knownCount,
                    count: itemCount,
                },
            };
        }),
        ...weak.map(({ skill, partCode, right, total }) => ({
            unit: open(skill, numberOfPart(partCode)),
            reason: {
                kind: 'WEAK' as const,
                part: numberOfPart(partCode),
                right,
                total,
            },
        })),
        ...skills
            .filter((skill) => last[skill] === null)
            .map((skill) => ({
                unit: open(skill),
                reason: { kind: 'NEVER' as const, skill },
            })),
        ...skills
            .filter((skill) => last[skill])
            .sort((a, b) => Date.parse(last[a]!) - Date.parse(last[b]!))
            .map((skill) => ({
                unit: open(skill),
                reason: { kind: 'LONG_AGO' as const, skill, at: last[skill]! },
            })),
    ];
    const seen = new Set<string>();
    return wanted.flatMap(({ unit, reason }) => {
        if (!unit || seen.has(unitKey(unit))) return [];
        seen.add(unitKey(unit));
        return [{ unit, reason }];
    });
}

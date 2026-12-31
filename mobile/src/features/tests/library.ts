import type { Skill } from '../../../../frontend/src/lib/exam/exam-structure';
import type { TakenPart, TestPart, TestParts } from './api';

// Like parts.ts and marks.ts of the site, as far as the phone needs them.

/** The skills that can be practised here. Speaking happens in a room of its own. */
export const skills = ['READING', 'LISTENING', 'WRITING'] as const;
export type PracticeSkill = (typeof skills)[number];

/** "1" of READING_PASSAGE_1. */
export const numberOfPart = (code: string) => Number(code.split('_').at(-1));

/** One card of the library: a part of a test, and how it went the last time. */
export type Unit = { test: TestParts; part: TestPart; taken?: TakenPart };

/** The parts of one skill. What was done goes last. */
export function unitsOf(
    tests: TestParts[],
    taken: TakenPart[],
    skill: Skill,
    number: number | null,
): Unit[] {
    const last = new Map(
        taken.map((part) => [`${part.testId} ${part.partCode}`, part]),
    );
    return tests
        .flatMap((test) =>
            test.parts
                .filter(
                    (part) =>
                        part.skill === skill &&
                        (!number || numberOfPart(part.partCode) === number),
                )
                .map((part) => ({
                    test,
                    part,
                    taken: last.get(`${test.testId} ${part.partCode}`),
                })),
        )
        .sort((a, b) => Number(!!a.taken) - Number(!!b.taken));
}

const nameless =
    /^(passage|reading passage|part|listening part|task|writing task|bài đọc|bài|phần)?\s*\d*$/i;

/** Null when the part is only numbered. */
export const nameOf = ({ title }: Pick<TestPart, 'title'>) => {
    const name = title?.trim();
    return name && !nameless.test(name) ? name : null;
};

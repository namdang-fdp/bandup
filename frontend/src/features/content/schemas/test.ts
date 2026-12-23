import { z } from 'zod';
import type { SaveTest } from '../api/tests';

/** The limits of SaveTestRequest in Java, which answers 400 without saying which field is wrong. */
const long = 50_000;
const short = 1000;
const day = 86_400;

const text = (max: number) =>
    z
        .string()
        .max(max)
        // Postgres stores neither NUL nor half a surrogate pair.
        .refine((value) => !/\0|\p{Cs}/u.test(value), 'characters');
const optional = <T extends z.ZodType>(type: T) =>
    type.nullish().transform((value) => value ?? undefined);
const list = <T extends z.ZodType>(item: T, max: number) =>
    optional(z.array(item).max(max));
const seconds = optional(z.int().min(1).max(day));
/** A file cannot carry audio or pictures, and their ids mean nothing in another test. */
const noMedia = optional(z.array(z.unknown()).max(0, 'media')).transform(
    () => undefined,
);

const options = list(
    z.object({ key: text(short), text: optional(text(short)) }),
    12,
);
const question = z.object({
    number: z.int().min(1).max(200),
    prompt: z.object({ text: optional(text(long)), options }),
    answers: list(text(short), 20),
    explanation: optional(
        z.object({ vi: optional(text(long)), en: optional(text(long)) }),
    ),
    media: noMedia,
});
const group = z.object({
    questionType: z.enum([
        'MCQ_SINGLE',
        'MULTI_RESPONSE',
        'TRUE_FALSE_NOT_GIVEN',
        'YES_NO_NOT_GIVEN',
        'MATCHING_HEADINGS',
        'MATCHING_INFORMATION',
        'MATCHING_FEATURES',
        'MATCHING_SENTENCE_ENDINGS',
        'SENTENCE_COMPLETION',
        'COMPLETION',
        'SHORT_ANSWER',
        'DIAGRAM_LABELING',
        'WRITING_TASK1_ACADEMIC',
        'WRITING_TASK1_GENERAL',
        'WRITING_TASK2',
        'SPEAKING_PART1',
        'SPEAKING_PART2',
        'SPEAKING_PART3',
        'WRITING_LETTER',
        'WRITING_ESSAY',
        'SPEAKING_INTERACTION',
        'SPEAKING_SOLUTION',
        'SPEAKING_TOPIC',
    ]),
    instructions: optional(text(long)),
    content: optional(
        z.object({
            text: optional(text(long)),
            options,
            transcript: optional(text(long)),
        }),
    ),
    media: noMedia,
    questions: list(question, 40),
});
const section = z.object({
    partCode: z
        .string()
        .regex(/^(LISTENING|READING|WRITING|SPEAKING)_[A-Z0-9_]{1,40}$/),
    title: optional(text(200)),
    instructions: optional(text(long)),
    durationSeconds: seconds,
    content: optional(
        z.object({
            passage: optional(text(long)),
            transcript: optional(text(long)),
        }),
    ),
    media: noMedia,
    groups: list(group, 20),
});

export const titleSchema = z
    .string()
    .trim()
    .min(1, 'title')
    .max(200, 'title')
    .refine((value) => !/[\x00-\x1f\x7f]|\p{Cs}/u.test(value), 'characters');

export const importSchema: z.ZodType<SaveTest> = z.object({
    examCode: z.enum(['IELTS', 'VSTEP']),
    kind: z.enum(['FULL', 'SKILL', 'PART']),
    title: titleSchema,
    description: optional(text(long)),
    durationSeconds: seconds,
    sourceType: z.enum([
        'OFFICIAL_SAMPLE',
        'BOOK',
        'COMMUNITY',
        'AI_GENERATED',
        'CRAWLED',
    ]),
    sourceRef: optional(text(short)),
    sections: list(section, 20),
});

export type ImportIssue = {
    /** As it reads in the file: `sections[0].groups[1].questionType`. */
    path: string;
    reason:
        | 'missing'
        | 'type'
        | 'value'
        | 'size'
        | 'title'
        | 'media'
        | 'characters';
};

export function toImportIssues(
    error: z.ZodError,
    file: unknown,
): ImportIssue[] {
    return error.issues.map((issue) => {
        const path = issue.path.reduce<string>(
            (all, step) =>
                typeof step === 'number'
                    ? `${all}[${step}]`
                    : `${all}${all && '.'}${String(step)}`,
            '',
        );
        const found = issue.path.reduce<unknown>(
            (value, step) => (value as Record<PropertyKey, unknown>)?.[step],
            file,
        );
        const named = (['title', 'media', 'characters'] as const).find(
            (reason) => reason === issue.message,
        );
        const byCode = {
            invalid_type: 'type',
            too_big: 'size',
            too_small: 'size',
        } as Record<string, ImportIssue['reason']>;
        return {
            path,
            reason:
                found === undefined || found === null
                    ? 'missing'
                    : (named ?? byCode[issue.code] ?? 'value'),
        };
    });
}

import { z } from 'zod';
import type { UpdateLesson } from '../api/lessons';

export const lessonTopics = [
    'IDIOM',
    'DAILY_LIFE',
    'FILM',
    'SCIENCE',
    'GRAMMAR',
] as const satisfies UpdateLesson['topic'][];
export const lessonLevels = [
    'A2',
    'B1',
    'B2',
    'C1',
] as const satisfies UpdateLesson['level'][];

/** The limits of UpdateLessonRequest. */
export const lessonSchema = z.object({
    title: z.string().trim().min(1).max(200),
    topic: z.enum(lessonTopics),
    level: z.enum(lessonLevels),
    sourceName: z.string().trim().min(1).max(200),
    sourceUrl: z
        .string()
        .trim()
        .max(1000)
        .regex(/^https:\/\/\S+$/),
    burnedInCaptions: z.boolean(),
    transcript: z.string().max(20_000),
});
export type LessonForm = z.infer<typeof lessonSchema>;

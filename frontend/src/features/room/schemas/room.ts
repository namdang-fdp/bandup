import { z } from 'zod';

/** Messages are keys below room.validation. */
export const roomSchema = z.object({
    name: z.string().trim().min(1, 'name').max(60, 'nameLong'),
    description: z.string().trim().max(300, 'descriptionLong'),
    privacy: z.enum(['PUBLIC', 'FRIENDS', 'PRIVATE']),
    maxMembers: z.coerce
        .number<string | number>('seats')
        .int('seats')
        .min(2, 'seats')
        .max(50, 'seats'),
});
export type RoomValues = z.output<typeof roomSchema>;

const minutes = (min: number, max: number) =>
    z.coerce
        .number<string | number>('range')
        .int('range')
        .min(min, 'range')
        .max(max, 'range');

export const ranges = {
    focusMinutes: [5, 120],
    shortBreakMinutes: [1, 30],
    longBreakMinutes: [1, 60],
    rounds: [1, 12],
} as const;

export const clockSchema = z.object({
    mode: z.enum(['POMODORO', 'FREE']),
    focusMinutes: minutes(...ranges.focusMinutes),
    shortBreakMinutes: minutes(...ranges.shortBreakMinutes),
    longBreakMinutes: minutes(...ranges.longBreakMinutes),
    rounds: minutes(...ranges.rounds),
    guestsControl: z.boolean(),
});

/** The time is what an input of the type datetime-local holds, in the time zone of the browser. */
export const planSchema = z.object({
    title: z.string().trim().min(1, 'title').max(80, 'titleLong'),
    startsAt: z
        .string()
        .refine((value) => !Number.isNaN(Date.parse(value)), 'time'),
    minutes: minutes(10, 480),
    repeats: z.enum(['NONE', 'DAILY', 'WEEKLY']),
    test: z.object({ id: z.string(), title: z.string() }).nullable(),
});

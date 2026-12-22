import { z } from 'zod';

export const credentials = z.object({
    email: z.email(),
    password: z
        .string()
        .min(8)
        .max(128)
        .refine((value) => value.trim().length > 0),
    name: z.string().trim().min(1).max(128),
});

export const levels = {
    VSTEP: ['B1', 'B2', 'C1'],
    IELTS: Array.from({ length: 17 }, (_, i) => (1 + i / 2).toFixed(1)),
};

export function validGoal(exam: keyof typeof levels | '', level: string) {
    return exam ? levels[exam].includes(level) : !level;
}

export function validZone(zone: string) {
    try {
        new Intl.DateTimeFormat('en', { timeZone: zone });
        return !zone.startsWith('+') && !zone.startsWith('-');
    } catch {
        return false;
    }
}

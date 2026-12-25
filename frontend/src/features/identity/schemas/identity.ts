import { z } from 'zod';
import { handleFormat } from '../utils/handle';

// Messages are keys under identity.validation.
const email = z.email({ error: 'email' });
// Mirrors auth/src/security/password-policy.ts, which has the final say.
const common =
    /^(?:password|qwerty|12345678|letmein|iloveyou|admin|bandup|abc123|welcome|11111111)[\d!@#$]*$/i;
export const passwordRules = {
    length: (value: string) => value.length >= 8,
    uncommon: (value: string) => value.trim().length > 0 && !common.test(value),
};
const newPassword = z
    .string()
    .max(128, { error: 'passwordLong' })
    .refine(passwordRules.length, { error: 'passwordShort' })
    .refine(passwordRules.uncommon, { error: 'passwordCommon' });
const displayName = z
    .string()
    .trim()
    .min(1, { error: 'name' })
    .max(128, { error: 'name' });

export const publicPageSchema = z.object({
    handle: z
        .string()
        .trim()
        .toLowerCase()
        .regex(handleFormat, { error: 'handle' }),
    // One paragraph: a pasted line break becomes a space.
    bio: z
        .string()
        .transform((bio) => bio.replace(/\s+/g, ' ').trim())
        .pipe(z.string().max(160, { error: 'bio' })),
});

export const emailSchema = z.object({ email });
export const loginSchema = z.object({
    email,
    password: z.string().min(1, { error: 'password' }),
});
export const registerSchema = z.object({
    name: displayName,
    email,
    password: newPassword,
});
export const newPasswordSchema = z
    .object({ newPassword, confirm: z.string() })
    .refine((value) => value.newPassword === value.confirm, {
        path: ['confirm'],
        error: 'confirm',
    });

/** What a sensitive change asks for: the password if there is one, a code if 2FA is on. */
export const proofSchema = (needs: { password: boolean; code: boolean }) =>
    z.object({
        password: needs.password
            ? z.string().min(1, { error: 'password' })
            : z.string().optional(),
        code: needs.code
            ? z.string().trim().min(6, { error: 'code' })
            : z.string().optional(),
    });
export const codeSchema = z.object({
    code: z.string().trim().min(6, { error: 'code' }),
});

/** An administrator's action: their own code and, for a reset, the user's address. */
export const securityActionSchema = (needsEmail: boolean) =>
    codeSchema.extend({
        reason: z
            .string()
            .trim()
            .min(1, { error: 'reason' })
            .max(200, { error: 'reason' }),
        email: needsEmail ? email : z.string(),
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

export const profileSchema = z
    .object({
        name: displayName,
        exam: z.enum(['', 'VSTEP', 'IELTS']),
        level: z.string(),
        date: z.string(),
        zone: z.string().refine(validZone, { error: 'zone' }),
        explanation: z.string(),
    })
    .refine(({ exam, level }) => validGoal(exam, level), {
        path: ['level'],
        error: 'level',
    });
export type ProfileValues = z.infer<typeof profileSchema>;

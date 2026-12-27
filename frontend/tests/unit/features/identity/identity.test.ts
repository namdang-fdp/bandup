import { expect, it } from 'vitest';
import {
    newPasswordSchema,
    proofSchema,
    registerSchema,
    validGoal,
    validZone,
} from '@/features/identity/schemas/identity';
import { fromIsoDate, toIsoDate } from '@/lib/dates';
import { describeDevice } from '@/features/identity/utils/device';
import { describeProviders } from '@/features/identity/utils/providers';
import { toUpdate, toValues } from '@/features/identity/utils/profile';
import messages from '../../../../messages/vi.json';

it('allows an empty goal and rejects mismatched or incomplete goals', () => {
    expect(validGoal('', '')).toBe(true);
    expect(validGoal('VSTEP', 'B2')).toBe(true);
    expect(validGoal('IELTS', '6.5')).toBe(true);
    for (const level of ['B2', '6.2', '9.5', ''])
        expect(validGoal('IELTS', level)).toBe(false);
    expect(validGoal('', 'B2')).toBe(false);
});
it('names each problem of a registration with a message that exists', () => {
    const draft = {
        name: 'Demo',
        email: 'test@example.test',
        password: 'example-only',
    };
    expect(registerSchema.safeParse(draft).success).toBe(true);
    for (const [change, problem] of [
        [{ name: '  ' }, 'name'],
        [{ email: 'missing' }, 'email'],
        [{ password: 'short' }, 'passwordShort'],
        [{ password: 'Password123' }, 'passwordCommon'],
        [{ password: '        ' }, 'passwordCommon'],
        [{ password: 'x'.repeat(129) }, 'passwordLong'],
    ] as const) {
        const { error } = registerSchema.safeParse({ ...draft, ...change });
        expect(error?.issues[0].message).toBe(problem);
        expect(messages.identity.validation).toHaveProperty(problem);
    }
});
it('compares the repeated password', () => {
    const values = { newPassword: 'example-only', confirm: 'example-onlx' };
    expect(newPasswordSchema.safeParse(values).error?.issues[0]).toMatchObject({
        path: ['confirm'],
        message: 'confirm',
    });
});
it('asks only for the proof the account has', () => {
    const blank = { password: '', code: '' };
    const check = (password: boolean, code: boolean) =>
        proofSchema({ password, code }).safeParse(blank).success;
    expect(check(false, false)).toBe(true);
    expect(check(true, false)).toBe(false);
    expect(check(false, true)).toBe(false);
});
it('accepts the default timezone and rejects unsupported zones', () => {
    expect(validZone('Asia/Ho_Chi_Minh')).toBe(true);
    expect(validZone('Mars/City')).toBe(false);
});
it('keeps every profile field through the form', () => {
    const profile = {
        displayName: 'Demo',
        targetExam: 'VSTEP' as const,
        targetLevel: 'B2',
        examDate: '2027-01-05',
        timezone: 'Asia/Tokyo',
        explanationLocale: 'en',
    };
    const readOnly = {
        joinedAt: '2026-12-24T00:00:00Z',
        avatarUrl: null,
        coverUrl: null,
        bio: null,
        handle: null,
        handleChangeableAt: null,
        visible: false,
        onboarding: [],
    };
    expect(
        toUpdate(toValues({ ...profile, ...readOnly, uiLocale: 'vi' })),
    ).toEqual(profile);
    expect(
        toUpdate(
            toValues({
                ...profile,
                ...readOnly,
                uiLocale: null,
                targetExam: null,
                targetLevel: null,
                examDate: null,
            }),
        ),
    ).toMatchObject({ targetExam: null, targetLevel: null, examDate: null });
});
it('reads an exam date as a local day', () => {
    expect(fromIsoDate('')).toBeUndefined();
    expect(fromIsoDate('2027-01-05')?.getDate()).toBe(5);
    expect(toIsoDate(fromIsoDate('2027-01-05')!)).toBe('2027-01-05');
});
it.each([
    [
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
        { browser: 'Chrome', system: 'Linux', mobile: false },
    ],
    [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
        { browser: 'Edge', system: 'Windows', mobile: false },
    ],
    [
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        { browser: 'Safari', system: 'iPhone', mobile: true },
    ],
    [null, { browser: undefined, system: undefined, mobile: false }],
])('names the device behind %s', (userAgent, expected) => {
    expect(describeDevice(userAgent)).toEqual(expected);
});
it('shows known providers once and skips the rest', () => {
    expect(
        describeProviders(['github', 'credential', 'google', 'github']).map(
            ({ id }) => id,
        ),
    ).toEqual(['google', 'github']);
});

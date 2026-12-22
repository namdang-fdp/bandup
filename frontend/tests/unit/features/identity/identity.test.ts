import { expect, it } from 'vitest';
import {
    credentials,
    validGoal,
    validZone,
} from '@/features/identity/schemas/identity';

it('allows an empty goal and rejects mismatched or incomplete goals', () => {
    expect(validGoal('', '')).toBe(true);
    expect(validGoal('VSTEP', 'B2')).toBe(true);
    expect(validGoal('IELTS', '6.5')).toBe(true);
    for (const level of ['B2', '6.2', '9.5', ''])
        expect(validGoal('IELTS', level)).toBe(false);
    expect(validGoal('', 'B2')).toBe(false);
});
it('requires a display name, valid email and password for registration', () => {
    const draft = {
        name: 'Demo',
        email: 'test@example.test',
        password: 'example-only',
    };
    expect(credentials.safeParse(draft).success).toBe(true);
    for (const value of [
        { name: '  ' },
        { email: 'missing' },
        { password: 'short' },
        { password: '        ' },
    ]) {
        expect(credentials.safeParse({ ...draft, ...value }).success).toBe(
            false,
        );
    }
});
it('accepts the default timezone and rejects unsupported zones', () => {
    expect(validZone('Asia/Ho_Chi_Minh')).toBe(true);
    expect(validZone('Mars/City')).toBe(false);
});

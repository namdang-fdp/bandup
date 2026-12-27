import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import en from '../../../messages/en.json';
import vi from '../../../messages/vi.json';

/** Every key with the parameters its text uses. */
function shape(messages: object, prefix = ''): string[] {
    return Object.entries(messages).flatMap(([key, value]) =>
        typeof value === 'string'
            ? `${prefix}${key} ${(value.match(/\{\w+(?=[,}])/g) ?? []).sort()}`
            : shape(value, `${prefix}${key}.`),
    );
}

it('has the same keys and parameters in both languages', () => {
    expect(shape(en).sort()).toEqual(shape(vi).sort());
});

it('translates every error code Spring can return', () => {
    const root = new URL('../../../../backend/src/main/java/', import.meta.url);
    const codes = readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('Error.java'))
        .flatMap((file) =>
            [
                ...readFileSync(new URL(file, root), 'utf8').matchAll(
                    /^ {4}([A-Z_]+)\(HttpStatus/gm,
                ),
            ].map(([, code]) => code),
        );
    expect(codes).toContain('INVALID_PROFILE');
    expect(Object.keys(vi.errors)).toEqual(expect.arrayContaining(codes));
});

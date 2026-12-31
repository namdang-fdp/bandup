import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { satisfies } from 'semver';
import { expect, test } from 'vitest';

const modules = path.resolve(import.meta.dirname, '../node_modules');
const read = (file: string) =>
    JSON.parse(readFileSync(path.join(modules, file), 'utf8'));

/** Bun installs the newest version of a package that others only ask for, and then the APK may not build. */
test('native packages have the versions this Expo SDK is made for', () => {
    const wanted: Record<string, string> = read(
        'expo/bundledNativeModules.json',
    );
    const wrong = Object.entries(wanted)
        .filter(
            ([name]) =>
                /^(expo|react-native)/.test(name) &&
                existsSync(path.join(modules, name)),
        )
        .map(([name, range]) => ({
            name,
            range,
            version: read(`${name}/package.json`).version as string,
        }))
        .filter(({ version, range }) => !satisfies(version, range));
    expect(wrong).toEqual([]);
});

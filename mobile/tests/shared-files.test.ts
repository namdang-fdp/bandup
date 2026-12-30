import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { shared } from '../shared-files';

const site = path.resolve(import.meta.dirname, '../../frontend/src');
const packages = ['zod'];

/** What a file needs when it runs. Types are gone by then. */
const imports = (text: string) =>
    [
        ...text.matchAll(
            /^(?:import|export)\s+(?!type\b)(?:[^'";]*\bfrom\s+)?['"]([^'"]+)['"]/gm,
        ),
    ].map(([, from]) => from);

function check(file: string, seen: Set<string>) {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    // Comments may mention them.
    const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code, file).not.toMatch(
        /\b(window|document|localStorage|sessionStorage|navigator|location)\s*[.?[]/,
    );
    // Not in Hermes, see src/lib/engine.ts.
    expect(code, file).not.toMatch(
        /\bIntl\.(Segmenter|DisplayNames|ListFormat|RelativeTimeFormat)\b/,
    );
    for (const from of imports(text)) {
        if (packages.includes(from)) continue;
        expect(from, `${file} imports ${from}`).toMatch(/^\./);
        check(`${path.resolve(path.dirname(file), from)}.ts`, seen);
    }
}

test.each(shared)('%s runs without the site', (name) => {
    const file = path.join(site, `${name}.ts`);
    expect(existsSync(file), 'moved or renamed on the site').toBe(true);
    check(file, new Set());
});

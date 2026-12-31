/** Writes src/theme/colors.ts from the design tokens: React Native knows no oklch. */
import { readFileSync, writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';

const at = (path: string) => new URL(path, import.meta.url).pathname;
const css = readFileSync(at('../../design/system/tokens.css'), 'utf8');

function hex(value: string) {
    const [l, c, h, alpha = 1] = value.match(/[\d.]+/g)!.map(Number);
    const a = c * Math.cos((h * Math.PI) / 180);
    const b = c * Math.sin((h * Math.PI) / 180);
    const [x, y, z] = [
        l + 0.3963377774 * a + 0.2158037573 * b,
        l - 0.1055613458 * a - 0.0638541728 * b,
        l - 0.0894841775 * a - 1.291485548 * b,
    ].map((part) => part ** 3);
    return [
        4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
        -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
        -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
    ]
        .map((part) =>
            part <= 0.0031308
                ? 12.92 * part
                : 1.055 * part ** (1 / 2.4) - 0.055,
        )
        .concat(alpha === 1 ? [] : [alpha])
        .map((part) =>
            Math.round(Math.min(1, Math.max(0, part)) * 255)
                .toString(16)
                .padStart(2, '0'),
        )
        .reduce((text, part) => text + part, '#');
}

function palette(selector: string, base: Record<string, string> = {}) {
    const block = css.slice(css.indexOf(selector)).split('\n}')[0];
    const colors: Record<string, string> = { ...base };
    for (const [, name, value] of block.matchAll(
        /--([\w-]+):\s*(oklch\([^)]*\)|var\([^)]*\));/g,
    )) {
        const key = name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
        const from = value.match(/^var\(--([\w-]+)\)/)?.[1];
        colors[key] = from
            ? colors[from.replace(/-(\w)/g, (_, l) => l.toUpperCase())]
            : hex(value);
    }
    return colors;
}

const light = palette(':root, [data-theme="light"]');
const exam = palette('[data-theme="exam"]', light);
const target = at('../src/theme/colors.ts');
const text = `// Generated from design/system/tokens.css by \`bun run theme\`.
export const colors = ${JSON.stringify(light)} as const;

/** The exam room: calm and neutral. */
export const examColors: Record<keyof typeof colors, string> = ${JSON.stringify(exam)};
`;
writeFileSync(
    target,
    await format(text, { ...(await resolveConfig(target)), filepath: target }),
);

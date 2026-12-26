import { z } from 'zod';

export type ImportIssue = {
    /** As it reads in the file: `sections[0].groups[1].questionType`. */
    path: string;
    reason:
        | 'missing'
        | 'type'
        | 'value'
        | 'size'
        | 'title'
        | 'media'
        | 'characters';
};

export function toImportIssues(
    error: z.ZodError,
    file: unknown,
): ImportIssue[] {
    return error.issues.map((issue) => {
        const path = issue.path.reduce<string>(
            (all, step) =>
                typeof step === 'number'
                    ? `${all}[${step}]`
                    : `${all}${all && '.'}${String(step)}`,
            '',
        );
        const found = issue.path.reduce<unknown>(
            (value, step) => (value as Record<PropertyKey, unknown>)?.[step],
            file,
        );
        const named = (['title', 'media', 'characters'] as const).find(
            (reason) => reason === issue.message,
        );
        const byCode = {
            invalid_type: 'type',
            too_big: 'size',
            too_small: 'size',
        } as Record<string, ImportIssue['reason']>;
        return {
            path,
            reason:
                found === undefined || found === null
                    ? 'missing'
                    : (named ?? byCode[issue.code] ?? 'value'),
        };
    });
}

/**
 * Why an answer cannot be used. `prompt`: it is the prompt itself. `none`: no JSON in it. `cut`:
 * the JSON has no end. `broken`: it has one, but is not valid.
 */
export type Refusal = 'prompt' | 'none' | 'cut' | 'broken' | ImportIssue[];
export type Answer<T> = { value: T } | { refusal: Refusal };

/** Checks what a file or an answer holds. */
export function check<T>(schema: z.ZodType<T>, content: unknown): Answer<T> {
    const result = schema.safeParse(content);
    return result.success
        ? { value: result.data }
        : { refusal: toImportIssues(result.error, content) };
}

/** Finds the JSON in what an AI answered: words around it and code fences do not matter. */
export function findAnswer<T>(
    text: string,
    {
        schema,
        promptEnd,
        key,
    }: {
        schema: z.ZodType<T>;
        /** The last line of the prompt. */
        promptEnd: string;
        /** An object with this field is the answer, even if something in it is wrong. */
        key: string;
    },
): Answer<T> {
    // Whoever copies a whole chat copies the prompt too, and that has a JSON object of its own.
    const answer = text.split(promptEnd).at(-1)!;
    if (answer !== text && !answer.trim()) return { refusal: 'prompt' };
    const start = /\{\s*["}]/g;
    let refusal: Refusal = 'none';
    for (let found; (found = start.exec(answer));) {
        const end = endOf(answer, found.index);
        if (typeof end === 'string') return { refusal: end };
        start.lastIndex = end;
        try {
            const content = JSON.parse(answer.slice(found.index, end));
            const result = check(schema, content);
            if ('value' in result || key in content) return result;
            // Perhaps an example before the real one.
            refusal = result.refusal;
        } catch {
            refusal = 'broken';
        }
    }
    return { refusal };
}

/** Where the object that opens at `start` ends, or why it has no end. */
function endOf(text: string, start: number): number | 'cut' | 'broken' {
    let depth = 0;
    let quoted = false;
    for (let i = start; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '\\') i++;
            else if (c === '"') quoted = false;
        } else if (c === '"') quoted = true;
        else if (c === '{' || c === '[') depth++;
        else if ((c === '}' || c === ']') && --depth === 0) return i + 1;
    }
    // Closed on the page but not for us: a quotation mark inside a text was not escaped.
    return quoted && /\}[\s`]*$/.test(text) ? 'broken' : 'cut';
}

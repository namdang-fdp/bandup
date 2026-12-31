type Texts = { [key: string]: string | object };

const isGroup = (value: unknown): value is Texts =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Both, group by group. Changes neither. */
export function merge(first: Texts, second: Texts): Texts {
    const all = { ...first };
    for (const [key, value] of Object.entries(second)) {
        const known = all[key];
        all[key] =
            isGroup(known) && isGroup(value) ? merge(known, value) : value;
    }
    return all;
}

/**
 * The named part of the messages, in the same shape. `room` is everything below it, `room.*` only
 * the texts directly under it, without its groups.
 */
export function pick(messages: object, names: readonly string[]): Texts {
    let picked: Texts = {};
    for (const name of names) {
        const flat = name.endsWith('.*');
        const path = (flat ? name.slice(0, -2) : name).split('.');
        let value: unknown = messages;
        for (const key of path) value = isGroup(value) ? value[key] : undefined;
        if (value === undefined) throw new Error(`There is no text ${name}`);
        if (flat && isGroup(value))
            value = Object.fromEntries(
                Object.entries(value).filter(([, text]) => !isGroup(text)),
            );
        picked = merge(
            picked,
            path.reduceRight<Texts>(
                (inner, key) => ({ [key]: inner }),
                value as Texts,
            ),
        );
    }
    return picked;
}

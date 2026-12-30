import { useState } from 'react';
import type { z } from 'zod';

/** Text boxes checked by a schema whose messages are translation keys. */
export function useForm<Schema extends z.ZodType<object, object>>(
    schema: Schema,
    initial: z.input<Schema>,
) {
    type Values = z.input<Schema>;
    type Name = keyof Values & string;
    const [values, setValues] = useState(initial);
    const [errors, setErrors] = useState<Partial<Record<Name, string>>>({});
    const check = (next: Values) => {
        const found: Partial<Record<Name, string>> = {};
        for (const { path, message } of schema.safeParse(next).error?.issues ??
            [])
            found[path[0] as Name] ??= message;
        return found;
    };
    return {
        values,
        errors,
        set<N extends Name>(name: N, value: Values[N]) {
            const next = { ...values, [name]: value };
            setValues(next);
            // Once something is refused, it is checked with every letter.
            if (errors[name])
                setErrors({ ...errors, [name]: check(next)[name] });
        },
        submit: (send: (values: z.output<Schema>) => unknown) => () => {
            const { success, data } = schema.safeParse(values);
            setErrors(success ? {} : check(values));
            if (success) send(data);
        },
        reset: (next: Values) => {
            setValues(next);
            setErrors({});
        },
    };
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { MorphPhase } from '@/components/ui/morph-button';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { sessionKey } from '@/providers/query-client';

/**
 * A mutation against the auth service. It never runs twice at once, waits out a rate limit, and
 * keeps nothing in the cache afterwards because the values are passwords and codes.
 */
export function useAuthAction<Values = void, Result = unknown>(
    mutationFn: (values: Values) => Promise<Result>,
    options: {
        onSuccess?: (result: Result, values: Values) => unknown;
        /** Return true when the error is dealt with and needs no message. */
        onError?: (error: unknown) => boolean | void;
        /** Shown when the service refuses the credentials. */
        refused?: string;
    } = {},
) {
    const t = useTranslations('identity');
    const describe = useErrorMessage();
    const queries = useQueryClient();
    const mutation = useMutation({
        mutationFn,
        gcTime: 0,
        meta: { keepsSession: true },
    });
    const [message, setMessage] = useState('');
    const [limited, setLimited] = useState(false);
    const locked = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    async function run(values: Values) {
        if (locked.current) return;
        locked.current = true;
        setMessage('');
        try {
            const result = await mutation.mutateAsync(values);
            await options.onSuccess?.(result, values);
            locked.current = false;
        } catch (error) {
            const status = error instanceof ApiError ? error.status : undefined;
            if (status === 429) {
                setLimited(true);
                timer.current = setTimeout(
                    () => {
                        setLimited(false);
                        locked.current = false;
                    },
                    ((error as ApiError).retryAfter ?? 60) * 1000,
                );
            } else locked.current = false;
            // A refused password does not mean the session ended. Ask Spring.
            if (status === 401)
                void queries.invalidateQueries({ queryKey: sessionKey });
            if (options.onError?.(error)) return;
            setMessage(
                status === 401
                    ? (options.refused ?? t('invalidProof'))
                    : describe(error),
            );
        }
    }

    const phase: MorphPhase = mutation.isPending
        ? 'busy'
        : mutation.isSuccess
          ? 'done'
          : 'idle';
    return {
        run,
        phase,
        message,
        /** True while a rate limit lasts. */
        limited,
        reset() {
            mutation.reset();
            setMessage('');
        },
    };
}

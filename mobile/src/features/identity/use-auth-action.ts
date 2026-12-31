import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import { useErrorMessage } from '~/lib/api/use-error-message';

/**
 * A call to the auth service. It never runs twice at once and waits out a rate limit. What it sends
 * is a password or a code, so nothing of it is kept.
 */
export function useAuthAction<Values, Result>(
    action: (values: Values) => Promise<Result>,
    onSuccess: (result: Result, values: Values) => void,
    /** Shown when the service refuses the credentials. */
    refused?: string,
) {
    const t = useTranslations('identity');
    const describe = useErrorMessage();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [wrong, setWrong] = useState(false);
    const [limited, setLimited] = useState(false);
    const locked = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    async function run(values: Values) {
        if (locked.current) return;
        locked.current = true;
        setBusy(true);
        setMessage('');
        setWrong(false);
        try {
            onSuccess(await action(values), values);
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
            setWrong(status === 401);
            setMessage(
                status === 401
                    ? (refused ?? t('invalidProof'))
                    : describe(error),
            );
        } finally {
            setBusy(false);
        }
    }
    return { run, busy, message, wrong, limited };
}

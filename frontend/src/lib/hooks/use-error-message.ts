import { useTranslations } from 'next-intl';
import { ApiError } from '@/lib/api/errors';

/** Text to show for a failure. Unknown codes never reach the user. */
export function useErrorMessage() {
    const t = useTranslations('errors');
    return (error: unknown) => {
        const code = error instanceof ApiError ? error.code : 'UNKNOWN';
        const key = t.has(code as 'UNKNOWN') ? (code as 'UNKNOWN') : 'UNKNOWN';
        const seconds =
            error instanceof ApiError ? error.retryAfter : undefined;
        // A limit for a whole day can take a quarter of an hour.
        if (code === 'RATE_LIMITED' && seconds !== undefined && seconds >= 60)
            return t('RATE_LIMITED_MINUTES', {
                minutes: Math.ceil(seconds / 60),
            });
        // Auth limits count per minute, so that is the longest wait.
        return t(key, { seconds: seconds ?? 60 });
    };
}

import { useTranslations } from 'use-intl';
import { ApiError } from '../../../../frontend/src/lib/api/errors';

/** Text to show for a failure, like the site does. Unknown codes never reach the learner. */
export function useErrorMessage() {
    const t = useTranslations('errors');
    return (error: unknown) => {
        const code = error instanceof ApiError ? error.code : 'UNKNOWN';
        const key = t.has(code as 'UNKNOWN') ? (code as 'UNKNOWN') : 'UNKNOWN';
        const seconds =
            error instanceof ApiError ? error.retryAfter : undefined;
        if (code === 'RATE_LIMITED' && seconds !== undefined && seconds >= 60)
            return t('RATE_LIMITED_MINUTES', {
                minutes: Math.ceil(seconds / 60),
            });
        return t(key, { seconds: seconds ?? 60 });
    };
}

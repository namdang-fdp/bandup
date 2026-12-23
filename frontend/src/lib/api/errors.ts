/** One shape for failures from Spring, the auth service and the network. */
export class ApiError extends Error {
    name = 'ApiError';

    constructor(
        /** Null when no response arrived. */
        readonly status: number | null,
        /** Stable code to translate as errors.<code>. */
        readonly code: string,
        readonly details?: unknown,
        /** Seconds to wait after a 429. */
        readonly retryAfter?: number,
    ) {
        super(code);
    }
}

const codeByStatus: Record<number, string> = {
    400: 'INVALID_REQUEST',
    401: 'UNAUTHORIZED',
    403: 'FORBIDDEN',
    404: 'NOT_FOUND',
    502: 'SERVICE_UNAVAILABLE',
    503: 'SERVICE_UNAVAILABLE',
    504: 'SERVICE_UNAVAILABLE',
};

type ErrorBody = {
    error?: string | { code?: string; details?: unknown };
    code?: string;
};

/**
 * Spring answers {error: {code}}, the auth gateway {error: "CODE"}, Better Auth {code}, and a
 * proxy may answer HTML.
 */
export function toApiError(
    status: number | null,
    body?: unknown,
    retryAfter?: string | null,
) {
    if (status === null) return new ApiError(null, 'NETWORK_ERROR');
    const { error, code } = (
        body && typeof body === 'object' ? body : {}
    ) as ErrorBody;
    if (status === 429) {
        // Better Auth sends a header, Spring a detail.
        const details = typeof error === 'object' ? error?.details : undefined;
        const seconds = Number(
            retryAfter ??
                (details as { retryAfterSeconds?: number } | undefined)
                    ?.retryAfterSeconds,
        );
        return new ApiError(
            429,
            'RATE_LIMITED',
            undefined,
            seconds > 0 ? seconds : undefined,
        );
    }
    const fallback = codeByStatus[status] ?? 'UNKNOWN';
    if (error && typeof error === 'object') {
        return new ApiError(status, error.code ?? fallback, error.details);
    }
    // The gateway uses REQUEST_REJECTED for every refusal, so the status says more.
    const known = error === 'REQUEST_REJECTED' ? undefined : error;
    return new ApiError(status, known || code || fallback);
}

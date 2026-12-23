import { expect, it } from 'vitest';
import { toApiError } from '@/lib/api/errors';

it.each([
    [
        'Spring envelope',
        400,
        { success: false, error: { code: 'INVALID_PROFILE', message: 'x' } },
        'INVALID_PROFILE',
    ],
    [
        'auth gateway outage',
        503,
        { error: 'AUTH_UNAVAILABLE' },
        'AUTH_UNAVAILABLE',
    ],
    ['auth gateway 401', 401, { error: 'REQUEST_REJECTED' }, 'UNAUTHORIZED'],
    ['auth gateway 403', 403, { error: 'REQUEST_REJECTED' }, 'FORBIDDEN'],
    [
        'Better Auth',
        401,
        { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'x' },
        'INVALID_EMAIL_OR_PASSWORD',
    ],
    ['HTML from a proxy', 502, '<html></html>', 'SERVICE_UNAVAILABLE'],
    ['empty 503', 503, '', 'SERVICE_UNAVAILABLE'],
    ['bare 400', 400, undefined, 'INVALID_REQUEST'],
    ['bare 404', 404, null, 'NOT_FOUND'],
    ['unknown status', 418, undefined, 'UNKNOWN'],
    ['no response', null, undefined, 'NETWORK_ERROR'],
])('reads the code from %s', (_, status, body, code) => {
    expect(toApiError(status, body)).toMatchObject({ status, code });
});

it('keeps the field a business error points at', () => {
    const error = toApiError(400, {
        error: { code: 'INVALID_PROFILE', details: { field: 'examDate' } },
    });
    expect(error.details).toEqual({ field: 'examDate' });
});

it('reads how long a limited client must wait', () => {
    expect(toApiError(429, { message: 'x' }, '37')).toMatchObject({
        code: 'RATE_LIMITED',
        retryAfter: 37,
    });
    const spring = {
        error: { code: 'RATE_LIMITED', details: { retryAfterSeconds: 3 } },
    };
    expect(toApiError(429, spring).retryAfter).toBe(3);
    expect(toApiError(429, '', null).retryAfter).toBeUndefined();
    expect(toApiError(429, '', 'soon').retryAfter).toBeUndefined();
});

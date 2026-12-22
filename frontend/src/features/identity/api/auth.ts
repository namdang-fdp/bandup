import { toApiError } from '@/lib/api/errors';

export type Overview = {
    providers: string[];
    twoFactor: boolean;
    sessions: {
        id: string;
        current: boolean;
        userAgent: string | null;
        createdAt: string;
        expiresAt: string;
    }[];
};
type Result = {
    success?: boolean;
    twoFactorRequired?: boolean;
    url?: string;
    uri?: string;
    backupCodes?: string[];
};

export async function auth<T = Result>(
    path: string,
    body: object = {},
): Promise<T> {
    const response = await fetch('/api/auth/' + path, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept-Language': document.documentElement.lang,
        },
        body: JSON.stringify(body),
        cache: 'no-store',
    }).catch(() => {
        throw toApiError(null);
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result)
        throw toApiError(
            response.ok ? 503 : response.status,
            result,
            response.headers.get('x-retry-after') ??
                response.headers.get('retry-after'),
        );
    return result;
}
export async function social(provider: string, link = false) {
    const result = await auth(link ? 'link-social' : 'sign-in/social', {
        provider: provider.toLowerCase(),
    });
    if (!result.url || new URL(result.url).protocol !== 'https:')
        throw toApiError(400);
    window.location.assign(result.url);
}

export function consumeResetToken() {
    const token = location.hash.slice(1);
    if (location.hash)
        history.replaceState(history.state, '', location.pathname);
    return token;
}

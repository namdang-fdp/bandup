import { ApiError, toApiError } from '../../../../frontend/src/lib/api/errors';
import type { Jar } from './cookies';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Value = string | number | boolean;
/** A list asks for the same name once per value: status=A&status=B. */
type Query = Record<string, Value | readonly Value[] | null | undefined>;
export type RequestOptions = {
    query?: Query;
    body?: unknown;
    signal?: AbortSignal;
    timeoutMs?: number;
};
/** The part of `expo/fetch` that is used, so tests need no phone. */
export type Fetch = (
    url: string,
    init: {
        method: string;
        headers: Record<string, string>;
        body?: string | Uint8Array<ArrayBuffer>;
        credentials: 'omit';
        redirect: 'manual';
        signal: AbortSignal;
    },
) => Promise<{
    status: number;
    headers: { get(name: string): string | null };
    text(): Promise<string>;
}>;

const api = '/api/v1';
const auth = '/api/auth';

function search(query: Query = {}) {
    const text = Object.entries(query)
        .flatMap(([name, value]) =>
            [value ?? []]
                .flat()
                .map(
                    (one) =>
                        `${encodeURIComponent(name)}=${encodeURIComponent(String(one))}`,
                ),
        )
        .join('&');
    return text && `?${text}`;
}

/**
 * Talks to our own server the way a browser on the site does: the same Origin, cookies and CSRF
 * token. Android's cookie store stays out of it and redirects are not followed, so a cookie only
 * ever goes to `origin`.
 */
export function createHttp({
    origin,
    jar,
    fetch,
    userAgent,
    locale,
    onSessionEnd,
    onDate,
}: {
    origin: string;
    jar: Jar;
    fetch: Fetch;
    userAgent: string;
    /** Mails are written in the language of the app. */
    locale: () => string;
    /** The server no longer knows the session. */
    onSessionEnd: () => void;
    /** What time it is for the server, with every answer that says so. */
    onDate?: (date: string) => void;
}) {
    async function send(
        method: Method,
        path: string,
        { query, body, signal, timeoutMs = 20_000 }: RequestOptions = {},
        csrf?: string,
    ) {
        const abort = new AbortController();
        const cancel = () => abort.abort();
        if (signal?.aborted) cancel();
        signal?.addEventListener('abort', cancel);
        const timer = setTimeout(cancel, timeoutMs);
        const { era } = jar;
        const cookies = [jar.header(), `NEXT_LOCALE=${locale()}`]
            .filter(Boolean)
            .join('; ');
        try {
            const response = await fetch(origin + path + search(query), {
                method,
                credentials: 'omit',
                redirect: 'manual',
                signal: abort.signal,
                headers: {
                    Accept: 'application/json',
                    'Accept-Language': locale(),
                    'User-Agent': userAgent,
                    Cookie: cookies,
                    ...(method !== 'GET' && { Origin: origin }),
                    ...(body !== undefined && {
                        'Content-Type':
                            body instanceof Uint8Array
                                ? 'audio/wav'
                                : 'application/json',
                    }),
                    ...(csrf && { 'X-XSRF-TOKEN': csrf }),
                },
                ...(body !== undefined && {
                    body:
                        body instanceof Uint8Array
                            ? (body as Uint8Array<ArrayBuffer>)
                            : JSON.stringify(body),
                }),
            });
            const date = response.headers.get('date');
            if (date) onDate?.(date);
            await jar.receive(response.headers.get('set-cookie'), era);
            const text = await response.text();
            let data: unknown;
            try {
                data = text ? JSON.parse(text) : undefined;
            } catch {
                // A proxy may answer HTML.
            }
            if (response.status >= 200 && response.status < 300) return data;
            throw toApiError(
                // The API never redirects, so whatever did is in the way.
                response.status < 400 ? 503 : response.status,
                data,
                response.headers.get('x-retry-after') ??
                    response.headers.get('retry-after'),
            );
        } catch (error) {
            if (error instanceof ApiError || signal?.aborted) throw error;
            throw new ApiError(null, 'NETWORK_ERROR');
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener('abort', cancel);
        }
    }

    /** Like `send`, and notices when the server no longer knows the session. */
    async function ask(...request: Parameters<typeof send>) {
        const { era } = jar;
        const signedIn = jar.hasSession();
        try {
            return await send(...request);
        } catch (error) {
            // Whoever signed in since then has a session of their own.
            const mine = era === jar.era || !jar.hasSession();
            if (
                signedIn &&
                mine &&
                error instanceof ApiError &&
                error.status === 401
            ) {
                await jar.endSession();
                onSessionEnd();
            }
            throw error;
        }
    }

    async function spring<T>(
        method: Method,
        path: string,
        options?: RequestOptions,
    ) {
        if (method === 'GET')
            return (await ask(method, api + path, options)) as T;
        // Only a GET hands out a token, and it is forgotten when the app closes.
        if (!jar.csrf()) await ask('GET', `${api}/auth/me`).catch(() => {});
        const token = jar.csrf();
        try {
            return (await ask(method, api + path, options, token)) as T;
        } catch (error) {
            // Another answer replaced the token on the way. Refused before anything happened.
            if (
                !(error instanceof ApiError) ||
                error.status !== 403 ||
                jar.csrf() === token
            )
                throw error;
            return (await ask(method, api + path, options, jar.csrf())) as T;
        }
    }

    return {
        /** Spring, which wraps every answer in {data}. */
        get: <T>(path: string, options?: RequestOptions) =>
            spring<{ data: T }>('GET', path, options).then(({ data }) => data),
        /** A page of a list, with how many there are. */
        list: <T>(path: string, query: Query, signal?: AbortSignal) =>
            spring<{ data: T[]; meta: { total: number } }>('GET', path, {
                query,
                signal,
            }),
        write: <T = void>(
            method: Exclude<Method, 'GET'>,
            path: string,
            body?: unknown,
            options?: RequestOptions,
        ) =>
            spring<{ data: T } | undefined>(method, path, {
                ...options,
                body,
            }).then((answer) => answer?.data as T),
        /** The auth service, which has no envelope and wants no CSRF token. */
        auth: <T = unknown>(path: string, body: object = {}) =>
            send('POST', auth + path, { body }) as Promise<T>,
    };
}
export type Http = ReturnType<typeof createHttp>;

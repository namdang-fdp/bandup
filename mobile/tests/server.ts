import { createJar, type CookieStorage } from '~/lib/api/cookies';
import { createHttp, type Fetch } from '~/lib/api/http';

export const origin = 'https://bandup.example';
export const session = '__Secure-bandup.session_token';

export type Call = {
    url: string;
    method: string;
    headers: Record<string, string>;
    body?: string;
    cookies: string[];
};
export type Answer = {
    status?: number;
    body?: unknown;
    /** Joined with commas, as `fetch` hands them over. */
    cookies?: string[];
    headers?: Record<string, string>;
};

export function memory(text: string | null = null) {
    const storage = {
        text,
        read: async () => storage.text,
        write: async (next: string) => void (storage.text = next),
        remove: async () => void (storage.text = null),
    };
    return storage satisfies CookieStorage & { text: string | null };
}

/** The client against a server that is a function. */
export function connect(
    handle: (call: Call) => Answer | Promise<Answer>,
    storage = memory(),
) {
    const calls: Call[] = [];
    const jar = createJar(storage);
    const ended = { count: 0 };
    const dates: string[] = [];
    const fetch: Fetch = async (url, init) => {
        if (init.credentials !== 'omit' || init.redirect !== 'manual')
            throw new Error('Android would send or follow by itself');
        const call: Call = {
            url,
            method: init.method,
            headers: init.headers,
            body: init.body as string,
            cookies: init.headers.Cookie.split('; '),
        };
        calls.push(call);
        const { status = 200, body, cookies, headers } = await handle(call);
        return {
            status,
            headers: {
                get: (name) =>
                    name === 'set-cookie'
                        ? (cookies?.join(', ') ?? null)
                        : (headers?.[name] ?? null),
            },
            text: async () => (body === undefined ? '' : JSON.stringify(body)),
        };
    };
    const http = createHttp({
        origin,
        jar,
        fetch,
        userAgent: 'test',
        locale: () => 'vi',
        onSessionEnd: () => ended.count++,
        onDate: (date) => dates.push(date),
    });
    return { http, jar, calls, storage, ended, dates };
}

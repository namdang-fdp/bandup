/** The cookies of our own server. Android's cookie store is never used, see http.ts. */
export type Cookie = {
    name: string;
    value: string;
    /** Milliseconds since 1970, or null when it ends with the app. */
    expires: number | null;
};

/**
 * One cookie of a `Set-Cookie` header. Null for anything malformed or meant for more hosts than the
 * one that sent it.
 */
function parseCookie(line: string, now: number): Cookie | null {
    const [pair, ...attributes] = line.split(';');
    const equals = pair.indexOf('=');
    if (equals < 1) return null;
    const name = pair.slice(0, equals).trim();
    const value = pair.slice(equals + 1).trim();
    if (!/^[\w!#$%&'*+.^`|~-]+$/.test(name) || /[\s;,]/.test(value))
        return null;
    let expires: number | null = null;
    let maxAge: number | null = null;
    for (const attribute of attributes) {
        const [key, ...rest] = attribute.split('=');
        const text = rest.join('=').trim();
        switch (key.trim().toLowerCase()) {
            case 'domain':
                return null;
            case 'max-age':
                if (/^-?\d+$/.test(text)) maxAge = Number(text);
                break;
            case 'expires': {
                const time = Date.parse(text);
                if (!Number.isNaN(time)) expires = time;
            }
        }
    }
    // Max-Age wins over Expires.
    if (maxAge !== null) expires = maxAge > 0 ? now + maxAge * 1000 : 0;
    return { name, value, expires };
}

/** `fetch` joins several `Set-Cookie` headers with commas, and a date holds a comma too. */
export const parseSetCookie = (header: string | null, now = Date.now()) =>
    (header ?? '')
        .split(/,(?=\s*[\w!#$%&'*+.^`|~-]+=)/)
        .map((line) => parseCookie(line, now))
        .filter((cookie) => cookie !== null);

const csrfName = 'XSRF-TOKEN';
export const isSession = (name: string) =>
    /^(__Secure-)?bandup\.session_token$/.test(name);

export type CookieStorage = {
    read(): Promise<string | null>;
    write(text: string): Promise<void>;
    remove(): Promise<void>;
};

/** Everything the server set, kept over restarts except the CSRF token. */
export function createJar(storage: CookieStorage) {
    const cookies = new Map<string, Cookie>();
    /** Counts sign-ins and sign-outs. An answer from before the last one may set nothing. */
    let era = 0;
    let saved = Promise.resolve();

    const alive = ({ expires }: Cookie) =>
        expires === null || expires > Date.now();
    const kept = () =>
        [...cookies.values()].filter(
            (cookie) => cookie.name !== csrfName && alive(cookie),
        );
    /** One write after the other, or an older one could land last. */
    function save() {
        saved = saved
            .then(() => {
                const list = kept();
                return list.length
                    ? storage.write(JSON.stringify(list))
                    : storage.remove();
            })
            // It still works until the app closes. Then the learner signs in again.
            .catch(() => {});
        return saved;
    }
    const get = (name: string) => {
        const cookie = cookies.get(name);
        return cookie && alive(cookie) ? cookie.value : undefined;
    };
    const hasSession = () =>
        [...cookies.values()].some(
            (cookie) => isSession(cookie.name) && alive(cookie),
        );

    return {
        async load() {
            try {
                const list: unknown = JSON.parse(
                    (await storage.read()) ?? '[]',
                );
                if (!Array.isArray(list)) return;
                for (const cookie of list as Cookie[])
                    if (
                        typeof cookie?.name === 'string' &&
                        typeof cookie.value === 'string' &&
                        !cookies.has(cookie.name)
                    )
                        cookies.set(cookie.name, cookie);
            } catch {
                // Unreadable, for example after a restore on another phone: signed out.
                await storage.remove().catch(() => {});
            }
        },
        get era() {
            return era;
        },
        hasSession,
        csrf: () => get(csrfName),
        header: () =>
            [...cookies.values()]
                .filter(alive)
                .map(({ name, value }) => `${name}=${value}`)
                .join('; '),
        /** Takes over what an answer set. `sentIn` is the era in which its request left. */
        async receive(header: string | null, sentIn: number) {
            const received = parseSetCookie(header);
            if (!received.length || sentIn !== era) return;
            const before = JSON.stringify(kept());
            const session = hasSession();
            for (const cookie of received)
                if (alive(cookie)) cookies.set(cookie.name, cookie);
                else cookies.delete(cookie.name);
            if (session !== hasSession()) era++;
            if (JSON.stringify(kept()) !== before) await save();
        },
        /** Forgets the session. What recognises this phone stays, or every sign-in would send a warning mail. */
        async endSession() {
            era++;
            for (const name of [...cookies.keys()])
                if (isSession(name) || name === csrfName) cookies.delete(name);
            await save();
        },
    };
}
export type Jar = ReturnType<typeof createJar>;

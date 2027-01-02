import { describe, expect, it } from 'vitest';
import { connect, origin, session, type Call } from './server';

const signIn = { cookies: [`${session}=one; Path=/; Max-Age=2592000`] };
const refused = (code: string) => ({ error: { code } });

describe('requests', () => {
    it('sends a recording as it is', async () => {
        const { http, calls } = connect(() => ({ body: { data: {} } }));
        const wav = Uint8Array.of(82, 73, 70, 70);
        await http.write(
            'POST',
            '/listening/clips/a/sentences/0/shadowing',
            wav,
        );
        const { body, headers } = calls.at(-1)!;
        expect(headers['Content-Type']).toBe('audio/wav');
        expect(body).toBe(wav);
    });
    it('sends the origin, the session once and the CSRF pair on a write', async () => {
        const { http, calls } = connect(({ url }) =>
            url.includes('sign-in')
                ? signIn
                : url.endsWith('/auth/me')
                  ? { body: { data: {} }, cookies: ['XSRF-TOKEN=t1; Path=/'] }
                  : { body: { data: { ok: true } } },
        );
        await http.auth('/sign-in/email', { email: 'a@example.test' });
        expect(calls[0].headers.Origin).toBe(origin);
        expect(await http.write('PUT', '/profile/ui-locale', {})).toEqual({
            ok: true,
        });
        // The token had to be fetched first.
        expect(calls.map(({ method, url }) => method + url)).toEqual([
            `POST${origin}/api/auth/sign-in/email`,
            `GET${origin}/api/v1/auth/me`,
            `PUT${origin}/api/v1/profile/ui-locale`,
        ]);
        const { headers, cookies } = calls[2];
        expect(headers).toMatchObject({ Origin: origin, 'X-XSRF-TOKEN': 't1' });
        expect(cookies.toSorted()).toEqual([
            'NEXT_LOCALE=vi',
            'XSRF-TOKEN=t1',
            `${session}=one`,
        ]);
    });
    it('sends no origin and no token on a read', async () => {
        const { http, calls } = connect(() => ({ body: { data: 1 } }));
        await http.get('/decks', { query: { page: 0, topic: undefined } });
        expect(calls[0].url).toBe(`${origin}/api/v1/decks?page=0`);
        expect(calls[0].headers).not.toHaveProperty('Origin');
        expect(calls[0].headers).not.toHaveProperty('X-XSRF-TOKEN');
    });
    it('repeats the name of a filter that has several values', async () => {
        const { http, calls } = connect(() => ({
            body: { data: [], meta: { total: 0 } },
        }));
        await http.list('/attempts', { status: ['A', 'B'], page: 0 });
        expect(calls[0].url).toBe(
            `${origin}/api/v1/attempts?status=A&status=B&page=0`,
        );
    });
    it('passes the time of the server on, also with a refusal', async () => {
        const date = 'Wed, 30 Dec 2026 08:00:00 GMT';
        const { http, dates } = connect(() => ({
            status: 409,
            body: refused('ATTEMPT_EXPIRED'),
            headers: { date },
        }));
        await expect(http.get('/attempts/1')).rejects.toThrow();
        expect(dates).toEqual([date]);
    });
    it('tries a write again when the token was replaced on the way', async () => {
        const writes: Call[] = [];
        const { http } = connect((call) => {
            if (call.method === 'GET')
                return { body: {}, cookies: ['XSRF-TOKEN=t1; Path=/'] };
            writes.push(call);
            return writes.length === 1
                ? {
                      status: 403,
                      body: refused('FORBIDDEN'),
                      cookies: ['XSRF-TOKEN=t2; Path=/'],
                  }
                : { body: { data: 'done' } };
        });
        expect(await http.write('POST', '/decks', {})).toBe('done');
        expect(writes.map(({ headers }) => headers['X-XSRF-TOKEN'])).toEqual([
            't1',
            't2',
        ]);
    });
    it('does not try again when the server really refuses', async () => {
        const { http, calls } = connect(({ method }) =>
            method === 'GET'
                ? { body: {}, cookies: ['XSRF-TOKEN=t1; Path=/'] }
                : { status: 403, body: refused('FORBIDDEN') },
        );
        await expect(http.write('POST', '/decks', {})).rejects.toMatchObject({
            status: 403,
        });
        expect(calls).toHaveLength(2);
    });
    it('treats a redirect as a failure and does not follow it', async () => {
        const { http, calls } = connect(() => ({
            status: 302,
            headers: { location: 'https://elsewhere.example' },
        }));
        await expect(http.get('/profile')).rejects.toMatchObject({
            code: 'SERVICE_UNAVAILABLE',
        });
        expect(calls).toHaveLength(1);
    });
    it('says so when there is no connection', async () => {
        const { http, ended } = connect(() => {
            throw new Error('offline');
        });
        await expect(http.get('/profile')).rejects.toMatchObject({
            status: null,
            code: 'NETWORK_ERROR',
        });
        expect(ended.count).toBe(0);
    });
});

describe('the end of a session', () => {
    it('forgets it when the server does', async () => {
        const { http, jar, storage, ended } = connect(({ url }) =>
            url.includes('sign-in')
                ? signIn
                : { status: 401, body: refused('UNAUTHORIZED') },
        );
        await http.auth('/sign-in/email');
        await expect(http.get('/decks')).rejects.toMatchObject({ status: 401 });
        expect(ended.count).toBe(1);
        expect(jar.hasSession()).toBe(false);
        expect(storage.text).toBeNull();
    });
    it('notices it too when the answer deletes the cookie', async () => {
        const { http, ended } = connect(({ url }) =>
            url.includes('sign-in')
                ? signIn
                : { status: 401, cookies: [`${session}=; Max-Age=0`] },
        );
        await http.auth('/sign-in/email');
        await expect(http.get('/decks')).rejects.toMatchObject({ status: 401 });
        expect(ended.count).toBe(1);
    });
    it('keeps the session when a password is refused', async () => {
        const { http, jar, ended } = connect(({ url }) =>
            url.includes('sign-in') ? signIn : { status: 401 },
        );
        await http.auth('/sign-in/email');
        await expect(http.auth('/manage/password')).rejects.toMatchObject({
            status: 401,
        });
        expect(jar.hasSession()).toBe(true);
        expect(ended.count).toBe(0);
    });
    it('does not end a newer session because of an old request', async () => {
        let answer = () => {};
        let sessions = 0;
        const { http, jar, ended } = connect(({ url }) => {
            if (url.includes('sign-in'))
                return { cookies: [`${session}=${++sessions}; Max-Age=60`] };
            return new Promise((resolve) => {
                answer = () => resolve({ status: 401 });
            });
        });
        await http.auth('/sign-in/email');
        const old = http.get('/decks').catch(() => {});
        await jar.endSession();
        await http.auth('/sign-in/email');
        answer();
        await old;
        expect(jar.hasSession()).toBe(true);
        expect(ended.count).toBe(0);
    });
});

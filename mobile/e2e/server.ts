/**
 * Stands in for the server in the emulator run. It is stricter than the real one: whatever a browser
 * on the site would not send is noted, and the run fails at the end. See report().
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
    createServer,
    type IncomingMessage,
    type ServerResponse,
} from 'node:http';
import { recording } from './listening';
import { live } from './live';
import { room } from './room';
import { routes, type Answer } from './routes';
import { file } from './tests';

const port = Number(process.env.PORT ?? 4010);
const origin = `http://localhost:${port}`;
const elsewhere = `http://localhost:${port + 1}`;
export const account = {
    email: 'lan@example.com',
    password: 'mat-khau-cua-lan',
};
const sessionName = 'bandup.session_token';

const portrait = readFileSync(
    new URL('../../frontend/public/speaking/examiner.webp', import.meta.url),
);
const violations: string[] = [];
const seen: Record<string, number> = {};
const count = (what: string) => (seen[what] = (seen[what] ?? 0) + 1);

/** The value the app has to send, and the one before it while answers are still on their way. */
let session: { value: string; before?: string; until?: number } | null = null;
/** Every token that was handed out: answers can overtake each other, and Spring keeps no list. */
const tokens = new Set<string>();
let offline = false;
let redirected = false;

const cookiesOf = (request: IncomingMessage) =>
    (request.headers.cookie ?? '')
        .split('; ')
        .filter(Boolean)
        .map((pair) => {
            const equals = pair.indexOf('=');
            return [pair.slice(0, equals), pair.slice(equals + 1)];
        });

function sessionCookie(value: string, days = 30) {
    return `${sessionName}=${value}; Max-Age=${days * 86_400}; Path=/; Expires=${new Date(Date.now() + days * 86_400_000).toUTCString()}; HttpOnly; SameSite=Lax`;
}

async function answer(request: IncomingMessage): Promise<Answer> {
    const { method = 'GET', headers } = request;
    const { pathname: path, searchParams } = new URL(request.url!, origin);
    const where = `${method} ${path}`;
    const wrong = (what: string) => {
        violations.push(`${where}: ${what}`);
        return { status: 403, body: { error: 'REQUEST_REJECTED' } };
    };
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    const sound = headers['content-type'] === 'audio/wav';
    const text = sound ? '' : bytes.toString();

    const cookies = cookiesOf(request);
    const names = cookies.map(([name]) => name);
    if (new Set(names).size !== names.length)
        return wrong(`a cookie twice: ${names}`);
    const cookie = new Map(cookies as [string, string][]);
    if (!/^(vi|en)$/.test(cookie.get('NEXT_LOCALE') ?? ''))
        return wrong('no language for the mails');
    if (!/Android/.test(headers['user-agent'] ?? ''))
        return wrong('no name for the list of devices');
    if (method !== 'GET' && headers.origin !== origin)
        return wrong(`Origin is ${headers.origin}`);
    if (text && headers['content-type'] !== 'application/json')
        return wrong(`Content-Type is ${headers['content-type']}`);
    const body = sound ? bytes : text ? JSON.parse(text) : undefined;

    const sent = cookie.get(sessionName);
    const known =
        !!session &&
        (sent === session.value ||
            (sent === session.before && Date.now() < session.until!));
    if (sent && session && !known) return wrong('a session cookie of before');
    if (sent && !session) return wrong('a session cookie after signing out');

    if (path === '/api/auth/sign-in/email') {
        if (sent) return wrong('signs in with a session');
        if (
            body.email !== account.email ||
            body.password !== account.password
        ) {
            count('refused sign-in');
            return { status: 401, body: { code: 'INVALID_EMAIL_OR_PASSWORD' } };
        }
        if (seen['sign-in'] && !cookie.has('bandup.device'))
            return wrong('forgot that it knows this phone');
        count('sign-in');
        session = { value: randomUUID() };
        return {
            body: { success: true },
            cookies: [
                sessionCookie(session.value),
                'bandup.device=phone.signature; Max-Age=31536000; Path=/; HttpOnly',
                'bandup.pending=; Max-Age=0; Path=/',
            ],
        };
    }
    if (path === '/api/auth/sign-out') {
        if (!known) return wrong('signs out without a session');
        count('sign-out');
        session = null;
        tokens.clear();
        return {
            body: { success: true },
            cookies: [sessionCookie('', 0)],
        };
    }
    if (!path.startsWith('/api/v1/')) return wrong('no such address');

    const set: string[] = [];
    if (method === 'GET') {
        // Like Spring: whoever comes without a token is given one.
        if (!tokens.has(cookie.get('XSRF-TOKEN') ?? '')) {
            const csrf = randomUUID();
            tokens.add(csrf);
            count('token');
            set.push(`XSRF-TOKEN=${csrf}; Path=/; SameSite=Lax`);
        }
    } else if (
        !tokens.has(cookie.get('XSRF-TOKEN') ?? '') ||
        headers['x-xsrf-token'] !== cookie.get('XSRF-TOKEN')
    ) {
        return wrong('CSRF token missing or wrong');
    }
    if (!known)
        return { status: 401, body: { error: { code: 'UNAUTHORIZED' } } };

    if (path === '/api/v1/auth/me' || path === '/api/v1/profile') {
        // Renewed now and then. The app has to send the new one from here on.
        if (method === 'GET' && (seen.renewed ?? 0) < 1) {
            count('renewed');
            session = {
                value: randomUUID(),
                before: session!.value,
                until: Date.now() + 5000,
            };
            set.push(sessionCookie(session.value));
        }
        if (!redirected) {
            // Something in the way, such as a sign-in page of a hotel. The app must not follow.
            redirected = true;
            count('redirect');
            return {
                status: 302,
                headers: { Location: `${elsewhere}/leak` },
                cookies: set,
            };
        }
    }
    const route = routes(method, path.slice('/api/v1'.length), {
        body,
        query: searchParams,
        note: count,
        wrong,
    });
    if (!route) return wrong('no such address');
    if (method !== 'GET') count('write');
    return { ...route, cookies: [...set, ...(route.cookies ?? [])] };
}

function reply(
    response: ServerResponse,
    { status = 200, body, cookies = [], headers = {} }: Answer,
) {
    response.writeHead(status, {
        'Content-Type': 'application/json',
        ...headers,
        ...(cookies.length && { 'Set-Cookie': cookies }),
    });
    response.end(body === undefined ? '' : JSON.stringify(body));
}

/** Stands in for the store of recordings, which belongs to somebody else and must see no cookie. */
function media(
    request: IncomingMessage,
    response: ServerResponse,
    file: Buffer,
) {
    if (request.headers.cookie)
        violations.push(
            `${request.url}: sent cookies to the store of recordings`,
        );
    count('recording asked for');
    const [, from] = request.headers.range?.match(/^bytes=(\d+)-/) ?? [];
    const start = Number(from ?? 0);
    response.writeHead(from ? 206 : 200, {
        'Content-Type': 'audio/wav',
        'Accept-Ranges': 'bytes',
        'Content-Length': file.length - start,
        ...(from && {
            'Content-Range': `bytes ${start}-${file.length - 1}/${file.length}`,
        }),
    });
    response.end(file.subarray(start));
}

/** Stands in for the store of files, which belongs to somebody else and must see no cookie. */
function sendFile(request: IncomingMessage, response: ServerResponse) {
    const found = file(request.url!.split('/').at(-1)!);
    if (request.headers.cookie)
        violations.push(`${request.url}: sent cookies to the store of files`);
    if (!found) return void response.writeHead(404).end();
    count('file of a test');
    const { type, bytes } = found;
    const from = request.headers.range?.match(/^bytes=(\d+)-/)?.[1];
    const start = Number(from ?? 0);
    response.writeHead(from ? 206 : 200, {
        'Content-Type': type,
        'Accept-Ranges': 'bytes',
        'Content-Length': bytes.length - start,
        ...(from && {
            'Content-Range': `bytes ${start}-${bytes.length - 1}/${bytes.length}`,
        }),
    });
    response.end(bytes.subarray(start));
}

/** What went wrong, and what has to have happened for the run to prove anything. */
function report() {
    const expected = (process.env.EXPECTED ?? '').split(',').filter(Boolean);
    const missing = expected.filter((what: string) => !seen[what]);
    return {
        ok: !violations.length && !missing.length,
        violations,
        missing,
        seen,
    };
}

const server = createServer(async (request, response) => {
    // The controls of the run itself, never used by the app.
    if (request.url === '/__report') return reply(response, { body: report() });
    if (request.url === '/__call' || request.url === '/__hang-up') {
        // Somebody calls the phone.
        const what = request.url === '/__call' ? 'call' : 'cancel';
        execFileSync('adb', ['emu', 'gsm', what, '5550199']);
        return reply(response, {});
    }
    if (request.url === '/__offline' || request.url === '/__online') {
        offline = request.url === '/__offline';
        return reply(response, {});
    }
    if (offline) return void request.socket.destroy();
    if (request.url === '/media/examiner.webp') {
        response.writeHead(200, { 'Content-Type': 'image/webp' });
        return void response.end(portrait);
    }
    if (request.url === '/media/library.wav')
        return media(request, response, recording());
    if (request.url?.startsWith('/files/')) return sendFile(request, response);
    try {
        const result = await answer(request);
        // Never a cookie or a password.
        console.log(
            request.method,
            request.url,
            result.drop ? 'dropped' : (result.status ?? 200),
        );
        if (result.drop) return void request.socket.destroy();
        reply(response, result);
    } catch (error) {
        violations.push(`${request.method} ${request.url}: ${error}`);
        reply(response, { status: 500 });
    }
});
room(server, origin, count, (what) => violations.push(`room: ${what}`));
live(server, {
    origin,
    elsewhere,
    isSignedIn: (cookies) =>
        !!session && cookies.includes(`${sessionName}=${session.value}`),
    note: count,
    wrong: (what) => violations.push(`socket: ${what}`),
});
server.listen(port);

createServer((request, response) => {
    violations.push(
        `followed a redirect to another server${request.headers.cookie ? ', with cookies' : ''}`,
    );
    reply(response, {});
}).listen(port + 1);

console.log(`Listening on ${origin}`);

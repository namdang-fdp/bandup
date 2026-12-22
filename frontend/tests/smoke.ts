// Requests every page of the built standalone server.
// Run after `bun run build`, or set SMOKE_URL to test a running server.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { dirname } from 'node:path';

const root = dirname(import.meta.dirname);

type Check = {
    path: string;
    status: number;
    headers?: Record<string, string>;
    contains?: string[];
};

const routes = readdirSync(`${root}/src/app`, { recursive: true })
    .map((file) => `/${file}`)
    .filter((file) => file.endsWith('/page.tsx') && !file.includes('/_'))
    .map(
        (file) =>
            file
                .slice(0, -'/page.tsx'.length)
                .replace('[skill]', 'reading')
                .replace(/\[\w+\]/g, 'x') || '/',
    );

// Off until BAND-19 can verify roles.
const disabled = [
    '/admin',
    '/admin/dashboard',
    '/admin/users',
    '/admin/blog',
    '/admin/flashcard',
    '/admin/room',
    '/admin/dictation',
];

const checks: Check[] = [
    ...routes.map((path) => ({ path, status: 200 })),
    {
        path: '/payment/success?plan=SmokePlan&reference=SMOKE-42',
        status: 200,
        contains: ['SmokePlan', 'SMOKE-42'],
    },
    ...disabled.flatMap((path) => [
        { path, status: 404 },
        { path, status: 404, headers: { RSC: '1' } },
    ]),
];

async function freePort() {
    const server = createServer();
    await new Promise<void>((resolve) =>
        server.listen(0, '127.0.0.1', resolve),
    );
    const { port } = server.address() as AddressInfo;
    await new Promise((resolve) => server.close(resolve));
    return port;
}

async function waitUntilReady(base: string) {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
        try {
            await fetch(base, { signal: AbortSignal.timeout(2_000) });
            return;
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 200));
        }
    }
    throw new Error(`${base} did not start within 30 s`);
}

async function run(
    base: string,
    { path, status, headers, contains = [] }: Check,
) {
    const label = `${path} ${headers ? JSON.stringify(headers) : ''}`.trim();
    try {
        const response = await fetch(base + path, {
            headers,
            signal: AbortSignal.timeout(20_000),
        });
        const body = await response.text();
        if (response.status !== status) {
            return `${label}: expected ${status}, got ${response.status}`;
        }
        const missing = contains.filter((text) => !body.includes(text));
        return missing.length && `${label}: missing ${missing.join(', ')}`;
    } catch (error) {
        return `${label}: ${error}`;
    }
}

let base = process.env.SMOKE_URL;
let server: ReturnType<typeof spawn> | undefined;
if (!base) {
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    server = spawn('bun', [`${root}/.next/standalone/server.js`], {
        env: { ...process.env, PORT: String(port), HOSTNAME: '127.0.0.1' },
        stdio: ['ignore', 'ignore', 'inherit'],
    });
}

try {
    await waitUntilReady(base);
    const url = base;
    const results = await Promise.all(checks.map((check) => run(url, check)));
    const failures = results.filter(Boolean);
    if (routes.length <= 30)
        failures.push(`only ${routes.length} routes found`);
    failures.forEach((failure) => console.error(`FAIL ${failure}`));
    console.log(`${checks.length - failures.length}/${checks.length} passed`);
    process.exitCode = failures.length ? 1 : 0;
} finally {
    server?.kill();
}

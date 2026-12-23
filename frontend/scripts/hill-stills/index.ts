// Takes the pictures of the stair hill for the home page: `bun scripts/hill-stills`.
// Run it after changing anything in src/features/town/hill. Needs Chrome (or set CHROME) and the network for the font.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const here = import.meta.dirname;
const root = join(here, '../..');
const script = execFileSync(
    'bun',
    ['build', join(here, 'page.ts'), '--target=browser'],
    { encoding: 'utf8', maxBuffer: 2 ** 26 },
);
const logo = readFileSync(join(root, 'public/bandup-logo.svg'), 'base64');
const html =
    '<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&display=block"><script type="module" src="/page.js"></script>';
const server = createServer(({ url }, response) => {
    const isScript = url === '/page.js';
    response.setHeader(
        'content-type',
        isScript ? 'text/javascript' : 'text/html',
    );
    response.end(isScript ? script : html);
});
await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
const { port: pagePort } = server.address() as AddressInfo;

const profile = mkdtempSync(join(tmpdir(), 'hill-stills-'));
const chrome = spawn(
    process.env.CHROME ?? 'google-chrome-stable',
    [
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${profile}`,
        '--no-first-run',
        '--ignore-gpu-blocklist',
        '--enable-gpu',
        'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
);

try {
    const port = await new Promise<string>((resolve, reject) => {
        let log = '';
        chrome.on('error', reject);
        chrome.on('exit', () => reject(new Error(`Chrome stopped: ${log}`)));
        chrome.stderr.on('data', (text) => {
            log += text;
            const found = log.match(/ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];
            if (found) resolve(found);
        });
    });
    const tabs: { type: string; webSocketDebuggerUrl: string }[] = await (
        await fetch(`http://127.0.0.1:${port}/json`)
    ).json();
    const tab = new WebSocket(
        tabs.find(({ type }) => type === 'page')!.webSocketDebuggerUrl,
    );
    await new Promise((resolve) => (tab.onopen = resolve));
    let id = 0;
    const send = <T>(method: string, params: object) =>
        new Promise<T>((resolve) => {
            const mine = ++id;
            const hear = ({ data }: MessageEvent) => {
                const message = JSON.parse(data);
                if (message.id !== mine) return;
                tab.removeEventListener('message', hear);
                resolve(message.result);
            };
            tab.addEventListener('message', hear);
            tab.send(JSON.stringify({ id: mine, method, params }));
        });
    type Answer = {
        result: { value?: unknown };
        exceptionDetails?: { exception?: { description?: string } };
    };
    const run = async (expression: string) => {
        const { result, exceptionDetails } = await send<Answer>(
            'Runtime.evaluate',
            { expression, awaitPromise: true, returnByValue: true },
        );
        if (exceptionDetails)
            throw new Error(exceptionDetails.exception?.description);
        return result.value;
    };
    const save = async (file: string, expression: string) => {
        const url = String(await run(expression));
        const bytes = Buffer.from(url.split(',')[1], 'base64');
        writeFileSync(join(root, 'public/landing', file), bytes);
        console.log(file, `${Math.round(bytes.length / 1024)} KB`);
    };

    await send('Page.navigate', { url: `http://127.0.0.1:${pagePort}` });
    for (let i = 0; !(await run('!!window.share')); i++) {
        if (i > 100) throw new Error('The page did not start');
        await sleep(100);
    }

    const sizes = { wide: [1440, 900, 1.25], tall: [390, 844, 2] };
    for (const [name, size] of Object.entries(sizes)) {
        for (let i = 0; i < 4; i++)
            await save(
                `hill-${i}-${name}.webp`,
                `picture(${JSON.stringify(size)}, { p: ${i / 3} })`,
            );
        await save(
            `hill-end-${name}.webp`,
            `picture(${JSON.stringify(size)}, { p: 0, evening: true })`,
        );
    }
    const mark = `data:image/svg+xml;base64,${logo}`;
    await save(
        'share.jpg',
        `share(['VSTEP,', 'lên từng bậc'], ${JSON.stringify(mark)})`,
    );
} finally {
    chrome.removeAllListeners('exit');
    const gone = new Promise((resolve) => chrome.once('exit', resolve));
    chrome.kill();
    await gone;
    server.close();
    rmSync(profile, { recursive: true, force: true });
}

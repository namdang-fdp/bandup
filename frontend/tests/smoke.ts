// Requests every page of the built standalone server.
// Run after `bun run build`, or set SMOKE_URL to test a running server.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { dirname } from 'node:path';
import en from '../messages/en.json';
import vi from '../messages/vi.json';
import { site } from '../src/config/site';

const root = dirname(import.meta.dirname);

type Check = {
    path: string;
    status: number;
    contains?: string[];
    excludes?: string[];
    locale?: string;
    signedIn?: boolean;
};

const routes = readdirSync(`${root}/src/app`, { recursive: true })
    .map((file) => `/${file}`)
    .filter((file) => file.endsWith('/page.tsx') && !file.includes('/_'))
    .map(
        (file) =>
            file
                .slice(0, -'/page.tsx'.length)
                // Route groups are not part of the URL.
                .replace(/\/\([^)]+\)/g, '')
                .replace(/\[[^\]]+\]/g, 'x') || '/',
    );

// The 3D code is large: only the pages that draw it may ask for it.
const chunks = `${root}/.next/static/chunks`;
const threeChunks = process.env.SMOKE_URL
    ? []
    : readdirSync(chunks).filter(
          (file) =>
              file.endsWith('.js') &&
              readFileSync(`${chunks}/${file}`, 'utf8').includes(
                  'WebGLRenderer',
              ),
      );

// Tiptap belongs to the page where articles are written.
const editorChunks = process.env.SMOKE_URL
    ? []
    : readdirSync(chunks).filter(
          (file) =>
              file.endsWith('.js') &&
              readFileSync(`${chunks}/${file}`, 'utf8').includes(
                  'ProseMirror-selectednode',
              ),
      );

/** Of features that no visitor sees: their texts do not belong in public pages. */
const foreign = [vi, en].flatMap(({ admin, content, notifications, room }) => [
    admin.overview.title,
    content.mine.title,
    notifications.empty,
    room.toast.saved.text,
]);

const hostile = '</script><script>alert(1)</script>';
const summary = {
    id: '00000000-0000-7000-8000-000000000001',
    slug: 'khung-bon-doan',
    title: `Khung bốn đoạn ${hostile}`,
    excerpt: 'Mở thư, trả lời từng ý, hỏi lại, kết thư.',
    cover: {
        id: 'c1',
        url: '/api/v1/blog/images/c1',
        width: 1600,
        height: 838,
    },
    authorName: 'An',
    tags: [{ name: 'Writing', slug: 'writing' }],
    readingMinutes: 4,
    publishedAt: '2026-12-20T03:00:00Z',
    updatedAt: '2026-12-20T03:00:00Z',
    featured: false,
    reactionCount: 2,
    commentCount: 1,
};
const article = {
    summary,
    content: {
        type: 'doc',
        content: ['Mở thư', 'Kết thư'].flatMap((words) => [
            {
                type: 'heading',
                attrs: { level: 2 },
                content: [{ type: 'text', text: words }],
            },
            {
                type: 'paragraph',
                content: [
                    {
                        type: 'text',
                        text: `Đọc được khi tắt script ${hostile}`,
                        marks: [
                            {
                                type: 'link',
                                attrs: { href: 'javascript:alert(1)' },
                            },
                        ],
                    },
                ],
            },
        ]),
    },
    pictures: [],
    viewCount: 7,
    reactions: { like: 1, insightful: 1 },
    related: [],
};
/** What Spring answers here. Anything else is 404, as for an article that is not public. */
const answers: Record<string, unknown> = {
    '/posts': [summary],
    '/posts/khung-bon-doan': article,
    '/posts/ten-cu': article,
    '/tags': [{ id: 't1', name: 'Writing', slug: 'writing', posts: 1 }],
    '/sitemap': [{ slug: summary.slug, updatedAt: summary.updatedAt }],
};
/** Only for our own server: another one has its own Spring. */
const blog: Check[] = process.env.SMOKE_URL
    ? []
    : [
          {
              path: '/blog',
              status: 200,
              contains: [
                  'href="/blog/khung-bon-doan"',
                  'href="/blog?tag=writing"',
                  // Texts of the home page stay on the server, so these are their own.
                  `>${vi.blog.signIn}</a>`,
                  '<link rel="canonical" href="https://bandup.dorriss.com/blog"/>',
              ],
              excludes: [hostile, ...editorChunks],
          },
          {
              path: '/blog/khung-bon-doan',
              status: 200,
              contains: [
                  // All of it is in the first answer.
                  '<h2 id="muc-ket-thu"',
                  'Đọc được khi tắt script',
                  'href="#muc-mo-thu"',
                  '<script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting"',
                  `<meta property="og:image" content="${site.url}/api/v1/blog/images/c1"/>`,
                  `<link rel="canonical" href="${site.url}/blog/khung-bon-doan"/>`,
                  `<meta name="description" content="${summary.excerpt}"/>`,
              ],
              excludes: [hostile, 'href="javascript', ...editorChunks],
          },
          {
              // The newest articles come with the home page itself.
              path: '/',
              status: 200,
              contains: [
                  'class="sign" href="/blog"',
                  'href="/blog/khung-bon-doan"',
                  vi.landing.blog.title,
              ],
              excludes: [hostile],
          },
          { path: '/blog/ten-cu', status: 308 },
          { path: '/blog/bai-nhap', status: 404 },
          {
              path: '/sitemap.xml',
              status: 200,
              contains: [`<loc>${site.url}/blog/khung-bon-doan</loc>`],
          },
      ];

const checks: Check[] = [
    ...blog,
    {
        path: '/robots.txt',
        status: 200,
        contains: [`Sitemap: ${site.url}/sitemap.xml`],
    },
    ...routes
        .filter((path) => !path.startsWith('/blog'))
        .map((path) => ({
            path,
            status: /^\/(home|journey|welcome|account|ideas|placement|friends|achievements|league|admin|my|practice|attempts|decks|dictation|listening|mock-exams|progress|review|rooms|speaking|u)\b/.test(
                path,
            )
                ? 307
                : 200,
        })),
    {
        path: '/',
        status: 200,
        contains: [
            '<html lang="vi"',
            vi.landing.climb.name,
            vi.landing.words.lead,
            `<title>${vi.landing.title}</title>`,
            `<meta name="description" content="${vi.landing.description}"/>`,
            `<meta property="og:image" content="${site.url}/landing/share.jpg"/>`,
        ],
    },
    {
        path: '/',
        status: 200,
        locale: 'en',
        contains: [
            '<html lang="en"',
            en.landing.climb.name,
            en.landing.words.lead,
            `<title>${en.landing.title}</title>`,
            `<meta name="description" content="${en.landing.description}"/>`,
        ],
    },
    {
        path: '/',
        status: 200,
        locale: 'xx',
        contains: ['<html lang="vi"', vi.landing.climb.name],
    },
    { path: '/', status: 200, excludes: threeChunks },
    ...[
        '/',
        '/auth/login',
        '/privacy',
        ...(blog.length ? ['/blog'] : []),
    ].flatMap((path) =>
        ['vi', 'en'].map((locale) => ({
            path,
            status: 200,
            locale,
            excludes: foreign,
        })),
    ),
    { path: '/', status: 200, contains: ['href="/purchase-policy"'] },
    {
        path: '/',
        status: 200,
        signedIn: true,
        contains: [vi.landing.nav.account],
        excludes: ['href="/auth/'],
    },
    ...(['vi', 'en'] as const).map((locale) => {
        const { privacy } = locale === 'vi' ? vi : en;
        return {
            path: '/privacy',
            status: 200,
            locale,
            contains: [
                `<html lang="${locale}"`,
                `<title>${privacy.title} | ${site.name}</title>`,
                `<meta name="description" content="${privacy.description}"/>`,
                'id="delete-data"',
                `href="mailto:${site.email}"`,
            ],
            excludes: ['noindex'],
        };
    }),
    // Google, Facebook and visitors reach the policy from these pages.
    ...['/', '/auth/login', '/auth/register'].map((path) => ({
        path,
        status: 200,
        contains: ['href="/privacy"'],
    })),
    {
        path: '/reminders/off',
        status: 200,
        contains: [
            `<title>${vi.engagement.off.title}`,
            'content="noindex, nofollow"',
        ],
    },
    {
        path: '/alley',
        status: 200,
        contains: [vi.town.title, 'content="noindex, nofollow"'],
        excludes: threeChunks,
    },
    // The room itself asks for it later, and only when it has a face to draw.
    ...['/speaking', '/speaking/x', '/speaking/x/room'].map((path) => ({
        path,
        status: 200,
        signedIn: true,
        excludes: threeChunks,
    })),
    {
        path: '/does-not-exist',
        status: 404,
        contains: [vi.status.notFoundTitle, '/bu-wow.svg'],
    },
    {
        path: '/does-not-exist',
        status: 404,
        locale: 'en',
        contains: [en.status.home],
    },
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
    { path, status, contains = [], excludes = [], locale, signedIn }: Check,
) {
    try {
        const response = await fetch(base + path, {
            redirect: 'manual',
            headers: {
                cookie: [
                    locale && `NEXT_LOCALE=${locale}`,
                    signedIn && 'bandup.session_token=any',
                ]
                    .filter(Boolean)
                    .join('; '),
            },
            signal: AbortSignal.timeout(20_000),
        });
        const body = await response.text();
        if (response.status !== status) {
            return `${path}: expected ${status}, got ${response.status}`;
        }
        const missing = contains.filter((text) => !body.includes(text));
        if (missing.length) return `${path}: missing ${missing.join(', ')}`;
        const extra = excludes.filter((text) => body.includes(text));
        return extra.length && `${path}: must not have ${extra.join(', ')}`;
    } catch (error) {
        return `${path}: ${error}`;
    }
}

let base = process.env.SMOKE_URL;
let server: ReturnType<typeof spawn> | undefined;
let spring: ReturnType<typeof createHttpServer> | undefined;
if (!base) {
    const port = await freePort();
    const springPort = await freePort();
    spring = createHttpServer((request, response) => {
        const { pathname } = new URL(request.url!, 'http://spring');
        const data = answers[pathname.replace('/api/v1/blog', '')];
        response.writeHead(data ? 200 : 404, {
            'content-type': 'application/json',
        });
        response.end(JSON.stringify({ data, meta: { total: 1 } }));
    }).listen(springPort, '127.0.0.1');
    base = `http://127.0.0.1:${port}`;
    server = spawn('bun', [`${root}/.next/standalone/server.js`], {
        env: {
            ...process.env,
            PORT: String(port),
            HOSTNAME: '127.0.0.1',
            SPRING_INTERNAL_URL: `http://127.0.0.1:${springPort}`,
        },
        stdio: ['ignore', 'ignore', 'inherit'],
    });
}

try {
    await waitUntilReady(base);
    const url = base;
    const results = await Promise.all(checks.map((check) => run(url, check)));
    const failures = results.filter(Boolean);
    if (!routes.length) failures.push('no routes found');
    if (!process.env.SMOKE_URL && !threeChunks.length) {
        failures.push('no 3D chunk found, so the size check proves nothing');
    }
    if (!process.env.SMOKE_URL && !editorChunks.length)
        failures.push('no Tiptap chunk found, so its check proves nothing');
    failures.forEach((failure) => console.error(`FAIL ${failure}`));
    console.log(`${checks.length - failures.length}/${checks.length} passed`);
    process.exitCode = failures.length ? 1 : 0;
} finally {
    server?.kill();
    spring?.close();
}

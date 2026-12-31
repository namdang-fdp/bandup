import { expect, it } from 'vitest';
import en from '../../../messages/en.json';
import vi from '../../../messages/vi.json';
import {
    covers,
    drawsOutside,
    entries,
    givenBy,
    layoutsOf,
    usedBy,
} from './routes';

// The first test reads the types of the whole app.
const timeout = 120_000;

const has = (messages: object, path: string) =>
    path
        .replace(/\.\*$/, '')
        .split('.')
        .reduce<unknown>(
            (value, key) => (value as Record<string, unknown>)?.[key],
            messages,
        ) !== undefined;

const namesOf = (entry: string) => givenBy(entry).flatMap(({ names }) => names);
/** Without those that only some visitors get. */
const alwaysFrom = (entry: string) =>
    givenBy(entry)
        .filter(({ nested }) => !nested)
        .flatMap(({ names }) => names);

/** What is used and not given. A key without a text has nothing to give: the code checks for it. */
const missing = (uses: Map<string, Set<string>>, given: string[]) => [
    ...new Set(
        [...uses]
            .filter(
                ([path]) => (!path || has(vi, path)) && !covers(given, path),
            )
            .map(
                ([path, files]) =>
                    `${path.split('.').slice(0, 2).join('.') || 'all texts'}, for ${[...files]}`,
            ),
    ),
];

/** Draws its own page with fixed words, because the root layout is what failed. */
const routes = entries.filter((entry) => entry !== 'global-error.tsx');

it(
    'reads the routes',
    () => {
        expect(routes).toContain('(public)/page.tsx');
        // Through the imports of a page, a hook and a template.
        const uses = usedBy('(identity)/(auth)/auth/login/page.tsx');
        expect([...uses.keys()]).toEqual(
            expect.arrayContaining(['errors', 'identity.signInProblem.oauth']),
        );
        // Only the server prints these.
        expect([...usedBy('(public)/page.tsx').keys()].join()).not.toContain(
            'landing',
        );
    },
    timeout,
);

it.each(routes)(
    'gives %s the texts its client components use',
    (entry) => {
        const given = [...layoutsOf(entry), entry].flatMap(namesOf);
        expect(missing(usedBy(entry), given)).toEqual([]);
    },
    timeout,
);

it(
    'gives visitors of the blog the texts of the page around it',
    () => {
        const layout = '(public)/blog/layout.tsx';
        const uses = usedBy(layout, [
            'signed-in-shell.tsx',
            'notification-bell.tsx',
            'room-elsewhere.tsx',
            'queue-live.tsx',
        ]);
        const given = [...namesOf('layout.tsx'), ...alwaysFrom(layout)];
        expect([...uses.keys()]).toContain('blog.signIn');
        expect(missing(uses, given)).toEqual([]);
        for (const page of ['page.tsx', '[slug]/page.tsx'])
            expect(
                missing(usedBy(`(public)/blog/${page}`), [
                    ...given,
                    ...namesOf(`(public)/blog/${page}`),
                ]),
            ).toEqual([]);
    },
    timeout,
);

const giving = routes.filter((entry) => namesOf(entry).length);

it.each(giving)(
    'gives nothing in %s that is unknown, unused or there already',
    (entry) => {
        const names = namesOf(entry);
        expect(
            names.filter((name) => !has(vi, name) || !has(en, name)),
        ).toEqual([]);
        const above = layoutsOf(entry).flatMap(alwaysFrom);
        expect(names.filter((name) => covers(above, name))).toEqual([]);
        const folder = entry.slice(0, -'layout.tsx'.length);
        const used = routes
            .filter((route) =>
                entry.endsWith('layout.tsx')
                    ? route.startsWith(folder)
                    : route === entry,
            )
            .flatMap((route) => [...usedBy(route).keys()]);
        expect(
            names.filter(
                (name) =>
                    !used.some(
                        (path) => covers([name], path) || covers([path], name),
                    ),
            ),
        ).toEqual([]);
    },
    timeout,
);

it.each(giving.filter((entry) => entry !== 'layout.tsx'))(
    'draws everything in %s inside its texts',
    (entry) => expect(drawsOutside(entry)).toBe(false),
);

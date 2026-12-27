// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { IntroName } from '@/components/intro/intro';
import { Workspace } from '@/components/workspace';
import { apiClient } from '@/lib/api/client';
import { pulseKey } from '@/lib/control/use-pulse';
import en from '../../../messages/en.json';
import vietnamese from '../../../messages/vi.json';
import { button, click, settle, setup, text } from '../render';

vi.mock('@/lib/api/client', () => ({
    apiClient: { put: vi.fn() },
    authClient: {},
}));

const t = vietnamese.intro;
const { render } = setup();
const put = vi.mocked(apiClient.put);
const everything = [
    'ROOMS',
    'CALLS',
    'SPEAKING_ROOM',
    'WRITING_GRADING',
    'IDEA_FEEDBACK',
    'SHADOWING',
    'MOCK_EXAM',
];

async function open(
    name: IntroName,
    onboarding: string[] | undefined,
    features = everything,
) {
    const client = await render(
        <Workspace title="Trang" intro={name}>
            {null}
        </Workspace>,
        { profile: { onboarding } },
    );
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(button(t.show)).toBeUndefined();
    await act(async () => client.setQueryData(pulseKey, { features }));
    await settle();
}
/** The dialog comes in a file of its own. */
const dialog = () =>
    vi.waitFor(async () => {
        await settle();
        const found = document.querySelector('[role=dialog]');
        expect(found).not.toBeNull();
        return found!;
    });

beforeEach(() => {
    put.mockReset().mockResolvedValue({ data: { data: {} } });
});

it('introduces a feature once, and again from its button', async () => {
    await open('PRACTICE', ['GOAL']);
    expect((await dialog()).textContent).toContain(t.PRACTICE.answer.title);
    expect(put.mock.calls).toEqual([['/profile/onboarding/PRACTICE']]);
    await click(t.next);
    expect(text()).toContain(t.PRACTICE.sure.title);
    expect(text()).toContain('Hình 2 trên 3');
    await click(t.next);
    expect(button(t.skip)).toBeUndefined();
    await click(t.start);
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(document.activeElement).toBe(button(t.show));
    await click(t.show);
    expect((await dialog()).textContent).toContain(t.PRACTICE.answer.title);
    expect(put).toHaveBeenCalledTimes(1);
});

it.each([
    ['who saw it', ['PRACTICE']],
    ['on an older backend', undefined],
])('does not open by itself for someone %s', async (_case, onboarding) => {
    await open('PRACTICE', onboarding);
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(button(t.show)).toBeDefined();
    expect(put).not.toHaveBeenCalled();
});

it.each<[IntroName, string]>([
    ['MOCK_EXAM', 'MOCK_EXAM'],
    ['SPEAKING', 'SPEAKING_ROOM'],
    ['IDEAS', 'IDEA_FEEDBACK'],
    ['ROOMS', 'ROOMS'],
])('says nothing about %s while it is closed', async (name, needs) => {
    await open(
        name,
        [],
        everything.filter((feature) => feature !== needs),
    );
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(button(t.show)).toBeUndefined();
    expect(put).not.toHaveBeenCalled();
});

it('leaves out what is closed to this person', async () => {
    await open('LISTENING', [], []);
    expect((await dialog()).textContent).toContain('Hình 1 trên 1');
    expect(button(t.start)).toBeDefined();
});

it('promises no call where calls are closed', async () => {
    await open('ROOMS', [], ['ROOMS']);
    expect((await dialog()).textContent).toContain(
        t.ROOMS.together.textNoCalls,
    );
});

const names = Object.keys(t).filter(
    (key) => key === key.toUpperCase(),
) as IntroName[];

it.each(names)('has a picture for every title of %s', async (name) => {
    await open(name, []);
    await dialog();
    const titles = Object.values(t[name]).map(({ title }) => title);
    for (const [index, title] of titles.entries()) {
        expect(document.querySelector('[role=dialog] h2')!.textContent).toBe(
            title,
        );
        expect(
            document.querySelector('[role=dialog] [aria-hidden] *'),
        ).not.toBeNull();
        await click(index < titles.length - 1 ? t.next : t.start);
    }
    expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('speaks of Bu, never of AI', () => {
    for (const messages of [vietnamese, en])
        expect(JSON.stringify([messages.intro, messages.welcome])).not.toMatch(
            /\bAI\b/,
        );
});

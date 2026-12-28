// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { FeaturesPage } from '@/features/admin/components/features-page';
import { apiClient } from '@/lib/api/client';
import messages from '../../../../messages/vi.json';
import { setup } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));

const text = messages.admin.features;
const screen = setup();
const feature = (code: string, level: string, more: object = {}) => ({
    code,
    level,
    parent: 'AI',
    personal: true,
    people: 0,
    ...more,
});
const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
let sent: { url?: string; data: unknown }[];
let features: object[];
let settings: object[];

beforeEach(() => {
    sent = [];
    settings = [];
    document.elementFromPoint = () => null;
    apiClient.defaults.adapter = async (config) => {
        const data =
            config.url === '/admin/features'
                ? features
                : config.url === '/admin/settings'
                  ? settings
                  : config.url?.endsWith('/people')
                    ? []
                    : {};
        if (config.method !== 'get')
            sent.push({ url: config.url, data: JSON.parse(config.data) });
        return {
            config,
            data: { data },
            status: 200,
            statusText: '',
            headers: {},
        } as never;
    };
});

const row = (code: keyof typeof text.name) =>
    [...document.querySelectorAll('li')].find(
        (item) => item.querySelector('h3')?.textContent === text.name[code],
    )!;

it('says which features are off together with all of AI', async () => {
    features = [
        feature('AI', 'OFF', { parent: null, personal: false }),
        feature('WRITING_GRADING', 'EVERYONE'),
    ];
    await screen.render(<FeaturesPage />);
    await act(wait);
    expect(row('WRITING_GRADING').textContent).toContain(
        text.closedBy.replace('{parent}', text.name.AI),
    );
});

it('sends the new level of a feature and asks who may use it', async () => {
    features = [
        feature('AI', 'EVERYONE', { parent: null, personal: false }),
        feature('SPEAKING_ROOM', 'EVERYONE'),
    ];
    await screen.render(<FeaturesPage />);
    await act(wait);
    expect(row('AI').textContent).not.toContain(text.level.CHOSEN);
    await act(async () => {
        [...row('SPEAKING_ROOM').querySelectorAll('button')]
            .find((item) => item.textContent === text.level.CHOSEN)!
            .click();
        await wait();
    });
    expect(sent).toEqual([
        {
            url: '/admin/features/SPEAKING_ROOM',
            data: { level: 'CHOSEN' },
        },
    ]);
    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        text.peopleHint,
    );
});

it('has the limits of both Azure Speech keys', async () => {
    features = [feature('AI', 'EVERYONE', { parent: null, personal: false })];
    settings = [
        { code: 'SPEECH_HOURS', amount: 2, min: 1, max: 1000 },
        { code: 'SPEECH_PAID_USD', amount: 10, min: 0, max: 10000 },
        { code: 'SPEECH_PAID_SHADOWING_USD', amount: 7, min: 0, max: 10000 },
    ];
    await screen.render(<FeaturesPage />);
    await act(wait);
    const limits = messages.admin.limit.name;
    for (const name of [
        limits.SPEECH_HOURS,
        limits.SPEECH_PAID_USD,
        limits.SPEECH_PAID_SHADOWING_USD,
    ])
        expect(document.body.textContent).toContain(name);
});

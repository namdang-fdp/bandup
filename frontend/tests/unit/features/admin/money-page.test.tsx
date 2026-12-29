// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { MoneyPage } from '@/features/admin/components/money-page';
import { apiClient } from '@/lib/api/client';
import messages from '../../../../messages/vi.json';
import { setup } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));

const text = messages.admin.money;
const screen = setup();
const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
let free: object;

beforeEach(() => {
    free = {
        callMonth: '2026-12-01',
        callBytes: 0,
        callVideoCap: 900e9,
        callAudioCap: 980e9,
        speechSeconds: 3600,
        speechSecondsFree: 7200,
        speechPaidUsd: 2.5,
        speechPaidCapUsd: 10,
    };
    apiClient.defaults.adapter = async (config) => ({
        config,
        data: {
            data:
                config.url === '/admin/ai/free-tier'
                    ? free
                    : // Lists, and the income, which has two of them.
                      Object.assign([], { days: [], plans: [] }),
        },
        status: 200,
        statusText: '',
        headers: {},
        request: undefined,
    });
});

const shown = async () => {
    await screen.render(<MoneyPage />);
    await act(wait);
    return document.body.textContent;
};

it('shows what both keys of Azure Speech have used', async () => {
    const panel = await shown();
    expect(panel).toContain(`${text.speech}1 / 2 giờ`);
    expect(panel).toMatch(/key trả tiền.*2,50.*\/.*10,00/);
});

it('says when the ledger does not answer', async () => {
    free = { ...free, speechSeconds: null, speechPaidUsd: null };
    const panel = await shown();
    expect(panel).toContain(`${text.speech}: ${text.unknown}`);
    expect(panel).toContain(`${text.speechPaid}: ${text.unknown}`);
});

it('says when the paid key is switched off', async () => {
    free = { ...free, speechPaidUsd: 0, speechPaidCapUsd: 0 };
    expect(await shown()).toContain(text.speechPaidOff);
});

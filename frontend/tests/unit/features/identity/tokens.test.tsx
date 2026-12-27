// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/identity/api/tokens';
import { ConnectAi } from '@/features/identity/components/connect-ai';
import { Tokens } from '@/features/identity/components/tokens';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text, write } from '../../render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/identity/api/tokens');

const t = messages.identity.tokens;
const screen = setup();
const admin = { permissions: ['content:write', 'user:manage'] };
const secret = 'bup_only-for-this-test';
const token = (changes: Partial<api.Token> = {}): api.Token => ({
    id: 't-1',
    name: 'Claude Code',
    bulk: false,
    createdAt: '2026-12-26T03:00:00Z',
    expiresAt: '2099-03-26T03:00:00Z',
    lastUsedAt: null,
    ...changes,
});
const copied = vi.fn(() => Promise.resolve());

beforeEach(() => {
    vi.clearAllMocks();
    history.replaceState(null, '', '/account/tokens');
    vi.mocked(api.listTokens).mockResolvedValue([]);
    vi.stubGlobal('navigator', { clipboard: { writeText: copied } });
});

async function create() {
    vi.mocked(api.createToken).mockResolvedValue({
        token: secret,
        details: token(),
    });
    await click(t.new);
    await write(
        document.querySelector<HTMLInputElement>('input[name=name]')!,
        'Claude Code',
    );
    await click(t.create);
}

it('shows a new token once and copies it', async () => {
    await screen.render(<Tokens />);
    expect(text()).toContain(t.emptyTitle);
    await create();
    expect(vi.mocked(api.createToken).mock.lastCall![0]).toEqual({
        name: 'Claude Code',
        days: 90,
        bulk: false,
    });
    expect(text()).toContain(secret);
    await click(t.copy);
    expect(copied).toHaveBeenCalledWith(secret);
    vi.mocked(api.listTokens).mockResolvedValue([token()]);
    await click(t.saved);
    expect(text()).not.toContain(secret);
    await click(t.new);
    expect(text()).not.toContain(secret);
    expect(button(t.create)).toBeDefined();
});

it('does not lose the token to a stray Escape', async () => {
    await screen.render(<Tokens />);
    await create();
    document
        .querySelector('[role=dialog]')!
        .dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
    expect(text()).toContain(secret);
});

it('offers large amounts to administrators only', async () => {
    await screen.render(<Tokens />);
    await click(t.new);
    expect(document.querySelector('[role=switch]')).toBeNull();
    await screen.render(<Tokens key="admin" />, admin);
    await click(t.new);
    await click(document.querySelector<HTMLElement>('[role=switch]')!);
    await write(
        document.querySelector<HTMLInputElement>('input[name=name]')!,
        'Pipeline',
    );
    vi.mocked(api.createToken).mockResolvedValue({
        token: secret,
        details: token({ bulk: true }),
    });
    await click(t.create);
    expect(vi.mocked(api.createToken).mock.lastCall![0]).toMatchObject({
        bulk: true,
    });
});

it('asks before it takes a token back', async () => {
    vi.mocked(api.listTokens).mockResolvedValue([
        token(),
        token({ id: 't-2', name: 'Old', expiresAt: '2020-01-01T00:00:00Z' }),
    ]);
    vi.mocked(api.revokeToken).mockResolvedValue(undefined as never);
    await screen.render(<Tokens />);
    expect(text()).toContain(t.neverUsed);
    expect(text()).toContain(t.expired);
    await click(`${t.revoke}: Claude Code`);
    expect(api.revokeToken).not.toHaveBeenCalled();
    vi.mocked(api.listTokens).mockResolvedValue([]);
    await click(t.revokeNow);
    expect(vi.mocked(api.revokeToken).mock.lastCall![0]).toBe('t-1');
    expect(text()).toContain(t.emptyTitle);
});

it('gives the address of this site to an AI', async () => {
    await screen.render(<ConnectAi />);
    const url = `${location.origin}/api/v1/mcp`;
    expect(text()).toContain(`http bandup ${url} --header`);
    await click(
        `${messages.identity.connect.copy}: ${messages.identity.connect.address}`,
    );
    expect(copied).toHaveBeenCalledWith(url);
});

it('makes a token without leaving the page about connecting', async () => {
    await screen.render(<ConnectAi />);
    await create();
    expect(text()).toContain(secret);
    await click(t.saved);
    expect(text()).not.toContain(secret);
    expect(text()).toContain(messages.identity.connect.title);
});

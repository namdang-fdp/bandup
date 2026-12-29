// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/identity/api/admin';
import { AccountErasure } from '@/features/identity/components/account-erasure';
import { EraseDialog } from '@/features/identity/components/erase-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';

vi.mock('@/features/identity/api/admin');

const t = messages.identity.erasure;
const screen = setup();
const user = {
    id: 'u-1',
    displayName: 'Lan',
    status: 'ACTIVE',
    roles: ['USER'],
    createdAt: '2026-12-01T00:00:00Z',
} as api.Member;
const erasure = (over: Partial<api.Erasure> = {}): api.Erasure => ({
    id: 'e-1',
    status: 'WAITING',
    orderedAt: new Date(Date.now() - 3_600_000).toISOString(),
    startsAt: new Date(Date.now() + 82_800_000).toISOString(),
    finishedAt: null,
    steps: [
        { part: 'room', state: 'WAITING', error: null, finishedAt: null },
        { part: 'auth', state: 'WAITING', error: null, finishedAt: null },
    ],
    ...over,
});
async function type(name: string, value: string) {
    await write(document.querySelector(`[name=${name}]`)!, value);
    await settle();
}
const panel = () => screen.render(<AccountErasure userId="u-1" />);

beforeEach(() => {
    vi.resetAllMocks();
    document.elementFromPoint = () => null;
    vi.mocked(api.getErasurePreview).mockResolvedValue({
        items: [
            { name: 'posts', amount: 3 },
            { name: 'rooms', amount: 0 },
        ],
        orders: 2,
        paidPlan: true,
    });
    vi.mocked(api.getErasure).mockResolvedValue(erasure());
});

async function dialog(done = vi.fn()) {
    await screen.render(
        <Dialog open>
            <DialogContent closeLabel="x">
                <EraseDialog user={user} onDone={done} />
            </DialogContent>
        </Dialog>,
    );
    return done;
}

it('shows what would go before anything is typed', async () => {
    await dialog();
    expect(api.getErasurePreview).toHaveBeenCalledWith('u-1');
    expect(text()).toContain('3 bài viết');
    expect(text()).not.toContain('0 phòng');
    expect(text()).toContain('2 đơn mua gói được giữ lại');
    expect(text()).toContain(t.paidPlan);
    expect(api.orderErasure).not.toHaveBeenCalled();
});

it('orders only with the email, a reason and a code', async () => {
    const done = await dialog();
    await type('code', '123456');
    await click(document.querySelector<HTMLElement>('[type=submit]')!);
    expect(api.orderErasure).not.toHaveBeenCalled();
    await type('email', 'lan@example.com');
    await type('reason', 'Asked by mail');
    await click(document.querySelector<HTMLElement>('[type=submit]')!);
    expect(api.orderErasure).toHaveBeenCalledWith('u-1', {
        email: 'lan@example.com',
        reason: 'Asked by mail',
        code: '123456',
    });
    expect(done).toHaveBeenCalled();
});

it('stays open when the email belongs to somebody else', async () => {
    vi.mocked(api.orderErasure).mockRejectedValue(
        new ApiError(409, 'EMAIL_MISMATCH'),
    );
    const done = await dialog();
    await type('email', 'other@example.com');
    await type('reason', 'Asked by mail');
    await type('code', '123456');
    await click(document.querySelector<HTMLElement>('[type=submit]')!);
    expect(text()).toContain(messages.errors.EMAIL_MISMATCH);
    expect(document.querySelector<HTMLInputElement>('[name=code]')!.value).toBe(
        '',
    );
    expect(done).not.toHaveBeenCalled();
});

it('takes a waiting deletion back with a code', async () => {
    await panel();
    expect(text()).toContain(t.status.WAITING);
    await click(t.cancel);
    await type('code', '654321');
    expect(api.cancelErasure).toHaveBeenCalledWith('u-1', { code: '654321' });
});

it('offers no way back once the day is over', async () => {
    vi.mocked(api.getErasure).mockResolvedValue(
        erasure({ startsAt: new Date(Date.now() - 1000).toISOString() }),
    );
    await panel();
    expect(button(t.cancel)).toBeUndefined();
});

it('shows every part and tries again after an error', async () => {
    vi.mocked(api.getErasure).mockResolvedValue(
        erasure({
            status: 'FAILED',
            steps: [
                {
                    part: 'room',
                    state: 'DONE',
                    error: null,
                    finishedAt: '2026-12-29T01:00:00Z',
                },
                {
                    part: 'auth',
                    state: 'FAILED',
                    error: 'AUTH_UNAVAILABLE',
                    finishedAt: null,
                },
            ],
        }),
    );
    await panel();
    expect(text()).toContain(t.part.room);
    expect(text()).toContain('AUTH_UNAVAILABLE');
    expect(button(t.cancel)).toBeUndefined();
    await click(t.retry);
    expect(api.retryErasure).toHaveBeenCalledWith('u-1');
});

it('says nothing about an account nobody wants to delete', async () => {
    vi.mocked(api.getErasure).mockResolvedValue(null);
    await panel();
    expect(text()).toBe('');
});

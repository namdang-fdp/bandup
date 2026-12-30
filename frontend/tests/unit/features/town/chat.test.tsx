// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Message } from '@/features/room/api/chat';
import { Chat } from '@/features/town/components/chat';
import { Gestures } from '@/features/town/components/gestures';
import { Hud } from '@/features/town/components/hud';
import { ApiError } from '@/lib/api/errors';
import { button, click, settle, setup, text, write } from '../../render';

const line = vi.hoisted(() => ({
    hear: undefined as ((frame: object) => void) | undefined,
}));
vi.mock('@/lib/live/live', () => ({
    live: {
        listen: (listener: (frame: object) => void) => {
            line.hear = listener;
            return () => (line.hear = undefined);
        },
    },
}));
const api = vi.hoisted(() => ({
    pageSize: 50,
    getMessages: vi.fn(),
    sendMessage: vi.fn(),
    deleteMessage: vi.fn(async () => {}),
}));
vi.mock('@/features/room/api/chat', () => api);
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const message = (id: string, userId: string, content: string): Message => ({
    id,
    clientId: `client-${id}`,
    userId,
    displayName: userId === 'me' ? 'Tôi' : 'Lan',
    content,
    replyTo: null,
    reactions: [],
    deleted: false,
    createdAt: '2026-12-29T01:00:00Z',
    editedAt: null,
});
const { render } = setup();
const chat = (locked = false) =>
    render(<Chat alleyId="a1" me="me" locked={locked} />);
const press = async (
    init: KeyboardEventInit,
    on: EventTarget = document.body,
) => {
    const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        ...init,
    });
    await act(async () => void on.dispatchEvent(event));
    return event;
};
const input = () => document.querySelector('input');
const submit = () =>
    act(async () => document.querySelector('form')!.requestSubmit());

beforeEach(() => {
    vi.clearAllMocks();
    api.getMessages.mockResolvedValue([message('1', 'lan', 'Chào')]);
    api.sendMessage.mockImplementation(async (_, { content }) =>
        message('9', 'me', content),
    );
});

it('opens with Enter, sends with Enter, and lets you walk on', async () => {
    await chat();
    expect(input()).toBeNull();
    await press({ key: 'Enter' });
    expect(document.activeElement).toBe(input());
    expect(input()!.maxLength).toBe(200);
    await write(input()!, '  Xin chào  ');
    await submit();
    await settle();
    expect(api.sendMessage.mock.calls[0]).toEqual([
        'a1',
        expect.objectContaining({ content: 'Xin chào' }),
    ]);
    expect(input()).toBeNull();
    expect(text()).toContain('Xin chào');
});

it('closes with Escape or with nothing to say', async () => {
    await chat();
    await press({ key: 'Enter' });
    await press({ key: 'Escape' }, input()!);
    expect(input()).toBeNull();
    await press({ key: 'Enter' });
    await submit();
    expect(input()).toBeNull();
    expect(api.sendMessage).not.toHaveBeenCalled();
});

it('does not take Enter for a letter that is still being composed', async () => {
    await chat();
    await press({ key: 'Enter' });
    const composing = await press(
        { key: 'Enter', isComposing: true },
        input()!,
    );
    expect(composing.defaultPrevented).toBe(true);
    const done = await press({ key: 'Enter' }, input()!);
    expect(done.defaultPrevented).toBe(false);
});

it('shows what others write, and only text', async () => {
    await chat();
    await act(async () => {
        line.hear!({
            type: 'message',
            topic: 'alley:a1',
            data: message('2', 'lan', '<b>Đậm</b>'),
        });
        line.hear!({
            type: 'message',
            topic: 'alley:other',
            data: message('3', 'lan', 'Hẻm khác'),
        });
    });
    await settle();
    expect(text()).toContain('<b>Đậm</b>');
    expect(text()).not.toContain('Hẻm khác');
});

it('keeps what could not be sent', async () => {
    api.sendMessage.mockRejectedValueOnce(new ApiError(null, 'NETWORK'));
    await chat();
    await press({ key: 'Enter' });
    await write(input()!, 'Alo');
    await submit();
    await settle();
    expect(text()).toContain('Chưa gửi được.');
    await click('Gửi lại');
    expect(api.sendMessage).toHaveBeenCalledTimes(2);
    expect(text()).not.toContain('Chưa gửi được.');
});

it('deletes your words and reports those of others', async () => {
    api.getMessages.mockResolvedValue([
        message('2', 'me', 'Của tôi'),
        message('1', 'lan', 'Chào'),
    ]);
    await chat();
    await press({ key: 'Enter' });
    await click('Việc với tin của Tôi');
    expect(button('Báo cáo')).toBeUndefined();
    await click(document.querySelector<HTMLElement>('[role=menuitem]')!);
    expect(api.deleteMessage).toHaveBeenCalledWith('a1', '2');
    expect(text()).not.toContain('Của tôi');
    await click('Việc với tin của Lan');
    await click(document.querySelector<HTMLElement>('[role=menuitem]')!);
    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        'Lan',
    );
});

it('has nowhere to write for who was reported', async () => {
    await chat(true);
    await press({ key: 'Enter' });
    expect(input()).toBeNull();
    expect(text()).toContain('Chat của bạn đang tắt.');
});

it('picks a gesture with F and a number, without changing the sky', async () => {
    const onShow = vi.fn();
    const onMood = vi.fn();
    await render(
        <>
            <Hud
                mood="noon"
                onMood={onMood}
                muted={false}
                onMute={() => {}}
                onEnter={() => {}}
            />
            <Gestures onShow={onShow} />
        </>,
    );
    await press({ code: 'KeyF', key: 'f' });
    expect(button('Vẫy tay')).toBeDefined();
    await press({ code: 'Digit2', key: '2' });
    expect(onShow).toHaveBeenCalledWith('CLAP');
    expect(onMood).not.toHaveBeenCalled();
    expect(button('Vẫy tay')).toBeUndefined();
    await press({ code: 'Digit2', key: '2' });
    expect(onMood).toHaveBeenCalledOnce();
    await click('Cử chỉ');
    await click('Thả tim');
    expect(onShow).toHaveBeenLastCalledWith('HEART');
});

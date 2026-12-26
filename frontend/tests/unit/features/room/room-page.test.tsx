// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { RoomDock } from '@/features/room/components/room-dock';
import { RoomLive } from '@/features/room/components/room-live';
import { RoomPage } from '@/features/room/components/room-page';
import { useLive, useRoomSession } from '@/features/room/stores/room-session';
import { ApiError } from '@/lib/api/errors';
import { router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';
import {
    chat,
    message,
    person,
    reset,
    room,
    rooms,
    study,
    timer,
} from './fakes';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const line = vi.hoisted(() => ({
    options: undefined as
        | { onFrame: (f: object) => void; onState: (s: string) => void }
        | undefined,
    sent: [] as object[],
    joined: [] as string[],
    stopped: 0,
}));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/lib/rooms/use-room-features', () => ({
    useRoomFeatures: () => ({ rooms: true, calls: false, pending: false }),
}));
vi.mock(
    '@/features/room/api/rooms',
    async () => (await import('./fakes')).rooms,
);
vi.mock(
    '@/features/room/api/study',
    async () => (await import('./fakes')).study,
);
vi.mock('@/features/room/api/chat', async () => (await import('./fakes')).chat);
vi.mock('@/features/room/live/live-socket', () => ({
    LiveSocket: class {
        constructor(options: never) {
            line.options = options;
        }
        start() {
            line.options!.onState('open');
        }
        stop() {
            line.stopped++;
        }
        join(topic: string) {
            line.joined.push(topic);
        }
        leave() {}
        send(frame: object) {
            line.sent.push(frame);
        }
    },
}));

const { render } = setup();
const me = { id: 'me', profile: { timezone: 'Asia/Ho_Chi_Minh' } };
const open = () => {
    history.replaceState(null, '', '/rooms/room-1');
    return render(
        <RoomLive>
            <RoomPage id="room-1" />
        </RoomLive>,
        me,
    );
};
const frame = async (one: object) => {
    await act(async () => line.options!.onFrame(one));
    await settle();
};
const box = (label: string) =>
    document.querySelector<HTMLTextAreaElement>(
        `textarea[aria-label="${label}"]`,
    )!;

beforeEach(() => {
    vi.clearAllMocks();
    reset();
    sessionStorage.clear();
    localStorage.clear();
    Object.assign(line, { sent: [], joined: [], stopped: 0 });
    useRoomSession.setState({ roomId: null, alone: false });
    useLive.setState({ typing: {}, offset: 0 });
});

it('joins the live topic of the room and says what the learner does', async () => {
    await open();
    expect(line.joined).toEqual(['room:room-1']);
    expect(line.sent).toEqual([
        { type: 'activity', topic: 'room:room-1', activity: 'STUDYING' },
    ]);
});

it('starts the clock with the version it shows', async () => {
    await open();
    expect(text()).toContain('25:00');
    expect(text()).toContain('Hôm nay bạn đã tập trung 1 giờ 15 phút');
    study.pressTimer.mockResolvedValue(
        timer({
            status: 'RUNNING',
            runningSince: new Date().toISOString(),
            version: 1,
        }),
    );
    await click('Bắt đầu');
    expect(study.pressTimer).toHaveBeenCalledWith('room-1', 'START', 0);
    expect(text()).toContain('Đang tập trung');
    expect(button('Tạm dừng')).toBeDefined();
});

it('shows the new clock without an error when somebody was faster', async () => {
    await open();
    study.pressTimer.mockRejectedValue(new ApiError(409, 'TIMER_MOVED'));
    study.getTimer.mockResolvedValue(
        timer({ status: 'PAUSED', elapsedMillis: 60_000, version: 3 }),
    );
    await click('Bắt đầu');
    await settle();
    expect(toast.error).not.toHaveBeenCalled();
    expect(text()).toContain('24:00');
});

it('leaves the clock to the host', async () => {
    study.getTimer.mockResolvedValue(timer({ mayControl: false }));
    await open();
    expect(text()).toContain('Chủ phòng bấm đồng hồ.');
    expect(button('Bắt đầu')).toBeUndefined();
});

it('loads only the part that changed', async () => {
    await open();
    const before = rooms.getRoom.mock.calls.length;
    rooms.getPeople.mockResolvedValue([
        person('me', 'An', { me: true }),
        person('b', 'Bình', { activity: 'VOCABULARY' }),
    ]);
    await frame({ type: 'changed', topic: 'room:room-1', part: 'PEOPLE' });
    expect(text()).toContain('Đang ôn từ');
    expect(text()).toContain('Trong phòng (2)');
    expect(rooms.getRoom.mock.calls.length).toBe(before);
});

it('loads everything again after the line was down', async () => {
    await open();
    const before = chat.getMessages.mock.calls.length;
    await frame({ type: 'joined', topic: 'room:room-1' });
    expect(chat.getMessages.mock.calls.length).toBe(before + 1);
});

it('counts a message as sent only when Spring has it', async () => {
    let answer!: (value: object) => void;
    chat.sendMessage.mockReturnValue(
        new Promise((resolve) => (answer = resolve)),
    );
    await open();
    await write(box('Viết tin nhắn'), 'Chào cả nhà');
    await click('Gửi');
    expect(text()).toContain('Đang gửi');
    expect(box('Viết tin nhắn').value).toBe('');
    // The frame may come before the answer: still one message.
    const sent = message('1', 'me', 'Chào cả nhà');
    await frame({ type: 'message', topic: 'room:room-1', data: sent });
    await act(async () => answer(sent));
    await settle();
    expect(text()).not.toContain('Đang gửi');
    expect(text().split('Chào cả nhà')).toHaveLength(2);
});

it('sends a failed message again under the same id', async () => {
    chat.sendMessage.mockRejectedValueOnce(new ApiError(503, 'NETWORK_ERROR'));
    await open();
    await write(box('Viết tin nhắn'), 'Ai còn thức?');
    await click('Gửi');
    await settle();
    expect(text()).toContain('Chưa gửi được.');
    chat.sendMessage.mockResolvedValue(message('1', 'me', 'Ai còn thức?'));
    await click('Gửi lại');
    await settle();
    const [[, first], [, second]] = chat.sendMessage.mock.calls;
    expect(second).toEqual(first);
    expect(text()).not.toContain('Chưa gửi được.');
});

it('never treats a message as HTML', async () => {
    chat.getMessages.mockResolvedValue([
        message('2', 'b', '<img src=x onerror=alert(1)> https://bandup.vn'),
        message('1', 'b', '', { deleted: true, content: null }),
    ]);
    await open();
    expect(text()).toContain('<img src=x onerror=alert(1)>');
    expect(text()).toContain('Tin đã xoá');
    const link = document.querySelector('a[href="https://bandup.vn"]')!;
    expect(link.getAttribute('rel')).toContain('noopener');
});

it('takes a reaction back with a second click', async () => {
    const reacted = message('2', 'b', 'Xong', {
        reactions: [{ kind: 'CHEER', userIds: ['me', 'c'] }],
    });
    chat.getMessages.mockResolvedValue([reacted]);
    chat.react.mockResolvedValue(reacted);
    await open();
    await click('Chúc mừng: 2 người');
    expect(chat.react).toHaveBeenCalledWith('room-1', '2', null);
});

it('says who is typing, until their message comes', async () => {
    rooms.getPeople.mockResolvedValue([person('b', 'Bình')]);
    await open();
    await frame({
        type: 'typing',
        topic: 'room:room-1',
        data: { userId: 'b' },
    });
    expect(text()).toContain('Bình đang gõ');
    await frame({
        type: 'message',
        topic: 'room:room-1',
        data: message('1', 'b', 'Chào'),
    });
    expect(text()).not.toContain('đang gõ');
});

it('takes the learner out when the host removes them', async () => {
    await open();
    await frame({ type: 'removed', topic: 'room:room-1', reason: 'KICKED' });
    expect(router.push).toHaveBeenCalledWith('/rooms');
    expect(toast.error.mock.calls[0][0]).toBe('Bạn đã ra khỏi phòng');
    expect(useRoomSession.getState().roomId).toBeNull();
});

it('steps out without giving up the seat', async () => {
    await open();
    await click('Ra ngoài');
    expect(rooms.removePerson).not.toHaveBeenCalled();
    expect(useRoomSession.getState().roomId).toBeNull();
});

it('asks before giving up the seat', async () => {
    await open();
    await click('Thêm');
    await click('Rời hẳn phòng');
    expect(text()).toContain('Quyền chủ phòng chuyển cho người khác.');
    await click(
        document.querySelector<HTMLElement>(
            '[role=alertdialog] button:last-child',
        )!,
    );
    expect(rooms.removePerson).toHaveBeenCalledWith('room-1', 'me');
});

it('hides host tools from everybody else', async () => {
    rooms.getRoom.mockResolvedValue(room({ host: false }));
    rooms.getPeople.mockResolvedValue([
        person('me', 'An', { me: true }),
        person('b', 'Bình', { role: 'HOST' }),
    ]);
    await open();
    expect(button('Thao tác với Bình')).toBeUndefined();
    await click('Thêm');
    expect(button('Cài đặt phòng')).toBeUndefined();
});

it('says when the room is gone', async () => {
    rooms.getRoom.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await open();
    expect(text()).toContain('Không vào được phòng này');
    expect(useRoomSession.getState().roomId).toBeNull();
});

it('keeps the clock in sight on another page', async () => {
    study.getTimer.mockResolvedValue(
        timer({ status: 'PAUSED', elapsedMillis: 420_000 }),
    );
    useRoomSession.setState({ roomId: 'room-1' });
    history.replaceState(null, '', '/review');
    await render(
        <RoomLive>
            <RoomDock />
        </RoomLive>,
        me,
    );
    expect(text()).toContain('18:00');
    expect(line.sent).toContainEqual({
        type: 'activity',
        topic: 'room:room-1',
        activity: 'VOCABULARY',
    });
    expect(document.querySelector('a[href="/rooms/room-1"]')).not.toBeNull();
    await click('Ra ngoài');
    expect(line.stopped).toBe(1);
    expect(text()).not.toContain('18:00');
});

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
    card,
    chat,
    message,
    person,
    plan,
    plans,
    reports,
    reset,
    room,
    rooms,
    stats,
    study,
    task,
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
const features = vi.hoisted(() => ({ reminded: false }));
vi.mock('@/lib/rooms/use-room-features', () => ({
    featuresKey: ['room-features'],
    useRoomFeatures: () => ({
        rooms: true,
        calls: false,
        pending: false,
        ...features,
    }),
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
vi.mock(
    '@/features/room/api/plans',
    async () => (await import('./fakes')).plans,
);
vi.mock(
    '@/features/room/api/stats',
    async () => (await import('./fakes')).stats,
);
vi.mock(
    '@/features/room/api/reports',
    async () => (await import('./fakes')).reports,
);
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
/** The room, and what one of its buttons opens beside the clock. */
const open = async (tool?: string) => {
    history.replaceState(null, '', '/rooms/room-1');
    await render(
        <RoomLive>
            <RoomPage id="room-1" />
        </RoomLive>,
        me,
    );
    if (tool) await click(tool);
};
const chatting = 'Trò chuyện';
const people = 'Trong phòng (';
const planning = 'Lịch học chung';
const press = (key: string) =>
    act(async () =>
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
            }),
        ),
    );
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
    features.reminded = false;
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
    expect(text()).toContain('Hôm nay 1 giờ 15 phút');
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
    await open(people);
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
    await open(chatting);
    const before = chat.getMessages.mock.calls.length;
    await frame({ type: 'joined', topic: 'room:room-1' });
    expect(chat.getMessages.mock.calls.length).toBe(before + 1);
});

it('counts a message as sent only when Spring has it', async () => {
    let answer!: (value: object) => void;
    chat.sendMessage.mockReturnValue(
        new Promise((resolve) => (answer = resolve)),
    );
    await open(chatting);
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
    await open(chatting);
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
    await open(chatting);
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
    await open(chatting);
    await click('Chúc mừng: 2 người');
    expect(chat.react).toHaveBeenCalledWith('room-1', '2', null);
});

it('says who is typing, until their message comes', async () => {
    rooms.getPeople.mockResolvedValue([person('b', 'Bình')]);
    await open(chatting);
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
    await click('Thêm');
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
    await open(people);
    await click('Thao tác với Bình');
    expect(button('Mời ra khỏi phòng')).toBeUndefined();
    expect(button('Báo cáo')).toBeDefined();
    await press('Escape');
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

const labelled = (label: string) =>
    [...document.querySelectorAll('label')].find(
        (one) => one.textContent!.trim() === label,
    )!.control as HTMLInputElement;

it('plans a study time with a test for everybody', async () => {
    plans.findTests.mockResolvedValue([{ id: 'test-1', title: 'Đọc A' }]);
    plans.savePlan.mockResolvedValue(plan('new'));
    await open(planning);
    expect(text()).toContain('Đặt một giờ để mọi người cùng vào');
    await click('Đặt lịch');
    const send = () =>
        click(
            document.querySelector<HTMLElement>('[role=dialog] [type=submit]')!,
        );
    await send();
    expect(text()).toContain('Đặt tên cho buổi học.');
    await write(labelled('Tên buổi học'), ' Luyện Đọc ');
    await write(labelled('Bắt đầu'), '2027-01-07T20:00');
    await write(labelled('Kéo dài (phút)'), '5');
    await send();
    expect(text()).toContain('Nhập số từ 10 đến 480.');
    expect(plans.savePlan).not.toHaveBeenCalled();
    await write(labelled('Kéo dài (phút)'), '90');
    await click('Chọn đề làm chung');
    await click('Đọc A');
    await send();
    expect(plans.savePlan).toHaveBeenCalledWith(
        'room-1',
        {
            title: 'Luyện Đọc',
            startsAt: new Date('2027-01-07T20:00').toISOString(),
            minutes: 90,
            repeats: 'NONE',
            testId: 'test-1',
        },
        undefined,
    );
    expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('keeps the plan open and says why it could not be saved', async () => {
    plans.savePlan.mockRejectedValue(new ApiError(409, 'TOO_MANY_PLANS'));
    plans.getPlans.mockResolvedValue([plan('a', { title: 'Tối nay' })]);
    await open(planning);
    await click('Thao tác với Tối nay');
    await click('Sửa');
    expect(labelled('Tên buổi học').value).toBe('Tối nay');
    await click('Lưu');
    expect(plans.savePlan.mock.calls[0][2]).toBe('a');
    expect(text()).toContain('Phòng đã có 20 lịch hẹn.');
});

it('sets a reminder, and only the host changes plans', async () => {
    rooms.getRoom.mockResolvedValue(room({ host: false }));
    plans.getPlans.mockResolvedValue([plan('a', { title: 'Tối nay' })]);
    await open(planning);
    expect(button('Đặt lịch')).toBeUndefined();
    expect(button('Thao tác với Tối nay')).toBeUndefined();
    await click('Nhắc tôi về Tối nay');
    expect(plans.remind).toHaveBeenCalledWith('room-1', 'a', true);
    expect(toast.success).toHaveBeenCalledOnce();
});

it('shares a score only when the learner says so, and takes it back', async () => {
    plans.getPlans.mockResolvedValue([
        plan('a', {
            test: { id: 'test-1', title: 'Đọc A' },
            boardSince: '2026-12-26T01:00:00Z',
        }),
    ]);
    plans.findAttempt.mockResolvedValue({ id: 'attempt-1' });
    await open(planning);
    expect(button('Mở đề: Đọc A')!.getAttribute('href')).toBe(
        '/practice/test-1',
    );
    expect(text()).toContain('Chưa ai chia sẻ điểm.');
    expect(plans.shareScore).not.toHaveBeenCalled();
    const row = {
        displayName: 'An',
        userId: 'me',
        me: true,
        attemptId: 'attempt-1',
        scores: [
            { skill: 'READING', rawScore: 30, maxScore: 40, scaledScore: 7.5 },
        ],
    };
    plans.getScores.mockResolvedValue([
        row,
        {
            ...row,
            userId: 'b',
            displayName: 'Bình',
            me: false,
            attemptId: 'attempt-2',
            scores: [],
        },
    ]);
    await click('Chia sẻ điểm');
    expect(plans.shareScore).toHaveBeenCalledWith('room-1', 'a', 'attempt-1');
    expect(text()).toContain('Đọc 7.5');
    expect(text()).toContain('BìnhĐang chấm');
    expect(button('Đổi sang bài mới nhất')).toBeUndefined();
    await click('Gỡ điểm của tôi');
    expect(plans.shareScore).toHaveBeenLastCalledWith('room-1', 'a', null);
});

it('ranks who focused the most this week', async () => {
    stats.getRanking.mockResolvedValue([
        { userId: 'b', displayName: 'Bình', me: false, seconds: 12_000 },
        { userId: 'me', displayName: 'An', me: true, seconds: 40 },
    ]);
    await open(people);
    expect(text()).toContain('1Bình3 giờ 20 phút');
    expect(text()).toContain('2An (bạn)Chưa tới 1 phút');
});

it('keeps what is typed when it no longer is an answer', async () => {
    chat.getMessages.mockResolvedValue([message('m1', 'b', 'Tối nay nhé?')]);
    await open(chatting);
    await click('Trả lời Bình');
    await write(box('Viết tin nhắn'), 'Ừ');
    await click('Bỏ trả lời');
    expect(chat.sendMessage).not.toHaveBeenCalled();
    expect(box('Viết tin nhắn').value).toBe('Ừ');
    expect(document.activeElement).toBe(box('Viết tin nhắn'));
});

const reason = (value: string) =>
    document.querySelector<HTMLElement>(`[role=radio][value=${value}]`)!;
it('reports a message, which then is gone for the reporter', async () => {
    chat.getMessages.mockResolvedValue([message('m1', 'b', 'Mua hàng đi')]);
    await open(chatting);
    await click('Thao tác khác');
    expect(button('Xoá')).toBeDefined();
    await click('Báo cáo tin này');
    expect(text()).toContain('Báo cáo tin nhắn của Bình');
    expect(button('Gửi báo cáo')!.disabled).toBe(true);
    await click(reason('SPAM'));
    await write(
        document.querySelector<HTMLTextAreaElement>('#report-note')!,
        ' Quảng cáo ',
    );
    chat.getMessages.mockResolvedValue([]);
    await click('Gửi báo cáo');
    expect(reports.sendReport).toHaveBeenCalledWith('room-1', {
        userId: null,
        messageId: 'm1',
        reason: 'SPAM',
        note: 'Quảng cáo',
    });
    expect(text()).not.toContain('Mua hàng đi');
});

it('reports a person or the room itself', async () => {
    rooms.getRoom.mockResolvedValue(room({ host: false }));
    rooms.getPeople.mockResolvedValue([
        person('me', 'An', { me: true }),
        person('b', 'Bình', { role: 'HOST' }),
    ]);
    await open(people);
    await click('Thao tác với Bình');
    await click('Báo cáo');
    await click(reason('HARASSMENT'));
    reports.sendReport.mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED'));
    await click('Gửi báo cáo');
    expect(text()).toContain('Báo cáo Bình');
    await click('Gửi báo cáo');
    expect(reports.sendReport).toHaveBeenLastCalledWith('room-1', {
        userId: 'b',
        messageId: null,
        reason: 'HARASSMENT',
        note: null,
    });
    await click('Thêm');
    await click('Báo cáo phòng');
    await click(reason('OTHER'));
    await click('Gửi báo cáo');
    expect(reports.sendReport.mock.calls.at(-1)![1]).toMatchObject({
        userId: null,
        messageId: null,
    });
});

it('tells of a study time on any page, without being in a room', async () => {
    features.reminded = true;
    history.replaceState(null, '', '/review');
    await render(<RoomLive>Ôn từ</RoomLive>, me);
    await frame({
        type: 'reminder',
        data: {
            roomId: 'room-1',
            roomName: 'Tối thứ Năm',
            title: 'Luyện Đọc',
            startsAt: '2026-12-26T13:00:00Z',
        },
    });
    expect(toast.success.mock.calls[0][0]).toBe('Luyện Đọc sắp bắt đầu');
    expect(toast.success.mock.calls[0][1]).toContain('phòng Tối thứ Năm');
    expect(line.sent).toEqual([]);
});

it('leaves a room that an administrator closed', async () => {
    await open();
    await frame({ type: 'removed', topic: 'room:room-1', reason: 'MODERATED' });
    expect(router.push).toHaveBeenCalledWith('/rooms');
    expect(toast.error.mock.calls[0][1]).toContain('Quản trị viên');
});

it.each([
    ['Mời vào phòng', people],
    ['Đổi giờ', undefined],
])('gives the focus back to the button of "%s"', async (label, tool) => {
    await open(tool);
    const opener = button(label)!;
    opener.focus();
    await click(label);
    expect(opener).not.toBe(document.activeElement);
    await press('Escape');
    await settle();
    expect(document.activeElement).toBe(opener);
});

it('opens one thing at a time and keeps a half-written message', async () => {
    await open(chatting);
    const panel = document.querySelector('aside')!;
    expect(document.activeElement).toBe(panel);
    expect(panel.getAttribute('aria-label')).toBe('Trò chuyện');
    await write(box('Viết tin nhắn'), 'Mai học');
    await click(planning);
    expect(panel.getAttribute('aria-label')).toBe('Lịch học chung');
    expect(box('Viết tin nhắn').closest('[hidden]')).not.toBeNull();
    await press('Escape');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(button(planning));
    await click(chatting);
    expect(box('Viết tin nhắn').value).toBe('Mai học');
});

it('counts new messages on the closed chat, until they are read', async () => {
    rooms.listRooms.mockResolvedValue([card({ unread: 3 })]);
    chat.getMessages.mockResolvedValue([message('m3', 'b', 'Vào học thôi')]);
    await open();
    expect(chat.markRead).not.toHaveBeenCalled();
    rooms.listRooms.mockResolvedValue([card()]);
    await click('Trò chuyện, 3 tin mới');
    expect(chat.markRead).toHaveBeenCalledWith('room-1', 'm3');
    expect(button('Trò chuyện, 3 tin mới')).toBeUndefined();
});

it('leaves only the clock while the learner focuses', async () => {
    vi.useFakeTimers();
    try {
        const running = (phase: 'FOCUS' | 'SHORT_BREAK') =>
            timer({
                status: 'RUNNING',
                phase,
                runningSince: new Date().toISOString(),
                endsAt: new Date(Date.now() + 600_000).toISOString(),
            });
        study.getTimer.mockResolvedValue(running('FOCUS'));
        await open();
        const quiet = () =>
            document.querySelector('main')!.hasAttribute('data-quiet');
        const wait = () => act(() => vi.advanceTimersByTimeAsync(4_500));
        expect(quiet()).toBe(false);
        await wait();
        expect(quiet()).toBe(true);
        await press('Tab');
        expect(quiet()).toBe(false);
        // Nothing disappears next to what somebody is reading.
        await click(people);
        await wait();
        expect(quiet()).toBe(false);
        await press('Escape');
        await wait();
        expect(quiet()).toBe(true);
        study.getTimer.mockResolvedValue(running('SHORT_BREAK'));
        await frame({ type: 'changed', topic: 'room:room-1', part: 'TIMER' });
        expect(quiet()).toBe(false);
    } finally {
        vi.useRealTimers();
    }
});

it('shows the first open task under the clock and ticks it off', async () => {
    study.getTasks.mockResolvedValue([task('a', { done: true }), task('b')]);
    await open();
    await click('Xong việc Việc b');
    expect(study.saveTask.mock.calls[0][0]).toMatchObject({
        id: 'b',
        done: true,
    });
});

it('sets the clock to one of the usual lengths', async () => {
    study.setTimer.mockResolvedValue(timer({ focusMinutes: 50 }));
    await open();
    await click('Đổi giờ');
    await click('50 phút học, 10 phút nghỉ, nghỉ dài 20 phút');
    await click(
        document.querySelector<HTMLElement>('[role=dialog] [type=submit]')!,
    );
    expect(study.setTimer.mock.calls[0][1]).toMatchObject({
        focusMinutes: 50,
        shortBreakMinutes: 10,
        longBreakMinutes: 20,
        rounds: 4,
    });
});

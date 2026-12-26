import { vi } from 'vitest';
import type { Message } from '@/features/room/api/chat';
import type { Room, RoomCard, RoomPerson } from '@/features/room/api/rooms';
import type { Task, Timer } from '@/features/room/api/study';

/** Stand in for the API modules: `vi.mock('@/features/room/api/rooms', async () => (await import('./fakes')).rooms)`. */
export const rooms = {
    listRooms: vi.fn(),
    discoverRooms: vi.fn(),
    getRoom: vi.fn(),
    findRoom: vi.fn(),
    openRoom: vi.fn(),
    changeRoom: vi.fn(),
    closeRoom: vi.fn(),
    joinRoom: vi.fn(),
    renewCode: vi.fn(),
    getPeople: vi.fn(),
    removePerson: vi.fn(),
    handOver: vi.fn(),
    getBans: vi.fn(),
    liftBan: vi.fn(),
    getInvites: vi.fn(),
    invite: vi.fn(),
    dropInvite: vi.fn(),
    getFriends: vi.fn(),
};
export const study = {
    getTimer: vi.fn(),
    pressTimer: vi.fn(),
    setTimer: vi.fn(),
    getStudy: vi.fn(),
    pressAlone: vi.fn(),
    setAlone: vi.fn(),
    getTasks: vi.fn(),
    addTask: vi.fn(),
    saveTask: vi.fn(),
    deleteTask: vi.fn(),
    getSharedTasks: vi.fn(),
};
export const chat = {
    pageSize: 50,
    getMessages: vi.fn(),
    sendMessage: vi.fn(),
    editMessage: vi.fn(),
    deleteMessage: vi.fn(),
    react: vi.fn(),
    markRead: vi.fn(),
};

export const room = (change: Partial<Room> = {}): Room =>
    ({
        id: 'room-1',
        name: 'Tối thứ Năm',
        description: 'Đọc cùng nhau',
        code: 'ABCDEFGH',
        privacy: 'PRIVATE',
        maxMembers: 8,
        host: true,
        ...change,
    }) as Room;

export const card = (change: Partial<RoomCard> = {}): RoomCard =>
    ({
        id: 'room-1',
        name: 'Tối thứ Năm',
        description: null,
        privacy: 'PUBLIC',
        hostName: 'An',
        members: 2,
        maxMembers: 8,
        present: 1,
        joined: true,
        unread: 0,
        ...change,
    }) as RoomCard;

export const person = (
    userId: string,
    displayName: string,
    change: Partial<RoomPerson> = {},
): RoomPerson =>
    ({
        userId,
        displayName,
        handle: null,
        avatarUrl: null,
        role: 'MEMBER',
        present: true,
        activity: null,
        me: false,
        ...change,
    }) as RoomPerson;

export const timer = (change: Partial<Timer> = {}): Timer =>
    ({
        mode: 'POMODORO',
        status: 'IDLE',
        phase: 'FOCUS',
        round: 1,
        rounds: 4,
        phaseSeconds: 1500,
        elapsedMillis: 0,
        runningSince: null,
        endsAt: null,
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        guestsControl: false,
        mayControl: true,
        version: 0,
        now: new Date().toISOString(),
        ...change,
    }) as Timer;

export const task = (id: string, change: Partial<Task> = {}): Task =>
    ({
        id,
        title: `Việc ${id}`,
        day: '2026-12-26',
        roomId: null,
        done: false,
        ...change,
    }) as Task;

export const message = (
    id: string,
    userId: string,
    content: string,
    change: Partial<Message> = {},
): Message =>
    ({
        id,
        userId,
        displayName: userId === 'me' ? 'An' : 'Bình',
        content,
        replyTo: null,
        reactions: [],
        deleted: false,
        editedAt: null,
        createdAt: new Date().toISOString(),
        ...change,
    }) as Message;

/** A learner with one room, nobody else in it, and a clock that has not started. */
export function reset() {
    for (const api of [rooms, study, chat])
        for (const fn of Object.values(api))
            if (typeof fn === 'function') fn.mockReset().mockResolvedValue([]);
    rooms.getRoom.mockResolvedValue(room());
    rooms.discoverRooms.mockResolvedValue({
        rooms: [],
        page: 0,
        size: 20,
        total: 0,
    });
    rooms.getPeople.mockResolvedValue([
        person('me', 'An', { me: true, role: 'HOST' }),
    ]);
    study.getTimer.mockResolvedValue(timer());
    study.getStudy.mockResolvedValue({
        timer: timer(),
        session: null,
        todaySeconds: 4_500,
        now: new Date().toISOString(),
    });
}

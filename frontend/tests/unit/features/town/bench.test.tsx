// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Bench } from '@/features/town/components/bench';
import type { Ears } from '@/features/town/live/voice';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, text, write } from '../../render';

const line = vi.hoisted(() => ({
    hear: new Set<(frame: object) => void>(),
    sent: [] as Record<string, unknown>[],
}));
vi.mock('@/lib/live/live', () => ({
    live: {
        hold: () => () => {},
        join: () => () => {},
        listen: (listener: (frame: object) => void) => {
            line.hear.add(listener);
            return () => line.hear.delete(listener);
        },
        send: (frame: Record<string, unknown>) => line.sent.push(frame),
    },
    useLive: (pick: (now: object) => unknown) => pick({ state: 'open' }),
}));
const api = vi.hoisted(() => ({
    enterAlley: vi.fn(),
    leaveAlley: vi.fn(async () => {}),
    getPeople: vi.fn(),
    chooseNameOnly: vi.fn(async () => {}),
}));
vi.mock('@/features/town/live/api', () => api);
const chat = vi.hoisted(() => ({
    pageSize: 50,
    getMessages: vi.fn(async () => []),
    sendMessage: vi.fn(async (_: string, draft: object) => ({
        ...draft,
        id: '9',
        userId: 'me',
        displayName: 'Tôi',
    })),
}));
vi.mock('@/features/room/api/chat', () => chat);
/** The voice has tests of its own; here it only has to know where you sit. */
let ears: Ears | undefined;
vi.mock('@/features/town/components/voice', () => ({
    Wave: () => null,
    Voice: ({ town, touch }: { town: Ears; touch: boolean }) => {
        ears = town;
        return <p>{touch ? 'chạm' : 'V'}</p>;
    },
}));

const topic = 'alley:a1';
const person = (userId: string, displayName: string) => ({
    userId,
    displayName,
    me: userId === 'me',
    nameOnly: false,
    handle: null,
    streak: 3,
    division: null,
    planCode: null,
    friend: false,
    muted: false,
    canChoose: true,
    speaking: null,
    place: null,
});
const at = (id: string, x: number, z: number) => ({
    id,
    place: 'ALLEY',
    x,
    z,
    face: 0,
    pace: 0,
    air: 0,
    seat: id === 'me',
});
const { render } = setup();
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const hear = (frame: object) =>
    act(async () => line.hear.forEach((listener) => listener(frame)));

async function sit(locked = false) {
    api.enterAlley.mockResolvedValue({
        id: 'a1',
        visitId: 'v1',
        userId: 'me',
        limit: 12,
        calls: true,
        locked,
    });
    await render(<Bench fallback={<p>cần chuột</p>} />);
    await later(10);
    await hear({ type: 'joined', topic });
    await hear({
        type: 'people',
        topic,
        data: [at('me', -10, -51), at('lan', -12, -47), at('minh', 0, 0)],
    });
    await later(1_100);
}

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    line.sent = [];
    api.getPeople.mockResolvedValue([
        person('me', 'Tôi'),
        person('lan', 'Lan'),
        person('minh', 'Minh'),
    ]);
});
afterEach(() => vi.useRealTimers());

it('says who can hear you and who is elsewhere', async () => {
    await sit();
    const [near, far] = [...document.querySelectorAll('section ul')].map(
        ({ textContent }) => textContent,
    );
    expect(near).toBe('BạnLan🔥3');
    expect(far).toBe('Minh🔥3');
    await hear({ type: 'people', topic, data: [at('lan', 0, 0)] });
    await later(1_600);
    expect(text()).toContain('Chưa có ai ở gần.');
});

it('listens from the seat the server gave', async () => {
    await sit();
    expect(ears!.player).toMatchObject({ x: -10, z: -51 });
    // Looking the way the body does, which is the other way round for a camera.
    expect(ears!.controls.look.yaw).toBeCloseTo(Math.PI);
    expect(text()).toContain('chạm');
});

it('writes and waves without a keyboard', async () => {
    await sit();
    await write(document.querySelector('input')!, 'Chào hẻm');
    await click('Gửi');
    expect(chat.sendMessage.mock.calls[0]).toEqual([
        'a1',
        expect.objectContaining({ content: 'Chào hẻm' }),
    ]);
    // The box stays for the next words.
    expect(document.querySelector('input')!.value).toBe('');
    await click('Vẫy tay');
    expect(line.sent.at(-1)).toMatchObject({
        type: 'gesture',
        gesture: 'WAVE',
    });
    await hear({
        type: 'gesture',
        topic,
        data: { id: 'lan', gesture: 'CLAP' },
    });
    expect(text()).toContain('👏');
});

it('offers the same about people as a sign does', async () => {
    await sit();
    await click('Lan: xem việc bạn làm được');
    expect(
        [...document.querySelectorAll('[role=menuitem]')].map(
            ({ textContent }) => textContent,
        ),
    ).toEqual(['Kết bạn', 'Tắt tiếng người này', 'Chặn', 'Báo cáo']);
});

it('shows the board only while somebody waits', async () => {
    await sit();
    expect(text()).not.toContain('Phòng nói gọi tên');
    api.getPeople.mockResolvedValue([
        person('me', 'Tôi'),
        { ...person('lan', 'Lan'), speaking: 'CALLED' },
    ]);
    await hear({ type: 'changed', topic, part: 'PEOPLE' });
    await later(20);
    expect(text()).toContain('Mời Lan vào phòng!');
    await click('👏 Cổ vũ');
    expect(line.sent.at(-1)).toMatchObject({ gesture: 'CLAP' });
});

it('tells who was reported why they cannot write', async () => {
    await sit(true);
    expect(document.querySelector('input')).toBeNull();
    expect(text()).toContain('nhiều người đã báo cáo bạn');
});

it('says what it always said when the alley is closed', async () => {
    api.enterAlley.mockRejectedValue(new ApiError(403, 'FEATURE_OFF'));
    await render(<Bench fallback={<p>cần chuột</p>} />);
    await later(10);
    expect(text()).toBe('cần chuột');
    expect(button('Gửi')).toBeUndefined();
});

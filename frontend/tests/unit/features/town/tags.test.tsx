// @vitest-environment jsdom
import { act } from 'react';
import { PerspectiveCamera } from 'three';
import { beforeEach, expect, it, vi } from 'vitest';
import { Company } from '@/features/town/components/company';
import { Tags } from '@/features/town/components/tags';
import { createTown, type TownState } from '@/features/town/engine/town';
import type { Message } from '@/features/room/api/chat';
import type { AlleyPerson } from '@/features/town/live/api';
import { createCrowd, type Walker } from '@/features/town/live/crowd';
import { placePins, type Pins } from '@/features/town/live/pins';
import { createSayings, type Sayings } from '@/features/town/live/sayings';
import type { StrollView } from '@/features/town/hooks/use-stroll';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import { button, click, settle, setup, text } from '../../render';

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
    useLive: (pick: (now: object) => unknown) => pick({ state: 'open' }),
}));
const api = vi.hoisted(() => ({
    getPeople: vi.fn(),
    chooseNameOnly: vi.fn(async () => {}),
}));
vi.mock('@/features/town/live/api', () => api);
const calls = vi.hoisted(() => ({
    hidePerson: vi.fn(async () => {}),
    showPerson: vi.fn(async () => {}),
    blockPerson: vi.fn(async () => {}),
}));
vi.mock('@/features/room/api/call', () => calls);
const friends = vi.hoisted(() => ({ changeFriend: vi.fn(async () => {}) }));
vi.mock('@/features/community/api/friends', () => friends);

const lan: AlleyPerson = {
    userId: 'lan',
    displayName: 'Lan',
    me: false,
    nameOnly: false,
    handle: 'lan-page',
    streak: 12,
    division: 'GOLD',
    planCode: 'PRO',
    speaking: null,
    place: null,
    friend: false,
    muted: false,
    canChoose: false,
};
const shy: AlleyPerson = {
    ...lan,
    userId: 'shy',
    displayName: 'Minh',
    nameOnly: true,
    handle: null,
    streak: null,
    division: null,
    planCode: null,
};
const me = { ...lan, userId: 'me', displayName: 'Tôi', me: true };

const { render } = setup();
let pins: Pins;
let sayings: Sayings;
const signs = () =>
    render(
        <Tags
            alleyId="a1"
            me="me"
            ids={['lan', 'shy', 'me']}
            pins={pins}
            sayings={sayings}
        />,
    );
const open = (name: string) => click(`${name}: xem việc bạn làm được`);
const choices = () =>
    [...document.querySelectorAll('[role=menuitem]')].map(
        ({ textContent }) => textContent,
    );

beforeEach(() => {
    vi.clearAllMocks();
    pins = new Map();
    sayings = createSayings();
    api.getPeople.mockResolvedValue([me, lan, shy]);
});

it('says streak, league and plan in words, and nothing but a name for who wants that', async () => {
    await signs();
    expect([...pins.keys()].sort()).toEqual(['lan', 'shy']);
    expect(pins.get('lan')!.textContent).toBe('Lan🔥12VàngPro');
    expect(pins.get('shy')!.textContent).toBe('Minh');
    expect(text()).not.toContain('Tôi');
});

it('offers a page and friendship only where there is something to see', async () => {
    await signs();
    await open('Lan');
    expect(choices()).toEqual([
        'Xem trang cá nhân',
        'Kết bạn',
        'Tắt tiếng người này',
        'Chặn',
        'Báo cáo',
    ]);
    await click('Kết bạn');
    expect(friends.changeFriend).toHaveBeenCalledWith(
        { id: 'lan', action: 'request' },
        expect.anything(),
    );
    await open('Minh');
    expect(choices()).toEqual(['Tắt tiếng người này', 'Chặn', 'Báo cáo']);
});

it('mutes, and blocks after asking', async () => {
    await signs();
    await open('Lan');
    await click('Tắt tiếng người này');
    expect(calls.hidePerson).toHaveBeenCalledWith('a1', 'lan');
    await open('Lan');
    await click('Chặn');
    expect(calls.blockPerson).not.toHaveBeenCalled();
    expect(text()).toContain('Chặn Lan?');
    await click('Chặn');
    expect(calls.blockPerson).toHaveBeenCalledWith('lan');
});

it('asks again when the server says people changed', async () => {
    await signs();
    api.getPeople.mockResolvedValue([{ ...lan, displayName: 'Lan Chi' }]);
    await act(async () =>
        line.hear?.({ type: 'changed', topic: 'alley:a1', part: 'PEOPLE' }),
    );
    await settle();
    expect(pins.get('lan')!.textContent).toContain('Lan Chi');
});

const inside = {
    state: 'inside',
    visit: { id: 'a1' },
    people: [],
} as unknown as StrollView;

it('lets you show your name only', async () => {
    api.getPeople.mockResolvedValue([{ ...me, canChoose: true }]);
    await render(<Company stroll={inside} />);
    expect(button('Chỉ hiện tên')!.getAttribute('aria-pressed')).toBe('false');
    await click('Chỉ hiện tên');
    expect(api.chooseNameOnly).toHaveBeenCalledWith(true, expect.anything());
});

it('explains why there is nothing to choose while your page is hidden', async () => {
    api.getPeople.mockResolvedValue([{ ...me, nameOnly: true }]);
    await render(<Company stroll={inside} />);
    expect(text()).toContain('Trang cá nhân đang ẩn');
    expect(button('Chỉ hiện tên')).toBeUndefined();
});

it('puts signs over heads: short from 12 m, gone from 25 m, behind you and through walls', () => {
    const town: TownState = createTown({ alley, cafe }, true);
    const crowd = createCrowd(() => 0);
    const { x, z } = town.player;
    const at = (id: string, away: number, more: Partial<Walker> = {}) => ({
        id,
        place: 'ALLEY' as const,
        x,
        z: z - away,
        face: 0,
        pace: 0,
        air: 0,
        seat: false,
        ...more,
    });
    crowd.hear([
        at('near', 5),
        at('far', 13),
        at('gone', 26),
        at('behind', -9),
        at('inside', 5, { place: 'CAFE' }),
    ]);
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    camera.position.set(x, 1.4, z + 4);
    for (const id of crowd.ids()) pins.set(id, document.createElement('div'));
    placePins(pins, crowd, town, camera, { width: 1600, height: 900 });
    const shown = (id: string) => pins.get(id)!.style.visibility === 'visible';
    expect(crowd.ids().filter(shown)).toEqual(['far', 'near']);
    expect(pins.get('near')!.style.transform).toMatch(/^translate\(800px, /);
    expect(pins.get('near')!.hasAttribute('data-far')).toBe(false);
    expect(pins.get('far')!.hasAttribute('data-far')).toBe(true);
    expect(Number(pins.get('near')!.style.zIndex)).toBeGreaterThan(
        Number(pins.get('far')!.style.zIndex),
    );
    town.dispose();
});

it('shows words over the head of who said them, yours too', async () => {
    await signs();
    const said = (id: string, userId: string, content: string) =>
        act(async () =>
            sayings.hear({
                id,
                userId,
                content,
                deleted: false,
                editedAt: null,
            } as Message),
        );
    await said('1', 'lan', 'Chào bạn');
    await said('2', 'me', 'Chào Lan');
    expect(pins.get('lan')!.textContent).toMatch(/^Chào bạn/);
    expect(pins.get('me')!.textContent).toBe('Chào Lan');
    await act(async () => sayings.see('shy', 'HEART'));
    expect(
        pins
            .get('shy')!
            .querySelector('[role=img]')!
            .getAttribute('aria-label'),
    ).toBe('Thả tim');
    await act(async () => sayings.clear());
    expect(pins.has('me')).toBe(false);
});

it('says who waits for the speaking room, is called, or came out', async () => {
    api.getPeople.mockResolvedValue([
        { ...lan, speaking: 'WAITING', place: 2 },
        { ...shy, nameOnly: false, speaking: 'CALLED' },
    ]);
    await signs();
    expect(pins.get('lan')!.textContent).toContain('Chờ phòng nói · thứ 2');
    expect(pins.get('shy')!.textContent).toContain('Tới lượt');
});

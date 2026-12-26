// @vitest-environment jsdom
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AlonePage } from '@/features/room/components/alone-page';
import { SpacePanel } from '@/features/room/components/space-panel';
import { collection, firstScene } from '@/features/room/scene-collection';
import {
    drawings,
    useRoomPreferences,
} from '@/features/room/stores/room-preferences';
import { useRoomSession } from '@/features/room/stores/room-session';
import { findCode } from '@/features/room/utils/messages';
import { toMusic } from '@/features/room/utils/music';
import { attach, button, click, setup, text, write } from '../../render';
import { reset, study, timer } from './fakes';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const pictures = vi.hoisted(() => ({
    listPictures: vi.fn(),
    addPicture: vi.fn(),
    removePicture: vi.fn(),
}));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/lib/rooms/use-room-features', () => ({
    useRoomFeatures: () => ({ rooms: true, calls: false, pending: false }),
}));
vi.mock('@/features/room/live/own-pictures', () => pictures);
vi.mock(
    '@/features/room/api/study',
    async () => (await import('./fakes')).study,
);

const { render } = setup();
const me = { id: 'me', profile: { timezone: 'Asia/Ho_Chi_Minh' } };
const scene = () => useRoomPreferences.getState().scene;
const field = <T extends HTMLElement = HTMLInputElement>(label: string) =>
    document.querySelector<T>(`[aria-label="${label}"]`)!;
const music = 'Dán link YouTube, Spotify…';

beforeEach(() => {
    vi.clearAllMocks();
    reset();
    localStorage.clear();
    useRoomPreferences.setState({
        ...useRoomPreferences.getInitialState(),
        scene: 'rain',
    });
    pictures.listPictures.mockResolvedValue([]);
});

it('holds only pictures that exist, load fast and say who made them', () => {
    const folder = join(import.meta.dirname, '../../../../public/scenes');
    const files = readdirSync(folder).filter((file) => file !== '.gitkeep');
    expect(collection.map(({ file }) => file).sort()).toEqual(files.sort());
    for (const { file, name, by } of collection) {
        expect(file).toMatch(/^[a-z0-9-]+\.(webp|jpe?g|avif)$/);
        expect(statSync(join(folder, file)).size).toBeLessThan(1_500_000);
        expect(name.vi && name.en && by).toBeTruthy();
    }
    expect([
        ...drawings,
        ...collection.map(({ file }) => `photo:${file}`),
    ]).toContain(firstScene);
});

it('starts with Trang An and lets learners choose another photo', async () => {
    expect(useRoomPreferences.getInitialState().scene).toBe(
        'photo:trang-an.webp',
    );
    await render(<SpacePanel />, me);
    await click('Đà Lạt');
    expect(scene()).toBe('photo:da-lat.webp');
    expect(field('Độ tối')).not.toBeNull();
});

it('changes the picture and remembers it', async () => {
    await render(<SpacePanel />, me);
    expect(field('Độ tối')).toBeNull();
    await click('Phố đêm');
    expect(scene()).toBe('night');
    // Pressing the chosen one again must not leave the learner without any.
    await click('Phố đêm');
    expect(scene()).toBe('night');
    expect(localStorage.getItem('bandup.study-room')).toContain('night');
});

it('takes a picture of the learner, darkens it and lets it go again', async () => {
    const mine = { id: 'p1', url: 'blob:p1' };
    pictures.addPicture.mockResolvedValue(mine);
    await render(<SpacePanel />, me);
    expect(pictures.listPictures).toHaveBeenCalledWith('me');
    pictures.listPictures.mockResolvedValue([mine]);
    const file = new File(['x'], 'da-lat.jpg', { type: 'image/jpeg' });
    await attach(field('Thêm ảnh của bạn'), file);
    expect(pictures.addPicture).toHaveBeenCalledWith('me', file);
    expect(scene()).toBe('own:p1');
    expect(document.querySelector('img')!.src).toBe('blob:p1');
    expect(field('Độ tối')).not.toBeNull();
    pictures.listPictures.mockResolvedValue([]);
    await click('Xoá Ảnh của bạn 1');
    expect(pictures.removePicture.mock.calls[0][0]).toBe('p1');
    expect(scene()).toBe(firstScene);
});

it('says when a file is not a picture', async () => {
    pictures.addPicture.mockRejectedValue(new Error('not a picture'));
    await render(<SpacePanel />, me);
    await attach(field('Thêm ảnh của bạn'), new File(['x'], 'bai-tap.pdf'));
    expect(toast.error.mock.calls[0][0]).toBe('Không mở được ảnh này');
    expect(scene()).toBe('rain');
});

it('keeps links to music, once each', async () => {
    await render(<SpacePanel />, me);
    const save = async (link: string) => {
        await write(field(music), link);
        await click('Lưu link nhạc');
    };
    await save('javascript:alert(1)');
    expect(text()).toContain('Đây chưa phải là một link.');
    await save('youtu.be/jfKfPfyJRdk');
    await save('https://youtu.be/jfKfPfyJRdk');
    expect(useRoomPreferences.getState().music).toEqual([
        'https://youtu.be/jfKfPfyJRdk',
    ]);
    const link = document.querySelector('a[target=_blank]')!;
    expect(link.textContent).toContain('YouTube');
    expect(link.getAttribute('rel')).toContain('noopener');
    await click('Xoá link https://youtu.be/jfKfPfyJRdk');
    expect(useRoomPreferences.getState().music).toEqual([]);
});

it.each([
    ['https://open.spotify.com/playlist/1?si=2', 'Spotify', '/playlist/1?si=2'],
    ['www.nhaccuatui.com', 'nhaccuatui.com', ''],
    ['data:text/html,x', null, null],
    ['nhạc lofi', null, null],
    ['localhost', null, null],
])('reads "%s" as music from %s', (typed, site, rest) => {
    const found = toMusic(typed);
    expect(found?.site ?? null).toBe(site);
    expect(found?.rest ?? null).toBe(rest);
});

it.each([
    ['abcd efgh', { code: 'ABCDEFGH', linked: false }],
    [
        'https://bandup.vn/rooms/join/abcd2345?x=1',
        { code: 'ABCD2345', linked: true },
    ],
    ['Luyện nghe', null],
    ['VSTEP B2 tối thứ Năm', null],
])('finds the code in "%s"', (typed, found) =>
    expect(findCode(typed)).toEqual(found),
);

it('gives somebody alone the same clock, tasks and space', async () => {
    study.getStudy.mockResolvedValue({
        timer: timer({ status: 'PAUSED', elapsedMillis: 60_000 }),
        session: null,
        todaySeconds: 0,
        now: new Date().toISOString(),
    });
    await render(<AlonePage />, me);
    expect(text()).toContain('24:00');
    expect(useRoomSession.getState().alone).toBe(true);
    expect(button('Trò chuyện')).toBeUndefined();
    await click('Không gian học');
    expect(text()).toContain('Tiếng mưa');
    // Escape closes it wherever the focus went, for example after its button is gone.
    await act(async () =>
        document.body.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        ),
    );
    expect(document.querySelector('aside')!.hidden).toBe(true);
    study.pressAlone.mockResolvedValue(timer({ status: 'RUNNING' }));
    await click('Học tiếp');
    expect(study.pressAlone).toHaveBeenCalledWith('RESUME', 0);
});

// @vitest-environment jsdom
import { PerspectiveCamera } from 'three';
import { expect, it, vi } from 'vitest';
import { Board } from '@/features/town/components/board';
import { createTown } from '@/features/town/engine/town';
import type { AlleyPerson } from '@/features/town/live/api';
import { createCrowd } from '@/features/town/live/crowd';
import { BOARD, placePins } from '@/features/town/live/pins';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import { click, settle, setup, text } from '../../render';

vi.mock('@/lib/live/live', () => ({ live: { listen: () => () => {} } }));
const api = vi.hoisted(() => ({ getPeople: vi.fn() }));
vi.mock('@/features/town/live/api', () => api);

const person = (
    displayName: string,
    speaking: AlleyPerson['speaking'],
    place: number | null = null,
) => ({
    userId: displayName,
    displayName,
    me: displayName === 'Tôi',
    speaking,
    place,
});
const { render } = setup();
const cheer = vi.fn();
const show = async (...people: object[]) => {
    api.getPeople.mockResolvedValue(people);
    await render(<Board alleyId="a1" onCheer={cheer} />);
    await settle();
};

it('names who is called and the next three of this alley', async () => {
    await show(
        person('Minh', 'WAITING', 9),
        person('Tôi', 'WAITING', 2),
        person('Lan', 'CALLED'),
        person('Tuấn', 'WAITING', 5),
        person('Hân', 'WAITING', 4),
        person('Việt', null),
        person('Mai', 'DONE'),
    );
    expect(text()).toContain('Mời Lan vào phòng!');
    expect(
        [...document.querySelectorAll('li')].map((li) => li.textContent),
    ).toEqual(['2. bạn', '4. Hân', '5. Tuấn']);
    await click('👏 Cổ vũ');
    expect(cheer).toHaveBeenCalledOnce();
});

it('says so when nobody waits', async () => {
    await show(person('Mai', 'DONE'));
    expect(text()).toContain('Chưa ai trong hẻm chờ phòng nói.');
    expect(document.querySelector('button')).toBeNull();
});

it('hangs over the well, for who is near it', () => {
    const town = createTown({ alley, cafe }, true);
    const pin = document.createElement('div');
    const look = (x: number, z: number) => {
        Object.assign(town.player, { x, z });
        const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
        camera.position.set(x, 3, z);
        camera.lookAt(-14.3, 3, -46.2);
        const size = { width: 1600, height: 900 };
        placePins(new Map([[BOARD, pin]]), createCrowd(), town, camera, size);
        return pin.style.visibility;
    };
    expect(look(-10, -46.2)).toBe('visible');
    expect(pin.style.transform).toContain('translate(800px');
    expect(pin.hasAttribute('data-far')).toBe(false);
    expect(look(-1, -46.2)).toBe('visible');
    expect(pin.hasAttribute('data-far')).toBe(true);
    expect(look(2, -46.2)).toBe('hidden');
});

import { expect, it } from 'vitest';
import { createTown } from '@/features/town/engine/town';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import { roomPlace, yardPlace } from './fixtures';

it('moves the player and the camera into another place', () => {
    const town = createTown({ alley: yardPlace, cafe: roomPlace });
    expect(town.place).toBe(yardPlace);
    town.controls.look.yaw = 3;
    town.enter('cafe');
    expect(town.place).toBe(roomPlace);
    expect(town.player).toMatchObject({ x: 0, z: 0, face: Math.PI });
    expect(town.controls.look.yaw).toBe(0);
    town.dispose();
});

it('comes back out where the door is, not where the visit began', () => {
    const arrive = { x: 1, z: 2, face: 0, yaw: 1.5 };
    const alley = { ...yardPlace, arrive };
    const town = createTown({ alley, cafe: roomPlace });
    expect(town.player.x).toBe(yardPlace.spawn.x);
    town.enter('cafe');
    town.enter('alley');
    expect(town.player).toMatchObject({ x: 1, z: 2 });
    expect(town.controls.look.yaw).toBe(1.5);
    town.dispose();
});

it('has a guest only where there is a bar', () => {
    const { bar } = cafe;
    const town = createTown({ alley: yardPlace, cafe: roomPlace });
    expect(town.visit).toBeUndefined();
    town.dispose();
    const open = createTown({ alley, cafe }, false, 1);
    expect(bar).toBeDefined();
    expect(open.visit).toBeDefined();
    open.dispose();
});

import { PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { hear, REACH, SILENT } from '@/features/town/engine/hearing';
import { createPlayer } from '@/features/town/engine/player';
import { createView } from '@/features/town/engine/view';
import { alley } from '@/features/town/maps/alley';

const here = { x: 0, z: 0 };

it('fades to nothing at its reach', () => {
    const loud = (x: number) => hear({ x, z: 0 }, 12, here, 0).volume;
    expect(loud(0)).toBe(1);
    expect(loud(6)).toBeCloseTo(0.25);
    expect(loud(12)).toBe(0);
    expect(loud(40)).toBe(0);
    expect(SILENT.volume).toBe(0);
});

it('is on the side you would turn to', () => {
    // With no turn you look towards -z.
    const side = (x: number, z: number, yaw: number) =>
        hear({ x, z }, 12, here, yaw).pan;
    expect(side(5, 0, 0)).toBeCloseTo(0.8);
    expect(side(5, 0, Math.PI)).toBeCloseTo(-0.8);
    expect(side(0, -5, 0)).toBeCloseTo(0);
    // Turned left to look at it: straight ahead
    expect(side(-5, 0, Math.PI / 2)).toBeCloseTo(0);
    expect(side(0, -5, Math.PI / 2)).toBeCloseTo(0.8);
});

it('is on the side where you see it', () => {
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    const you = { ...createPlayer(alley), x: 0, z: 0 };
    const open = { ...alley, boxes: [], circles: [] };
    for (let i = 0; i < 12; i++) {
        const yaw = (i * Math.PI) / 6;
        const look = { yaw, pitch: 0.3, zoom: 5.4 };
        createView().follow(camera, you, look, 1, open);
        camera.updateMatrixWorld();
        for (const side of [-1, 1]) {
            // Ahead, and a little to one side of what you look at
            const way = yaw - side * 0.3;
            const at = { x: -Math.sin(way) * 6, z: -Math.cos(way) * 6 };
            const seen = new Vector3(at.x, 0.5, at.z).project(camera);
            expect(Math.sign(seen.x)).toBe(side);
            expect(Math.sign(hear(at, 12, you, yaw).pan)).toBe(side);
        }
    }
});

it('does not jump sides as you walk through it', () => {
    const { pan } = hear({ x: 0.1, z: 0 }, 12, here, 0);
    expect(Math.abs(pan)).toBeLessThan(0.1);
});

it('hears the radio from the bend, and not from the well', () => {
    const from = (name: 'radio' | 'well', x: number, z: number) => {
        const all = alley.uses.filter(
            (use) => use.kind === 'sound' && use.name === name,
        );
        expect(all).toHaveLength(1);
        return hear(all[0], REACH[name], { x, z }, 0).volume;
    };
    expect(from('radio', -12, -26.1)).toBeGreaterThan(0.1);
    expect(from('radio', -12, -46)).toBe(0);
    expect(from('well', -12, -46)).toBeGreaterThan(0.1);
    expect(from('well', -12, -26.1)).toBe(0);
});

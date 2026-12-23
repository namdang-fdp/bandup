// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
    Color,
    Mesh,
    Texture,
    type AmbientLight,
    type DirectionalLight,
    type Object3D,
    type Scene,
} from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Alley, Cafe } from '@/features/town/components/places';
import { Sky } from '@/features/town/components/sky';
import { MOODS, type Mood } from '@/features/town/engine/sky';
import { createTown, type TownState } from '@/features/town/engine/town';
import { useDoor } from '@/features/town/hooks/use-door';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import { stage } from './stage';

vi.mock('@/features/town/fonts', () => ({ signFamily: 'Sign' }));
// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

let calm: boolean;
beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    calm = false;
    vi.stubGlobal('matchMedia', () => ({ matches: calm }));
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('a door', () => {
    const enter = vi.fn();
    let root: Root;
    let button: HTMLButtonElement;

    function Door() {
        const { leaving, go } = useDoor({ enter } as unknown as TownState);
        return <button onClick={() => go('cafe')}>{String(leaving)}</button>;
    }
    beforeEach(() => {
        enter.mockClear();
        vi.useFakeTimers();
        const container = document.createElement('div');
        root = createRoot(container);
        act(() => root.render(<Door />));
        button = container.querySelector('button')!;
    });
    afterEach(() => act(() => root.unmount()));
    const press = () => act(() => button.click());
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

    it('is gone through once, however often you press', () => {
        for (let i = 0; i < 3; i++) {
            press();
            wait(40);
        }
        expect(button.textContent).toBe('true');
        expect(enter).not.toHaveBeenCalled();
        wait(1000);
        expect(enter.mock.calls).toEqual([['cafe']]);
        expect(button.textContent).toBe('false');
    });

    it('works again afterwards', () => {
        press();
        wait(300);
        press();
        wait(300);
        expect(enter).toHaveBeenCalledTimes(2);
    });

    it('is forgotten when the page closes', () => {
        press();
        act(() => root.unmount());
        expect(vi.getTimerCount()).toBe(0);
        wait(1000);
        expect(enter).not.toHaveBeenCalled();
    });

    it('opens at once with reduced motion', () => {
        calm = true;
        press();
        expect(enter).toHaveBeenCalledOnce();
        expect(button.textContent).toBe('false');
        press();
        expect(enter).toHaveBeenCalledTimes(2);
    });
});

const newTown = () => createTown({ alley, cafe });
const only = <T extends Object3D>(scene: Scene, type: string) =>
    scene.getObjectsByProperty('type', type)[0] as T;

describe('the light', () => {
    async function lit(mood: Mood) {
        const town = newTown();
        const show = await stage(<Sky mood={mood} town={town} />);
        const ambient = only<AmbientLight>(show.scene, 'AmbientLight');
        const sun = only<DirectionalLight>(show.scene, 'DirectionalLight');
        show.frame();
        return { ...show, town, ambient, sun };
    }

    it('changes at once indoors, and back', async () => {
        const { town, ambient, gl, frame, close } = await lit('dusk');
        const outside = new Color(MOODS.dusk.ambient).getHexString();
        const power = ambient.intensity;
        expect(ambient.color.getHexString()).toBe(outside);
        // Long after the sky has settled
        for (let i = 0; i < 5; i++) frame(1);
        gl.shadowMap.needsUpdate = false;

        town.enter('cafe');
        frame();
        expect(ambient.color.r).toBeGreaterThan(ambient.color.b);
        expect(ambient.intensity).toBeGreaterThan(power);
        expect(gl.shadowMap.needsUpdate).toBe(true);

        town.enter('alley');
        frame();
        expect(ambient.color.getHexString()).toBe(outside);
        expect(ambient.intensity).toBeCloseTo(power);
        await close();
    });

    it('keeps shadows still while you walk indoors', async () => {
        const { town, sun, gl, frame, close } = await lit('noon');
        town.enter('cafe');
        for (let i = 0; i < 5; i++) frame(1);
        const { x, z } = sun.target.position;
        // The middle of the room
        expect(x).toBeCloseTo(-7.3);
        expect(z).toBeCloseTo(-23.25);
        gl.shadowMap.needsUpdate = false;
        town.player.x -= 6;
        frame();
        expect(gl.shadowMap.needsUpdate).toBe(false);
        expect(sun.target.position).toMatchObject({ x, z });
        await close();
    });
});

describe('what you see', () => {
    async function open() {
        const town = newTown();
        const show = await stage(
            <>
                <Alley town={town} />
                <Cafe town={town} />
            </>,
        );
        const { ghost, toon } = town.materials;
        const [outside, inside] = show.scene.children;
        /** Solid things that are drawn: not in a hidden group, not a ghost. */
        const drawn = (group: Object3D) => {
            const found: Mesh[] = [];
            group.traverseVisible((thing) => {
                if (thing instanceof Mesh && thing.material === toon)
                    found.push(thing);
            });
            return found;
        };
        const ghosts = () => {
            const found: Mesh[] = [];
            show.scene.traverseVisible((thing) => {
                if (thing instanceof Mesh && thing.material === ghost)
                    found.push(thing);
            });
            return found;
        };
        const { camera } = show;
        const stand = (x: number, z: number) => {
            camera.position.set(x, 1.5, z);
            show.frame();
        };
        return { ...show, town, outside, inside, drawn, ghosts, stand };
    }

    it('is one place at a time, and the alley through the window', async () => {
        const { town, outside, inside, drawn, stand, close } = await open();
        stand(0, 5);
        const all = drawn(outside).length;
        expect(drawn(inside)).toEqual([]);

        town.enter('cafe');
        stand(-7, -23);
        expect(drawn(inside).length).toBeGreaterThan(4);
        expect(drawn(outside).length).toBeGreaterThan(0);
        expect(drawn(outside).length).toBeLessThan(all);

        town.enter('alley');
        stand(0, 5);
        expect(drawn(outside)).toHaveLength(all);
        expect(drawn(inside)).toEqual([]);
        await close();
    });

    it('takes away the wall you look through in the same frame, but not its shadow', async () => {
        const { town, inside, drawn, ghosts, stand, close } = await open();
        town.enter('cafe');
        stand(-7, -23);
        const all = drawn(inside).length;
        expect(ghosts()).toEqual([]);

        stand(-13.5, -23);
        expect(drawn(inside)).toHaveLength(all - 1);
        expect(ghosts()).toHaveLength(1);
        const [wall] = ghosts();
        expect(wall.castShadow).toBe(true);
        // Layer 1 has no outlines.
        expect(wall.layers.isEnabled(0)).toBe(false);

        stand(-7, -23);
        expect(ghosts()).toEqual([]);
        expect(wall.layers.isEnabled(0)).toBe(true);
        await close();
    });

    it('takes away the yard too when you look in from there', async () => {
        const { town, ghosts, stand, close } = await open();
        town.enter('cafe');
        stand(-7, -18.5);
        expect(ghosts().length).toBeGreaterThan(1);
        town.enter('alley');
        stand(-7, -18.5);
        expect(ghosts()).toEqual([]);
        await close();
    });
});

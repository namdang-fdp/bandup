// @vitest-environment jsdom
import { NextIntlClientProvider } from 'next-intl';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
    Color,
    Mesh,
    Quaternion,
    Raycaster,
    Texture,
    Vector2,
    Vector3,
    type AmbientLight,
    type DirectionalLight,
    type Object3D,
    type Ray,
    type Scene,
} from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cat, Maggie } from '@/features/town/components/neighbours';
import { Alley, Cafe } from '@/features/town/components/places';
import { Scene as Page } from '@/features/town/components/scene';
import { Player } from '@/features/town/components/player';
import { Sky } from '@/features/town/components/sky';
import { Tom } from '@/features/town/components/tom';
import { SILENT } from '@/features/town/engine/hearing';
import { moodNames, MOODS, type Mood } from '@/features/town/engine/sky';
import { PARTS } from '@/features/town/engine/story';
import { createTown, type TownState } from '@/features/town/engine/town';
import { createView } from '@/features/town/engine/view';
import { SIP } from '@/features/town/engine/visit';
import { hiddenSides } from '@/features/town/engine/walk';
import { useDoor } from '@/features/town/hooks/use-door';
import { toZones } from '@/features/town/kit/assemble';
import { alley } from '@/features/town/maps/alley';
import { cafe, cafeMap } from '@/features/town/maps/cafe';
import messages from '../../../../messages/vi.json';
import { stage } from './stage';

vi.mock('@/features/town/fonts', () => ({
    signFamily: 'Sign',
    headingFont: 'heading',
}));
// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

// jsdom cannot draw: keep what `Scene` puts in its canvas, and draw it on a stage.
let canvas: ReactNode;
let pixels: unknown;
vi.mock('@react-three/fiber', async (original) => ({
    ...(await original<object>()),
    Canvas: ({ children, dpr }: { children: ReactNode; dpr: unknown }) => {
        canvas = children;
        pixels = dpr;
        return null;
    },
}));
let page: TownState;
vi.mock('@/features/town/engine/town', async (original) => {
    const real = await original<{ createTown: typeof createTown }>();
    return {
        createTown: (...places: Parameters<typeof createTown>) => {
            page = real.createTown(...places);
            page.ink.render = () => {};
            page.sound.start = () => {};
            vi.spyOn(page.sound, 'setMood');
            vi.spyOn(page, 'dispose');
            return page;
        },
    };
});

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
        const { leaving, go } = useDoor({
            enter,
            calm,
        } as unknown as TownState);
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
        act(() => root.render(<Door />));
        press();
        expect(enter).toHaveBeenCalledOnce();
        expect(button.textContent).toBe('false');
        press();
        expect(enter).toHaveBeenCalledTimes(2);
    });
});

const newTown = () => createTown({ alley, cafe }, calm);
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
        expect(x).toBeCloseTo(-8.8);
        expect(z).toBeCloseTo(-24.25);
        gl.shadowMap.needsUpdate = false;
        town.player.x -= 6;
        frame();
        expect(gl.shadowMap.needsUpdate).toBe(false);
        expect(sun.target.position).toMatchObject({ x, z });
        await close();
    });
});

describe('Maggie', () => {
    const { x, z, face } = alley.uses.find(
        (use) => use.kind === 'stand' && use.name === 'maggie',
    )!;
    async function meet() {
        const town = newTown();
        const show = await stage(<Maggie town={town} />);
        const [maggie] = show.scene.children;
        show.camera.position.set(0, 2, 5);
        const wait = (seconds: number) => {
            for (let i = 0; i < seconds * 60; i++) show.frame();
        };
        return { ...show, town, maggie, wait };
    }

    it('turns to you, and rests while you are indoors', async () => {
        const { town, maggie, wait, close } = await meet();
        wait(1);
        expect(maggie.position).toMatchObject({ x, z });
        expect(maggie.rotation.y).toBeCloseTo(face);
        // Further down the lane, to her left
        Object.assign(town.player, { x: 0, z: z - 3 });
        wait(1);
        const [left] = [maggie.rotation.y - face];
        Object.assign(town.player, { x: 0, z: z + 3 });
        wait(1);
        const right = maggie.rotation.y - face;
        expect(Math.abs(left)).toBeGreaterThan(0.3);
        expect(Math.sign(left)).toBe(-Math.sign(right));
        town.enter('cafe');
        wait(2);
        expect(maggie.rotation.y).toBeCloseTo(face);
        await close();
    });

    it('looks at you, waves, and lowers her hand again', async () => {
        const { town, maggie, wait, close } = await meet();
        const [head, , arm] = maggie.children.filter(
            ({ type }) => type === 'Group',
        );
        const hand = () => arm.localToWorld(new Vector3(0, -0.4, 0)).y;
        const shoulder = arm.getWorldPosition(new Vector3()).y;
        wait(1);
        expect(hand()).toBeLessThan(shoulder);
        Object.assign(town.player, { x: 0, z: z + 3 });
        wait(1);
        const way = head.getWorldDirection(new Vector3()).setY(0);
        expect(way.angleTo(new Vector3(-x, 0, 3))).toBeLessThan(0.02);
        expect(hand()).toBeGreaterThan(shoulder);
        wait(2);
        expect(hand()).toBeLessThan(shoulder);
        await close();
    });

    it('is not drawn around the camera when you back into her', async () => {
        const { camera, maggie, frame, close } = await meet();
        frame();
        expect(maggie.visible).toBe(true);
        camera.position.set(x + 0.2, 1.2, z);
        frame();
        expect(maggie.visible).toBe(false);
        await close();
    });
});

describe('Tom', () => {
    const { brew, serve } = cafe.bar!;
    /** You behind the counter, on his first visit. */
    async function open() {
        const town = createTown({ alley, cafe }, calm, 1);
        const visit = town.visit!;
        const show = await stage(
            <>
                <group name="you">
                    <Player town={town} onOffer={() => {}} onDoor={() => {}} />
                </group>
                <group name="tom">
                    <Tom town={town} />
                </group>
            </>,
        );
        const part = (name: string) => show.scene.getObjectByName(name)!;
        const [tom] = part('tom').children;
        const go = ([x, z]: readonly [number, number]) =>
            Object.assign(town.player, { x, z });
        const wait = (seconds: number) => {
            for (let i = 0; i < seconds * 60; i++) show.frame();
        };
        const until = (done: () => unknown) => {
            for (let i = 0; i < 60 * 60 && !done(); i++) show.frame();
            expect(done()).toBeTruthy();
        };
        const press = () => {
            for (const type of ['keydown', 'keyup'])
                window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyE' }));
            show.frame();
        };
        const answer = () => {
            until(() => visit.talk.replies);
            wait(0.5);
            visit.choose(0);
            show.frame();
        };
        /** From his first word to a glass in your hand, as he likes it. */
        const make = () => {
            while (!visit.order) answer();
            until(() => visit.talk.offer === 'toBrew');
            go(brew);
            show.frame();
            press();
            for (const name of ['base', 'milk', 'ice'] as const) {
                const options: readonly unknown[] = PARTS[name];
                visit.choose(options.indexOf(visit.order![name]));
                show.frame();
            }
        };
        const handOver = () => {
            go(serve);
            until(() => visit.talk.offer === 'serve');
            press();
        };
        town.enter('cafe');
        go([-4.2, brew[1]]);
        return {
            ...show,
            town,
            visit,
            part,
            tom,
            wait,
            until,
            answer,
            make,
            handOver,
        };
    }

    it('waves, drinks what you made, and takes the glass with him', async () => {
        const { visit, part, tom, frame, close, ...you } = await open();
        const [, , , free, busy] = tom.children;
        const his = busy.children[1];
        let yours!: Object3D;
        // The only thing that hangs on an arm
        part('you').traverse((thing) => {
            if (thing instanceof Mesh && thing.parent instanceof Mesh)
                yours = thing;
        });
        const above = (arm: Object3D) =>
            arm.localToWorld(new Vector3(0, -0.4, 0)).y -
            arm.getWorldPosition(new Vector3()).y;
        frame();
        expect(tom.visible).toBe(false);
        you.until(() => visit.tom?.gesture === 'wave');
        you.wait(0.5);
        expect(tom.visible).toBe(true);
        expect(above(free)).toBeGreaterThan(0);
        expect(above(busy)).toBeLessThan(0);

        you.make();
        expect([yours.visible, his.visible]).toEqual([true, false]);
        you.handOver();
        you.wait(SIP / 2);
        expect([yours.visible, his.visible]).toEqual([false, true]);
        const mouth = tom.localToWorld(new Vector3(0, 0.95, 0.35));
        const glass = his.getWorldPosition(new Vector3());
        expect(glass.distanceTo(mouth)).toBeLessThan(0.35);

        you.answer();
        you.until(() => visit.tom!.pace > 0.9);
        you.wait(0.5);
        const up = new Vector3(0, 1, 0).applyQuaternion(
            his.getWorldQuaternion(new Quaternion()),
        );
        expect(up.y).toBeGreaterThan(0.99);
        expect(his.visible).toBe(true);
        you.until(() => !visit.tom);
        frame();
        expect(tom.visible).toBe(false);
        await close();
    });

    it('is not seen in the alley, and still there when you come back', async () => {
        const { town, tom, visit, until, wait, close } = await open();
        until(() => visit.talk.replies);
        expect(tom.visible).toBe(true);
        town.enter('alley');
        wait(1);
        expect(visit.tom).toBeDefined();
        expect(tom.visible).toBe(false);
        town.enter('cafe');
        wait(0.1);
        expect(tom.visible).toBe(true);
        await close();
    });

    it('stands still when motion is reduced, also while he waves or drinks', async () => {
        const moved = async () => {
            const { tom, visit, frame, close, ...you } = await open();
            const places = () => {
                const list: number[][] = [];
                tom.updateWorldMatrix(true, true);
                tom.traverse(({ matrixWorld }) =>
                    list.push(matrixWorld.toArray()),
                );
                return list;
            };
            /** How many parts are somewhere else in any of the next frames. */
            const parts = () => {
                const first = places();
                const found = new Set<number>();
                for (let i = 0; i < 60; i++) {
                    frame();
                    places().forEach((matrix, part) => {
                        if (matrix.some((it, j) => it !== first[part][j]))
                            found.add(part);
                    });
                }
                return found.size;
            };
            you.until(() => visit.tom?.gesture === 'wave');
            frame();
            const waving = parts();
            you.make();
            you.handOver();
            expect(visit.tom?.gesture).toBe('sip');
            frame();
            const drinking = parts();
            await close();
            return [waving, drinking];
        };
        const [waving, drinking] = await moved();
        expect(waving).toBeGreaterThan(0);
        expect(drinking).toBeGreaterThan(0);
        calm = true;
        expect(await moved()).toEqual([0, 0]);
    });
});

describe('the cat', () => {
    const napAt = (time: Mood) =>
        alley.uses.find((use) => use.kind === 'nap' && use.mood === time)!;

    it('wakes up and looks at you', async () => {
        const town = newTown();
        const show = await stage(<Cat town={town} mood="morning" />);
        const { x, z } = napAt('morning');
        Object.assign(town.player, { x: x - 0.5, z: z + 1 });
        for (let i = 0; i < 120; i++) show.frame();
        const [cat] = show.scene.children;
        const head = cat.children.find(({ type }) => type === 'Group')!;
        // It is built looking towards +x.
        const nose = head.localToWorld(new Vector3(1, 0, 0));
        const way = nose.sub(head.getWorldPosition(new Vector3())).setY(0);
        expect(way.angleTo(new Vector3(-0.5, 0, 1))).toBeLessThan(0.2);
        await show.close();
    });

    it('moves to its next place once you look away', async () => {
        const town = newTown();
        let change!: (mood: Mood) => void;
        function Day() {
            const [mood, setMood] = useState<Mood>('morning');
            change = setMood;
            return <Cat town={town} mood={mood} />;
        }
        const show = await stage(
            <>
                <Player town={town} onOffer={() => {}} onDoor={() => {}} />
                <group name="cat">
                    <Day />
                </group>
            </>,
        );
        const [cat] = show.scene.getObjectByName('cat')!.children;
        const wait = () => {
            for (let i = 0; i < 60; i++) show.frame();
        };
        const morning = napAt('morning');
        wait();
        expect(cat.position).toMatchObject({ x: morning.x, z: morning.z });
        await act(async () => change('noon'));
        wait();
        expect(cat.position).toMatchObject({ x: morning.x, z: morning.z });
        town.controls.look.yaw += Math.PI / 2;
        wait();
        const noon = napAt('noon');
        expect(cat.position).toMatchObject({ x: noon.x, z: noon.z });
        await show.close();
    });

    it('is heard only while you visit it', async () => {
        const town = newTown();
        const hear = vi.spyOn(town.sound, 'hear');
        const meow = vi.spyOn(town.sound, 'meow');
        const show = await stage(<Cat town={town} mood="morning" />);
        const { x, z } = alley.uses.find(
            (use) => use.kind === 'nap' && use.mood === 'morning',
        )!;
        show.frame();
        expect(hear).toHaveBeenLastCalledWith('cat', SILENT);
        Object.assign(town.player, { x: x - 1, z });
        for (let i = 0; i < 60; i++) show.frame();
        const [name, heard] = hear.mock.lastCall!;
        expect(name).toBe('cat');
        expect(heard.volume).toBeGreaterThan(0.4);
        expect(meow).toHaveBeenCalledOnce();
        town.enter('cafe');
        show.frame();
        expect(hear).toHaveBeenLastCalledWith('cat', SILENT);
        await show.close();
    });
});

describe('less motion', () => {
    /** Beside Maggie and the cat at noon. Tells whether anything moves in the second second. */
    async function moves() {
        const town = newTown();
        const show = await stage(
            <>
                <Player town={town} onOffer={() => {}} onDoor={() => {}} />
                <Sky mood="noon" town={town} />
                <Maggie town={town} />
                <Cat town={town} mood="noon" />
            </>,
        );
        Object.assign(town.player, { x: 0.6, z: -16 });
        const places = () => {
            for (let i = 0; i < 60; i++) show.frame();
            const list: number[][] = [];
            show.scene.updateMatrixWorld();
            show.scene.traverse((thing) =>
                list.push(thing.matrixWorld.toArray()),
            );
            return list;
        };
        const first = places();
        const second = places();
        await show.close();
        expect(first.length).toBeGreaterThan(30);
        return first.filter((matrix, i) =>
            matrix.some((value, j) => value !== second[i][j]),
        ).length;
    }

    it('holds everything still when motion is reduced', async () => {
        expect(await moves()).toBeGreaterThan(10);
        calm = true;
        expect(await moves()).toBe(0);
    });

    it('changes the sky at once when motion is reduced', async () => {
        const skyAfterOneFrame = async () => {
            const town = newTown();
            let change!: (mood: Mood) => void;
            function Day() {
                const [mood, setMood] = useState<Mood>('noon');
                change = setMood;
                return <Sky mood={mood} town={town} />;
            }
            const show = await stage(<Day />);
            for (let i = 0; i < 5; i++) show.frame(1);
            await act(async () => change('dusk'));
            show.frame();
            const sun = only<DirectionalLight>(show.scene, 'DirectionalLight');
            const way = sun.position.clone().sub(sun.target.position);
            const sky = (show.scene.background as Color).getHexString();
            await show.close();
            const off = way.angleTo(new Vector3(...MOODS.dusk.sunAt));
            return { sky, off };
        };
        const dusk = new Color(MOODS.dusk.sky).getHexString();
        const slow = await skyAfterOneFrame();
        expect(slow.sky).not.toBe(dusk);
        expect(slow.off).toBeGreaterThan(0.1);
        calm = true;
        const { sky, off } = await skyAfterOneFrame();
        expect(sky).toBe(dusk);
        expect(off).toBeCloseTo(0);
    });

    it('is asked of the computer when the page opens', async () => {
        calm = true;
        const root = createRoot(document.createElement('div'));
        await act(async () =>
            root.render(
                <NextIntlClientProvider locale="vi" messages={messages}>
                    <Page />
                </NextIntlClientProvider>,
            ),
        );
        expect(page.calm).toBe(true);
        act(() => root.unmount());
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

        stand(-16.5, -23);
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

    it('is nothing but ink outside the room, unless you look through the window', async () => {
        const { town, camera, inside, stand, frame, close } = await open();
        town.enter('cafe');
        stand(-7, -23);
        const { x0, x1, z0, z1 } = town.place.room!;
        const [w, h] = [4.8, 1.6];
        const throughWindow = ({ origin, direction }: Ray) => {
            const at = origin
                .clone()
                .addScaledVector(direction, (z1 - origin.z) / direction.z);
            return (
                direction.z > 0 &&
                // The frame stands a little out of the wall.
                Math.abs(at.x + 6.8) < w / 2 + 0.2 &&
                at.y > 0.6 &&
                at.y < 0.8 + h + 0.2
            );
        };
        const ray = new Raycaster();
        const leaks: string[] = [];
        let checked = 0;
        for (const [x, z] of [
            [x0 + 0.3, z0 + 0.8],
            [x0 + 0.3, z1 - 0.3],
            [x1 - 0.3, z0 + 0.8],
            [x1 - 0.3, z1 - 0.3],
            [-7, z1 - 1],
            [-7, z0 + 1.2],
            [-9, -24],
        ])
            for (let i = 0; i < 24; i++)
                // As low as you can look, a little lower than usual, and from above
                for (const pitch of [-0.3, 0, 0.3, 0.9]) {
                    const me = { ...town.player, x, z, y: 0.15 };
                    const look = { yaw: (i * Math.PI) / 12, pitch, zoom: 9 };
                    createView().follow(camera, me, look, 1, town.place);
                    frame();
                    camera.updateMatrixWorld();
                    const seen: Mesh[] = [];
                    inside.traverseVisible((thing) => {
                        if (
                            thing instanceof Mesh &&
                            thing.material !== town.materials.ghost &&
                            thing.geometry.hasAttribute('position')
                        )
                            seen.push(thing);
                    });
                    // The ink comes last, is small, and settles nearly every ray.
                    seen.reverse();
                    for (const sx of [-0.98, -0.5, 0, 0.5, 0.98])
                        for (const sy of [-0.98, -0.5, 0, 0.5, 0.98]) {
                            ray.setFromCamera(new Vector2(sx, sy), camera);
                            checked++;
                            if (throughWindow(ray.ray)) continue;
                            if (
                                !seen.some(
                                    (mesh) =>
                                        ray.intersectObject(mesh, false).length,
                                )
                            )
                                leaks.push(
                                    `${x},${z} ${i * 15}° ${pitch}: ${sx},${sy}`,
                                );
                        }
                }
        expect(checked).toBeGreaterThan(16_000);
        expect(leaks).toEqual([]);
        await close();
    });

    it('takes away a lamp the camera is about to bump into, and only that one', async () => {
        const { town, inside, drawn, ghosts, stand, close } = await open();
        town.enter('cafe');
        // Nothing hangs here
        stand(-7, -23);
        const all = drawn(inside).length;
        // The one over the table by the window
        stand(-7, -21.5);
        expect(ghosts()).toHaveLength(1);
        expect(drawn(inside)).toHaveLength(all - 1);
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

it('plays the sounds of the time of day, and stops when you leave', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () =>
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <Page />
            </NextIntlClientProvider>,
        ),
    );
    for (const [i, mood] of moodNames.entries()) {
        act(() => {
            window.dispatchEvent(
                new KeyboardEvent('keydown', { code: `Digit${i + 1}` }),
            );
        });
        expect(page.sound.setMood).toHaveBeenLastCalledWith(mood);
    }
    expect(page.dispose).not.toHaveBeenCalled();
    act(() => root.unmount());
    expect(page.dispose).toHaveBeenCalledOnce();
});

it('changes what you hear with the place', async () => {
    const town = newTown();
    const hear = vi.spyOn(town.sound, 'hear');
    const indoors = vi.spyOn(town.sound, 'setIndoors');
    const show = await stage(
        <Player town={town} onOffer={() => {}} onDoor={() => {}} />,
    );
    const loud = () => {
        show.frame();
        return Object.fromEntries(
            hear.mock.calls
                .slice(-2)
                .map(([name, { volume }]) => [name, volume > 0]),
        );
    };
    const { player } = town;
    // Outside Mây: too far from the one in the window
    Object.assign(player, { x: -3.56, z: -18 });
    expect(loud()).toEqual({ radio: false, well: false });
    expect(indoors).toHaveBeenLastCalledWith(false);
    // The one on the bookcase
    town.enter('cafe');
    Object.assign(player, { x: -11, z: -26 });
    expect(loud()).toEqual({ radio: true, well: false });
    expect(indoors).toHaveBeenLastCalledWith(true);
    town.enter('alley');
    Object.assign(player, { x: -3.56, z: -18 });
    expect(loud()).toEqual({ radio: false, well: false });
    expect(indoors).toHaveBeenLastCalledWith(false);
    await show.close();
});

it('draws fewer pixels on a slow computer, and keeps it when a prompt appears', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () =>
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <Page />
            </NextIntlClientProvider>,
        ),
    );
    const { frame, close } = await stage(canvas);
    expect(pixels).toEqual([1.25, 1.5]);
    act(() => {
        for (let i = 0; i < 6 * 40; i++) frame(1 / 40);
    });
    // A plain screen: 1.25, and 0.8 of that
    expect(pixels).toBe(1);

    const before = container.textContent;
    const seat = alley.uses.find(({ kind }) => kind === 'seat')!;
    Object.assign(page.player, { x: seat.x, z: seat.z });
    act(() => frame());
    expect(container.textContent).not.toBe(before);
    expect(pixels).toBe(1);
    await close();
    act(() => root.unmount());
});

it('takes you through the door and back with E, and hides walls in the very frame you turn', async () => {
    const root = createRoot(document.createElement('div'));
    await act(async () =>
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <Page />
            </NextIntlClientProvider>,
        ),
    );
    const { scene, camera, frame, close } = await stage(canvas);
    const press = async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
        frame();
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
        await act(() => new Promise((done) => setTimeout(done, 300)));
        frame();
    };
    const { player, controls, materials } = page;
    const zones = toZones(cafeMap, 'Sign');
    // One for each zone, and three of ink
    const inside = scene.children.find(
        ({ children }) => children.length === zones.length + 3,
    )!;

    Object.assign(player, { x: -3.56, z: -18.3 });
    await press();
    expect(page.place.room).toBeDefined();
    expect(inside.visible).toBe(true);

    // In the corner between the left wall and the window, all the way round
    const front = scene.children.find(
        ({ children }) => children.length === 2 && children[0].children.length,
    )!.children[0];
    const [yard] = front.children[0].children as Mesh[];
    const left = zones.findIndex(({ side }) => side === 'left');
    const [wall] = inside.children[left].children as Mesh[];
    Object.assign(player, { x: -15, z: -20 });
    const seen = new Set<string>();
    for (let i = 0; i < 48; i++) {
        controls.look.yaw = (i * Math.PI) / 12;
        frame();
        const hidden = hiddenSides(page.place.room!, camera.position);
        expect(wall.material === materials.ghost).toBe(hidden.left);
        expect(yard.material === materials.ghost).toBe(hidden.front);
        seen.add(`${hidden.left} ${hidden.front}`);
    }
    // Each of them alone, both, and none
    expect(seen.size).toBe(4);

    Object.assign(player, { x: -3.56, z: -19.9 });
    await press();
    expect(page.place.room).toBeUndefined();
    expect(inside.visible).toBe(false);
    await close();
    act(() => root.unmount());
});

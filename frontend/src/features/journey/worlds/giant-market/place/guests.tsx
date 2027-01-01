/** The customers of the market: round little people without names, each of one piece. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { SphereGeometry, type Group } from 'three';
import { ball, INK, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { angle, away, wrap, type Spot } from '../../../street/logic/spot';

export type Guest = Spot & {
    id: number;
    y: number;
    face: number;
    stride: number;
    /** Where they still go, one after the other. */
    way: (Spot & { y?: number })[];
    speed: number;
    /** What they do when they stand. */
    does: 'waits' | 'ducks' | 'seeks' | 'cheers';
};

/** Rules for all of them: where they stand, and where they run. */
export function createGuests() {
    let all: Guest[] = [];
    return {
        get all(): readonly Guest[] {
            return all;
        },
        /** They stand there at once. */
        put(id: number, at: Spot, does: Guest['does'], face = 0) {
            all = all.filter((one) => one.id !== id);
            all.push({
                ...at,
                id,
                y: 0,
                face,
                stride: id,
                way: [],
                speed: 3,
                does,
            });
        },
        /** They run from corner to corner, and do that at the end. */
        send(
            id: number,
            way: Guest['way'],
            does: Guest['does'] = 'waits',
            speed = 3.2,
        ) {
            const one = all.find((guest) => guest.id === id);
            if (one) Object.assign(one, { way: [...way], does, speed });
        },
        leave(id: number) {
            all = all.filter((one) => one.id !== id);
        },
        step(dt: number, you: Spot) {
            for (const one of all) {
                const [to] = one.way;
                if (!to) {
                    if (one.does === 'seeks') {
                        // Round and round in the dark
                        one.face += dt * 1.3;
                        one.x += Math.sin(one.face) * dt * 0.7;
                        one.z += Math.cos(one.face) * dt * 0.7;
                        one.stride += dt * 5;
                    } else if (away(one, you) < 5)
                        one.face +=
                            wrap(angle(one, you) - one.face) *
                            Math.min(1, dt * 4);
                    continue;
                }
                const far = Math.hypot(to.x - one.x, to.z - one.z);
                const up = (to.y ?? 0) - one.y;
                const reach = one.speed * dt;
                if (far < 0.15 && Math.abs(up) < 0.1) {
                    one.way.shift();
                    continue;
                }
                if (far > 0.15) {
                    one.face = angle(one, to);
                    one.x += ((to.x - one.x) / far) * Math.min(far, reach);
                    one.z += ((to.z - one.z) / far) * Math.min(far, reach);
                }
                // Up a rope
                else one.y += Math.sign(up) * Math.min(Math.abs(up), reach);
                one.stride += reach * 4;
            }
        },
    };
}
export type Guests = ReturnType<typeof createGuests>;

const SHIRTS = ['#e0559a', '#5fb3b3', '#f2b63a', '#7f9fd8', '#d96a5a'];
const TROUSERS = ['#4a4064', '#7a4632', '#3c5a6e'];
const SKIN = ['#f3c29a', '#e5a97c', '#f8d2ae'];
const HAIR = ['#33212f', '#5a3526', '#8a8494'];
const HATS = ['#e9c98a', undefined, '#dd4b48', undefined, '#5fa04e'];
export const buildGuest = (i: number) =>
    make((b) => {
        const shirt = SHIRTS[i % 5];
        const skin = SKIN[i % 3];
        const s = 0.86 + ((i * 5) % 7) * 0.045;
        for (const side of [-1, 1]) {
            b.cyl(0.07, 0.065, 0.34, TROUSERS[i % 3], side * 0.1, 0.05, 0);
            b.add(ball(0.095, 10), '#5b3a2c', {
                pos: [side * 0.1, 0.06, 0.04],
                scale: [1, 0.65, 1.4],
            });
            b.add(ball(0.085, 10), skin, {
                pos: [side * 0.33 * s, 0.56, 0.08],
            });
            b.cyl(0.065, 0.075, 0.34, shirt, side * 0.27 * s, 0.58, 0.03, {
                rot: [0, 0, side * 0.3],
            });
            b.add(ball(0.032, 8), INK, { pos: [side * 0.1, 1.2, 0.235] });
        }
        b.add(new SphereGeometry(0.28, 18, 14), shirt, {
            pos: [0, 0.68, 0],
            scale: [s, 1.2, s * 0.85],
        });
        b.add(ball(0.26, 18), skin, { pos: [0, 1.17, 0] });
        b.add(ball(0.045, 8), '#e79a76', { pos: [0, 1.13, 0.26] });
        b.add(
            new SphereGeometry(0.275, 18, 10, 0, Math.PI * 2, 0, 1.5),
            HAIR[i % 3],
            { pos: [0, 1.2, -0.035], rot: [-0.25, 0, 0] },
        );
        const hat = HATS[i % 5];
        if (hat) {
            b.cyl(0.36, 0.36, 0.035, hat, 0, 1.34, -0.02, { sides: 22 });
            b.cyl(0.19, 0.22, 0.15, hat, 0, 1.37, -0.02, { sides: 20 });
        } else b.add(ball(0.11, 10), HAIR[i % 3], { pos: [0, 1.45, -0.1] });
    });

/** Draws so many of them, each where the rules have them. */
export function Crowd({
    street,
    guests,
    count,
}: {
    street: StreetState;
    guests: () => Guests;
    count: number;
}) {
    const [models] = useState(() =>
        Array.from({ length: count }, (_, i) => buildGuest(i)),
    );
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        const { all } = guests();
        const time = street.calm ? 0 : clock.elapsedTime;
        group.current?.children.forEach((child, i) => {
            const one = all.find(({ id }) => id === i);
            child.visible = !!one;
            if (!one) return;
            const runs = one.way.length > 0 || one.does === 'seeks';
            const beat = street.calm ? 0 : Math.sin(one.stride * 2);
            const hop =
                one.does === 'cheers' && !runs
                    ? Math.abs(Math.sin(time * 5 + i)) * 0.16
                    : runs
                      ? Math.abs(beat) * 0.07
                      : 0;
            child.position.set(one.x, one.y + 0.01 + hop, one.z);
            child.rotation.set(0, one.face, runs ? beat * 0.09 : 0);
            const ducks = one.does === 'ducks' && !runs;
            child.scale.set(
                1,
                ducks ? 0.72 + Math.sin(time * 9 + i) * 0.02 : 1,
                1,
            );
        });
    });
    return (
        <group ref={group}>
            {models.map((geometry, i) => (
                <mesh
                    key={i}
                    geometry={geometry}
                    material={street.materials.cloth}
                    visible={false}
                />
            ))}
        </group>
    );
}

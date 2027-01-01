/** The wand, what it makes, and the light around it. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState, type ReactNode } from 'react';
import { TorusGeometry, type Group, type Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import type { Point } from '../../../street/chapter';
import { ball, heart, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';

/** Turned wood with two gold rings, as long as a chopstick is for a giant. */
export const buildWand = (half?: 'yellow' | 'blue') =>
    make((b) => {
        if (half !== 'yellow') {
            b.cyl(0.035, 0.05, 0.2, '#8a4a2e', 0, -0.32, 0);
            b.add(ball(0.052, 10), '#8a4a2e', { pos: [0, -0.33, 0] });
            for (const y of [-0.27, -0.12])
                b.add(new TorusGeometry(0.046, 0.013, 6, 14), '#f5b400', {
                    pos: [0, y, 0],
                    rot: [Math.PI / 2, 0, 0],
                });
            b.cyl(
                0.027,
                0.033,
                0.16,
                half ? '#4f8fc4' : '#a8683f',
                0,
                -0.12,
                0,
            );
        }
        if (half !== 'blue') {
            b.cyl(0.012, 0.027, 0.4, half ? '#fbd452' : '#a8683f', 0, 0.04, 0);
            b.add(ball(0.035, 10), '#fff3b0', { pos: [0, 0.45, 0] });
        }
    });

export function Wand({
    street,
    half,
}: {
    street: StreetState;
    half?: 'yellow' | 'blue';
}) {
    const [wand] = useState(() => buildWand(half));
    return (
        <mesh
            geometry={wand}
            material={street.materials.bright}
            rotation-z={-0.5}
            scale={0.75}
        />
    );
}

/** How wide the disc is drawn, from its middle. */
export const DISC = 0.27;
const STARS = 14;
/** Stars fly out of a point for a second. `since` is how long ago it was. */
export function Sparks({
    street,
    at,
    since,
    bubbles = false,
}: {
    street: StreetState;
    at: () => Point | undefined;
    since: () => number;
    /** The wand did not understand. */
    bubbles?: boolean;
}) {
    const [star] = useState(() =>
        make((b) => {
            if (bubbles) {
                b.add(ball(0.075, 10), '#bfe6f5');
                b.add(ball(0.02, 6), '#ffffff', { pos: [0.03, 0.04, 0.06] });
                return;
            }
            b.add(heart(0.05), '#fbd452');
            b.add(ball(0.035, 6), '#fff6c9', { pos: [0, 0, 0.02] });
        }),
    );
    const all = useRef<Group>(null);
    useFrame(() => {
        const group = all.current;
        if (!group) return;
        const spot = at();
        const time = since();
        group.visible = !!spot && time < 1.1;
        if (!spot || !group.visible) return;
        group.position.set(spot.x, spot.y, spot.z);
        const k = street.calm ? 0.5 : time / 1.1;
        group.children.forEach((child, i) => {
            const a = i * 2.4;
            const r = (0.2 + 1.2 * k) * (0.6 + ((i * 7) % 5) / 8);
            child.position.set(
                Math.cos(a) * r,
                0.3 + Math.sin(k * 2.6) * (0.6 + (i % 4) * 0.25),
                Math.sin(a) * r,
            );
            child.scale.setScalar(Math.max(0.01, (1 - k) * 2));
            child.rotation.y = time * 6 + i;
        });
    });
    return (
        <group ref={all} visible={false}>
            {Array.from({ length: STARS }, (_, i) => (
                <mesh
                    key={i}
                    geometry={star}
                    material={street.materials.bright}
                />
            ))}
        </group>
    );
}

/** Something that is there or not. It grows when it comes. */
export function Thing({
    street,
    at,
    size = () => 1,
    turn = () => 0,
    shade = 0,
    ground = 0,
    children,
}: {
    street: StreetState;
    at: () => Point | undefined;
    size?: () => number;
    turn?: () => number;
    /** How wide its shadow is, in metres. */
    shade?: number;
    /** What it stands on, or flies over. */
    ground?: number;
    children: ReactNode;
}) {
    const group = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const scale = useRef(0);
    useFrame((_, dt) => {
        const own = group.current;
        if (!own) return;
        const spot = at();
        const want = spot ? size() : 0;
        scale.current = street.calm
            ? want
            : scale.current + (want - scale.current) * Math.min(1, dt * 9);
        own.visible = scale.current > 0.02;
        own.scale.setScalar(Math.max(0.001, scale.current));
        if (spot) own.position.set(spot.x, spot.y, spot.z);
        own.rotation.y = turn();
        if (!shadow.current) return;
        shadow.current.visible = own.visible;
        const { x, z } = own.position;
        shadow.current.position.set(x, ground + 0.03, z);
        shadow.current.scale.setScalar((shade / DISC) * scale.current);
    });
    return (
        <>
            <group ref={group} visible={false}>
                {children}
            </group>
            {shade > 0 && <Disc ref={shadow} />}
        </>
    );
}

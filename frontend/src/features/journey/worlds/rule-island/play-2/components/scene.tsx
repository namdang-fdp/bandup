import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { ConeGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import type { Batch } from '@/features/town/engine/batch';
import type { StreetState } from '../../../../street/engine/state';
import {
    BACK_DOOR,
    BOARDS,
    CURTAIN,
    DESK_BELL,
    FRONT_DOOR,
    GATE,
} from '../../place/clinic';
import { Islander, SheepAt } from '../../place/people';
import { drawBell, useMade, Waves } from '../../place/things';
import { FLOCK } from '../data/map';
import type { ThingId } from '../data/talk';
import { PLACES, type CareRun } from '../engine/run';

type Props = { street: StreetState<CareRun> };

const DRAWN: Partial<
    Record<ThingId | 'blanket' | 'grass', (b: Batch) => void>
> = {
    sling: (b) => {
        b.add(new ConeGeometry(0.24, 0.06, 3), '#8fb7e6', {
            pos: [0, 0.05, 0],
        });
        b.add(new TorusGeometry(0.16, 0.02, 5, 14), '#fffaf7', {
            pos: [0, 0.12, -0.05],
            rot: [1.2, 0, 0],
        });
    },
    ankle: (b) => {
        b.cyl(0.13, 0.13, 0.17, '#fffaf7', 0, 0, 0, { sides: 14 });
        b.cyl(0.05, 0.05, 0.19, '#e9a9bd', 0, 0, 0, { sides: 10 });
        b.box(0.2, 0.015, 0.16, '#fffaf7', 0.16, 0, 0);
        b.box(0.1, 0.03, 0.03, '#d3202e', 0, 0.16, 0);
    },
    plaster: (b) => {
        b.box(0.32, 0.07, 0.22, '#a9cbe0', 0, 0, 0);
        b.box(0.28, 0.05, 0.18, '#cfe6f2', 0, 0.07, 0);
    },
    tea: (b) => {
        b.cyl(0.12, 0.09, 0.17, '#d9534f', 0, 0, 0, { sides: 14 });
        b.add(new TorusGeometry(0.06, 0.02, 5, 12), '#d9534f', {
            pos: [0.14, 0.09, 0],
        });
        b.cyl(0.1, 0.1, 0.02, '#b5713a', 0, 0.155, 0, { sides: 14 });
        for (const x of [-0.04, 0.04])
            b.cyl(0.012, 0.006, 0.16, '#fffaf7', x, 0.22, 0, {
                sides: 5,
                rot: [0, 0, x * 5],
            });
    },
    ice: (b) => {
        b.cyl(0.1, 0.08, 0.22, '#bfe6f5', 0, 0, 0, { sides: 12 });
        for (const [x, y] of [
            [-0.03, 0.18],
            [0.04, 0.21],
        ])
            b.box(0.07, 0.07, 0.07, '#ffffff', x, y, 0, {
                rot: [0.3, 0.5, 0.2],
            });
    },
    cream: (b) => {
        b.add(new ConeGeometry(0.09, 0.22, 10), '#d9a066', {
            pos: [0, 0.11, 0],
            rot: [Math.PI, 0, 0],
        });
        b.add(new SphereGeometry(0.1, 12, 8), '#f2a3c0', { pos: [0, 0.27, 0] });
        b.add(new SphereGeometry(0.08, 12, 8), '#fff4e6', {
            pos: [0, 0.38, 0],
        });
    },
    blanket: (b) => {
        b.box(0.46, 0.1, 0.36, '#e58a5b', 0, 0, 0);
        b.box(0.44, 0.09, 0.34, '#f0a875', 0, 0.1, 0);
        b.box(0.47, 0.02, 0.08, '#fff4e6', 0, 0.19, 0);
    },
    grass: (b) => {
        for (let i = 0; i < 7; i++)
            b.add(
                new ConeGeometry(0.025, 0.34, 4),
                i % 2 ? '#5f9e6e' : '#8fca74',
                {
                    pos: [(i - 3) * 0.035, 0.16, (i % 3) * 0.02],
                    rot: [0, 0, (3 - i) * 0.13],
                },
            );
    },
};
const KINDS = Object.keys(DRAWN) as (keyof typeof DRAWN)[];

/** The same thing on the shelf, and in Bu's paws. */
function Thing({
    street,
    kind,
    shown,
}: Props & { kind: keyof typeof DRAWN; shown: () => boolean }) {
    const all = useRef<Group>(null);
    const shape = useMade(street, DRAWN[kind]!);
    useFrame(() => {
        if (all.current) all.current.visible = shown();
    });
    return (
        <group ref={all}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}
export function Held({ street }: Props) {
    return (
        <group position-y={-0.25} scale={0.9}>
            {KINDS.map((kind) => (
                <Thing
                    key={kind}
                    street={street}
                    kind={kind}
                    shown={() => street.run.holds === kind}
                />
            ))}
        </group>
    );
}
/** What you can choose from, each on its place. */
function Offers({ street }: Props) {
    return (['sling', 'ankle', 'plaster', 'tea', 'ice', 'cream'] as const).map(
        (id) => {
            const { x, z } = PLACES[id];
            const cup = id === 'tea' || id === 'ice' || id === 'cream';
            return (
                <group
                    key={id}
                    position={cup ? [x + 0.6, 0.86, z] : [x, 0.91, z - 0.72]}
                    scale={1.35}
                >
                    <Thing
                        street={street}
                        kind={id}
                        shown={() => street.run.offers.includes(id)}
                    />
                </group>
            );
        },
    );
}
/** In front of Bu's nose, where the sheep can see it. */
function Grass({ street }: Props) {
    const all = useRef<Group>(null);
    useFrame(() => {
        const { you } = street.run;
        all.current?.position.set(
            you.x + Math.sin(you.face) * 0.3,
            you.y + 0.32,
            you.z + Math.cos(you.face) * 0.3,
        );
    });
    return (
        <group ref={all}>
            <Thing
                street={street}
                kind="grass"
                shown={() => street.run.holds === 'grass'}
            />
        </group>
    );
}

/** A leaf that turns around its left edge. */
function Leaf({
    street,
    at,
    w,
    h,
    color,
    open,
    way = 1,
}: Props & {
    at: { x: number; z: number };
    w: number;
    h: number;
    color: string;
    open: () => boolean;
    way?: number;
}) {
    const leaf = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.box(w, h, 0.08, color, w / 2, 0, 0);
        b.box(w - 0.3, h * 0.36, 0.1, '#fff4e6', w / 2, h * 0.5, 0);
        b.add(new SphereGeometry(0.05, 8, 6), '#fbd452', {
            pos: [w - 0.14, h * 0.42, 0.08],
        });
    });
    useFrame((_, dt) => {
        if (!leaf.current) return;
        const wanted = open() ? 1.75 * way : 0;
        leaf.current.rotation.y +=
            (wanted - leaf.current.rotation.y) *
            (street.calm ? 1 : Math.min(1, dt * 4));
    });
    return (
        <group ref={leaf} position={[at.x - w / 2, 0, at.z]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

function Blanket({ street }: Props) {
    const all = useRef<Group>(null);
    const [x0, x1, z0, z1] = BOARDS;
    const shape = useMade(street, (b) => {
        b.box(x1 - x0 + 0.3, 0.05, z1 - z0, '#f0a875', 0, 0.03, 0, {
            rot: [0, 0.03, 0],
        });
        for (const z of [-1.2, -0.4, 0.4, 1.2])
            b.box(x1 - x0 + 0.32, 0.055, 0.16, '#fff4e6', 0, 0.03, z, {
                rot: [0, 0.03, 0],
            });
    });
    useFrame(() => {
        if (all.current) all.current.visible = street.run.game.covered;
    });
    return (
        <group ref={all} position={[(x0 + x1) / 2, 0, (z0 + z1) / 2]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}
function Curtain({ street }: Props) {
    const all = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 9; i++)
            b.cyl(
                0.11,
                0.13,
                1.45,
                i % 2 ? '#7a5cb0' : '#8d70c4',
                -0.8 + i * 0.2,
                0.85,
                0,
                { sides: 8 },
            );
        b.cyl(0.03, 0.03, 2, '#8a5a3c', 0, 1.35, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 6,
        });
    });
    useFrame((_, dt) => {
        if (!all.current) return;
        const wanted = street.run.curtain ? 1 : 0.22;
        all.current.scale.x +=
            (wanted - all.current.scale.x) *
            (street.calm ? 1 : Math.min(1, dt * 3));
        all.current.position.x = CURTAIN.x - (1 - all.current.scale.x) * 0.9;
    });
    return (
        <group ref={all} position={[CURTAIN.x, 0, -16.8]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}
function Bell({ street }: Props) {
    const bell = useRef<Group>(null);
    const shape = useMade(street, (b) => drawBell(b));
    useFrame(() => {
        const { rang } = street.run;
        if (bell.current)
            bell.current.rotation.z =
                rang < 1.4 && !street.calm ? Math.sin(rang * 20) * 0.4 : 0;
    });
    return (
        <>
            <group
                ref={bell}
                position={[DESK_BELL.x, 0.88, DESK_BELL.z]}
                scale={0.45}
            >
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
            <Waves
                street={street}
                color="#fbd452"
                at={() =>
                    street.run.rang < 1.4 ? { ...DESK_BELL, y: 0.8 } : undefined
                }
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const { desk } = run;
    return (
        <>
            <Leaf
                street={street}
                at={{ x: FRONT_DOOR.x, z: -4.85 }}
                w={1.55}
                h={2.1}
                color="#3f8f6e"
                open={() => run.doorOpen}
            />
            <Leaf
                street={street}
                at={{ x: BACK_DOOR.x, z: -17.1 }}
                w={1.4}
                h={2.1}
                color="#3f8f95"
                open={() => run.backOpen}
            />
            <Leaf
                street={street}
                at={GATE}
                w={1.55}
                h={0.9}
                color="#b87a52"
                open={() => !run.gateShut}
            />
            <Blanket street={street} />
            <Curtain street={street} />
            <Bell street={street} />
            <Offers street={street} />
            <Grass street={street} />
            <Islander
                street={street}
                who="hanh"
                at={() => run.hanh}
                mood={() => desk.mood('hanh') ?? 'worried'}
                gesture={() =>
                    desk.talking &&
                    street.speaks('hanh') &&
                    run.game.stage === 'herd'
                        ? 'points'
                        : 'sits'
                }
            />
            <Islander
                street={street}
                who="bao"
                at={() => run.bao}
                mood={() => desk.mood('bao')}
                gesture={() => (run.backOpen ? undefined : 'sits')}
            />
            <Islander
                street={street}
                who="kien"
                at={() => run.kien}
                mood={() => (run.blown < 4 ? 'nervous' : 'proud')}
                gesture={() => 'lies'}
            />
            <Islander
                street={street}
                who="yen"
                at={() => run.yen}
                mood={() => desk.mood('yen') ?? 'tired'}
            />
            {FLOCK.map((home, i) => (
                <SheepAt
                    key={home.x}
                    street={street}
                    at={() => run.herd.list[i]}
                />
            ))}
            <Waves
                street={street}
                size={0.9}
                at={() => {
                    const { heard } = desk;
                    const head =
                        heard && desk.talking && street.heads.get(heard.who);
                    return head || undefined;
                }}
            />
        </>
    );
}

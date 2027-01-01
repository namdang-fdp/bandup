/** What moves in chapter 1: mushrooms, fireflies, vines, a branch, stones, and the people. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, TorusGeometry, type Group, type Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import { createRandom } from '@/features/town/engine/random';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Folk } from '../place/folk';
import { HIVES, LEDGE, STEPS } from '../place/gate';
import { STONE } from '../place/parts';
import { BARK } from '../place/plants';
import { ARM, BRANCH, ROWS, STONES, STREAM } from '../place/spots';
import { Water } from '../place/water';
import { SAFE } from './game';
import type { GateRun } from './run';

type Props = { street: StreetState<GateRun> };

/** A pole across the tunnel until you know the rules. */
function Barrier({ street }: Props) {
    const pole = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            for (let i = 0; i < 9; i++)
                b.box(
                    0.1,
                    0.12,
                    0.52,
                    i % 2 ? '#fff4e6' : '#d9534f',
                    0,
                    0,
                    i * 0.52,
                );
        }),
    );
    useFrame((_, dt) => {
        if (!pole.current) return;
        const to = street.run.game.read ? -1.35 : 0;
        pole.current.rotation.x +=
            (to - pole.current.rotation.x) * ease(street.calm ? 99 : 3, dt);
    });
    return (
        <group ref={pole} position={[15.1, 0.75, -2.2]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

/** Three steps that fold up when light falls on them. */
function Mushrooms({ street }: Props) {
    const caps = useRef<(Group | null)[]>([]);
    const open = useRef(1);
    const [shapes] = useState(() => ({
        stem: make((b) => b.cyl(0.13, 0.2, 1, '#fbe9cf', 0, 0, 0)),
        cap: make((b) => {
            b.cyl(0.42, 0.62, 0.2, '#d9534f', 0, -0.2, 0, { sides: 18 });
            b.cyl(0.6, 0.5, 0.06, '#fbe9cf', 0, -0.26, 0, { sides: 18 });
            for (const [x, z] of [
                [0.1, 0.25],
                [-0.25, 0.05],
                [0.12, -0.24],
                [0.36, 0.02],
            ])
                b.cyl(0.07, 0.07, 0.03, '#fff4e6', x, -0.01, z, { sides: 10 });
        }),
    }));
    useFrame((_, dt) => {
        const { closed } = street.run;
        open.current +=
            (Number(!closed) - open.current) * ease(street.calm ? 99 : 9, dt);
        const k = open.current;
        caps.current.forEach((cap) =>
            cap?.scale.set(0.3 + 0.7 * k, 2.2 - 1.2 * k, 0.3 + 0.7 * k),
        );
    });
    const { toon: cloth } = street.materials;
    return [0, 1, 2].flatMap((i) =>
        [-1.5, 0, 1.5].map((z, n) => {
            const h = ((i + 1) * LEDGE) / 3;
            const x = STEPS.x + STEPS.w * (i + 0.5);
            return (
                <group key={`${i} ${z}`} position={[x, 0, z + (i % 2) * 0.2]}>
                    <mesh
                        geometry={shapes.stem}
                        material={cloth}
                        scale-y={h - 0.15}
                    />
                    <group
                        position-y={h}
                        ref={(cap) => {
                            caps.current[i * 3 + n] = cap;
                        }}
                    >
                        <mesh geometry={shapes.cap} material={cloth} />
                    </group>
                </group>
            );
        }),
    );
}

/** Asleep on the ground, or all along the way. */
function Fireflies({ street }: Props) {
    const flies = useRef<(Mesh | null)[]>([]);
    const up = useRef(street.run.game.cave ? 1 : 0);
    const [shape] = useState(() =>
        make((b) => b.add(ball(0.055, 8), '#fff07a')),
    );
    const [all] = useState(() => {
        const random = createRandom(5);
        return Array.from({ length: 44 }, () => ({
            x: random(19, 32.6),
            z: random(-2.2, 2),
            y: random(0.9, 2.4),
            turn: random(0, 6.3),
        }));
    });
    useFrame(({ clock }, dt) => {
        const awake = street.run.game.cave > 0;
        up.current +=
            (Number(awake) - up.current) * ease(street.calm ? 99 : 1.6, dt);
        const time = street.calm ? 0 : clock.elapsedTime;
        flies.current.forEach((fly, i) => {
            if (!fly) return;
            const { x, y, z, turn } = all[i];
            const high = x > 26.4 && x < 31 ? LEDGE : 0;
            fly.position.set(
                x + Math.sin(time * 0.7 + turn) * 0.5 * up.current,
                high +
                    0.06 +
                    (y + Math.sin(time * 1.3 + turn * 2) * 0.2) * up.current,
                z + Math.cos(time * 0.6 + turn) * 0.4 * up.current,
            );
            fly.scale.setScalar(
                0.35 + up.current * (0.9 + Math.sin(time * 4 + turn) * 0.25),
            );
        });
    });
    return all.map(({ turn }, i) => (
        <mesh
            key={turn}
            ref={(fly) => {
                flies.current[i] = fly;
            }}
            geometry={shape}
            material={street.materials.bright}
            layers={1}
        />
    ));
}

/** They hang over the way, and hold your legs. */
function Vines({ street }: Props) {
    const rings = useRef<(Mesh | null)[]>([]);
    const around = useRef<Group>(null);
    const [shapes] = useState(() => ({
        hang: make((b) => {
            for (let i = 0; i < 9; i++) {
                const [x, z] = [(i % 3) * 0.6 - 0.6, (i - 4) * 0.55];
                b.tube(
                    [
                        [x, 3.4, z],
                        [x + 0.15, 2.3, z + 0.1],
                        [x - 0.1, 1.3 + (i % 4) * 0.18, z],
                    ],
                    0.045,
                    '#4b8a5f',
                );
                for (let n = 0; n < 4; n++)
                    b.blob(
                        0.1,
                        n % 2 ? '#5f9e6e' : '#78ad66',
                        x + 0.06,
                        1.5 + n * 0.5,
                        z,
                        {
                            facets: 1,
                        },
                    );
            }
            for (let i = 0; i < 7; i++)
                b.tube(
                    [
                        [-0.8, 0.03, i * 0.6 - 1.9],
                        [0, 0.12, i * 0.6 - 1.7],
                        [0.8, 0.03, i * 0.6 - 2],
                    ],
                    0.05,
                    '#4b8a5f',
                );
        }),
        ring: make((b) => {
            b.add(new TorusGeometry(0.3, 0.045, 7, 20), '#4b8a5f', {
                rot: [Math.PI / 2, 0, 0],
            });
            for (const a of [0, 1.6, 3.1, 4.7])
                b.blob(
                    0.075,
                    '#78ad66',
                    Math.sin(a) * 0.31,
                    0.03,
                    Math.cos(a) * 0.31,
                    {
                        facets: 1,
                    },
                );
        }),
    }));
    useFrame(() => {
        const { you, wraps, holds } = street.run;
        around.current?.position.set(you.x, you.y, you.z);
        rings.current.forEach((ring, i) => {
            if (!ring) return;
            ring.visible = i < wraps;
            // They fall off while you stand still.
            const size = 1 + (1 - holds) * 0.9;
            ring.scale.set(size, 1, size);
            ring.position.y = 0.06 + i * 0.12 * holds;
        });
    });
    const { toon: cloth } = street.materials;
    return (
        <>
            <mesh
                geometry={shapes.hang}
                material={cloth}
                position={[29.1, LEDGE, 0]}
            />
            <group ref={around}>
                {[0, 1, 2, 3].map((i) => (
                    <mesh
                        key={i}
                        ref={(ring) => {
                            rings.current[i] = ring;
                        }}
                        geometry={shapes.ring}
                        material={cloth}
                        rotation={[0.12 * (i % 2 ? 1 : -1), i * 1.1, 0]}
                        visible={false}
                    />
                ))}
            </group>
        </>
    );
}

/** A whole branch full of rain, and it falls where you want to go. */
function Pour({ street }: Props) {
    const water = useRef<Mesh>(null);
    const [shapes] = useState(() => ({
        water: make((b) => {
            for (let i = 0; i < 12; i++)
                b.cyl(
                    0.05,
                    0.09,
                    0.9 + (i % 3) * 0.3,
                    '#8fd0e8',
                    (i % 4) * 0.3 - 0.45,
                    (i % 3) * 0.4,
                    Math.floor(i / 4) * 0.3 - 0.3,
                    { sides: 7 },
                );
        }),
        branch: make((b) => {
            b.tube(
                [
                    [-1.6, 2.6, -0.2],
                    [0, 2.9, 0],
                    [1.5, 2.6, 0.2],
                ],
                0.12,
                BARK,
            );
            for (let i = 0; i < 7; i++)
                b.blob(
                    0.36,
                    i % 2 ? '#5f9e6e' : '#4b8a5f',
                    i * 0.45 - 1.35,
                    2.9,
                    (i % 2) * 0.3,
                    { facets: 2 },
                );
        }),
    }));
    useFrame(() => {
        if (!water.current) return;
        const { poured } = street.run;
        water.current.visible = poured < 1.1;
        water.current.position.y = 2 - poured * 3.4;
    });
    const { toon: cloth } = street.materials;
    return (
        <group position={[39.5, 0, -5.9]}>
            <mesh geometry={shapes.branch} material={cloth} />
            <mesh
                ref={water}
                geometry={shapes.water}
                material={cloth}
                visible={false}
            />
        </group>
    );
}

function Bees({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const [shape] = useState(() =>
        make((b) => {
            b.add(ball(0.06, 10), '#fbd452', { scale: [1, 0.9, 1.4] });
            b.cyl(0.058, 0.058, 0.025, '#351d2d', 0, -0.012, 0, {
                rot: [Math.PI / 2, 0, 0],
            });
            for (const side of [-1, 1])
                b.add(ball(0.04, 8), '#eaf6ff', {
                    pos: [side * 0.05, 0.06, 0],
                    scale: [1.1, 0.3, 0.8],
                });
        }),
    );
    useFrame(({ clock }) => {
        const time = street.calm ? 1 : clock.elapsedTime;
        all.current.forEach((bee, i) => {
            const { x, y, z } = HIVES[i % 3];
            const a = time * (1 + (i % 4) * 0.2) + i * 1.4;
            bee?.position.set(
                x + Math.sin(a) * (0.6 + (i % 3) * 0.14),
                y + Math.sin(a * 1.7) * 0.25,
                z + 0.25 + Math.cos(a) * 0.55,
            );
            if (bee) bee.rotation.y = a + Math.PI / 2;
        });
    });
    return Array.from({ length: 9 }, (_, i) => (
        <mesh
            key={i}
            ref={(bee) => {
                all.current[i] = bee;
            }}
            geometry={shape}
            material={street.materials.cloth}
        />
    ));
}

/** It comes down when you promise to give it back. */
function Branch({ street }: Props) {
    const group = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            b.cyl(0.24, 0.34, 3.9, BARK, 0, -3.95, 0, { sides: 10 });
            b.cyl(0.07, 0.1, 0.9, BARK, 0.35, -2.9, 0, {
                sides: 7,
                rot: [0, 0, 0.9],
            });
            for (const [x, y, z] of [
                [0.7, -2.4, 0],
                [0.55, -2.2, 0.15],
                [-0.3, -3.6, 0.1],
                [0.26, -3.8, 0.1],
            ])
                b.blob(0.2, '#5f9e6e', x, y, z, { facets: 2 });
        }),
    );
    useFrame(() => {
        if (!group.current) return;
        const k = street.calm ? Number(street.run.grown > 0) : street.run.grown;
        // Straight up, then down over the water with one small bounce
        const fall =
            k < 0.8
                ? (k / 0.8) ** 2
                : 1 - Math.sin(((k - 0.8) / 0.2) * Math.PI) * 0.05;
        group.current.rotation.x = Math.PI - (Math.PI / 2) * fall;
    });
    return (
        <group ref={group} position={[BRANCH.x, -0.16, BRANCH.z1 + 0.1]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

const GREEN = '#4fae54';
/** Which of them are green, and how big they are. */
const LOOK = [
    [
        { color: GREEN, r: 0.62 },
        { color: GREEN, r: 0.62 },
        { color: STONE, r: 0.62 },
    ],
    [
        { color: STONE, r: 0.3 },
        { color: STONE, r: 0.85 },
        { color: STONE, r: 0.3 },
    ],
    [
        { color: STONE, r: 0.6 },
        { color: STONE, r: 0.6 },
        { color: STONE, r: 0.6 },
    ],
];
function Stones({ street }: Props) {
    const all = useRef<(Group | null)[]>([]);
    const [shapes] = useState(() => ({
        rows: LOOK.map((row) =>
            row.map(({ color, r }) =>
                make((b) => {
                    b.cyl(r, r * 1.1, 0.55, color, 0, -0.55, 0, { sides: 11 });
                    b.cyl(
                        r * 0.8,
                        r * 0.8,
                        0.02,
                        color === GREEN ? '#6fc76a' : '#bdb3cc',
                        0,
                        0,
                        0,
                        { sides: 11 },
                    );
                }),
            ),
        ),
        mud: make((b) => {
            b.cyl(0.95, 1, 0.1, '#7a5640', 0, -0.2, 0, { sides: 16 });
            for (const [x, z] of [
                [0.5, 0.4],
                [-0.5, 0.5],
                [0.2, -0.6],
            ])
                b.blob(0.16, '#8f684e', x, -0.1, z, {
                    facets: 1,
                    scale: [1, 0.5, 1],
                });
        }),
    }));
    useFrame((_, dt) => {
        const { bad, game } = street.run;
        all.current.forEach((stone, i) => {
            if (!stone) return;
            const [row, n] = [Math.floor(i / 3), i % 3];
            const now =
                bad?.row === row && bad.stone === n ? bad.since : undefined;
            const under =
                game.built < 3 ? -0.7 : row === 2 && n === 1 ? -0.42 : 0;
            const to = now === undefined ? under : -0.75;
            stone.position.y +=
                (to - stone.position.y) * ease(street.calm ? 99 : 3, dt);
            stone.rotation.z =
                now !== undefined && row === 0
                    ? MathUtils.clamp(now * 4, 0, 3)
                    : 0;
        });
    });
    const { toon: cloth } = street.materials;
    return (
        <>
            {ROWS.flatMap((z, row) =>
                STONES.map((x, n) => (
                    <group
                        key={`${x} ${z}`}
                        ref={(stone) => {
                            all.current[row * 3 + n] = stone;
                        }}
                        position={[x, -0.7, z]}
                    >
                        <mesh geometry={shapes.rows[row][n]} material={cloth} />
                    </group>
                )),
            )}
            <mesh
                geometry={shapes.mud}
                material={cloth}
                position={[STONES[0] - 0.2, 0.02, ROWS[2] - 0.9]}
                visible={SAFE[2] === 2}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const level = useRef(run.game.built < 3 ? -0.1 : -0.42);
    useFrame((_, dt) => {
        const to = run.game.built < 3 ? -0.1 : -0.42 + run.water * 0.38;
        level.current += (to - level.current) * ease(1.6, dt);
        // Out of the radio on Bu's back
        if (run.radio)
            street.setHead('lam', {
                ...run.you,
                y: run.you.y + 0.95,
                seen: false,
            });
    });
    const plain = street as never;
    return (
        <>
            <Folk
                street={plain}
                who="lam"
                at={() => (run.radio ? undefined : run.lam)}
                mood={() => (run.game.met ? 'happy' : 'calm')}
            />
            <Folk
                street={plain}
                who="duy"
                at={() => run.duy}
                mood={() => 'tired'}
            />
            <Folk
                street={plain}
                who="pip"
                at={() => (run.game.bees ? run.pip : undefined)}
                mood={() =>
                    run.hand.game.built < 2 && run.hand.note?.right === false
                        ? 'sad'
                        : 'smirk'
                }
            />
            <Barrier street={street} />
            <Mushrooms street={street} />
            <Fireflies street={street} />
            <Vines street={street} />
            <Pour street={street} />
            <Bees street={street} />
            <Branch street={street} />
            <Water street={plain} area={ARM} level={() => -0.34} />
            <Water street={plain} area={STREAM} level={() => level.current} />
            <Stones street={street} />
        </>
    );
}

/** The ticket with the tree for Ms. Lam, a biscuit for Pip. */
export function Held({ street }: Props) {
    const [shape] = useState(() =>
        make((b) => {
            b.cyl(0.14, 0.14, 0.045, '#d99a5c', 0, 0, 0, {
                sides: 18,
                rot: [Math.PI / 2, 0, 0],
            });
            for (const [x, y] of [
                [0.05, 0.06],
                [-0.06, 0.03],
                [0.02, -0.04],
                [-0.03, 0.09],
            ])
                b.add(ball(0.018, 6), '#6b3f2a', { pos: [x, y, 0.03] });
        }),
    );
    return <mesh geometry={shape} material={street.materials.cloth} />;
}

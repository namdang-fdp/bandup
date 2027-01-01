/** What moves on top of the hill: a tree, all that falls out of it, and in the end everybody. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { ConeGeometry, type Group, type Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import { createRandom } from '@/features/town/engine/random';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Folk } from '../place/folk';
import { Forms } from '../place/forms';
import { MaybeTree } from '../place/maybe-tree';
import { BARK } from '../place/plants';
import { KNOTS, TREE } from '../place/spots';
import { LEVELS, TILE, tileAt } from './arena';
import type { TreeRun } from './run';

type Props = { street: StreetState<TreeRun> };

/** Nuts on the left side of the top, in round 1. */
function Nuts({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const [shape] = useState(() =>
        make((b) => {
            b.add(ball(0.24, 12), '#a8743f', { scale: [1, 1.15, 1] });
            b.cyl(0.25, 0.2, 0.14, '#6b4a30', 0, 0.1, 0, { sides: 12 });
        }),
    );
    const [nuts] = useState(() => {
        const random = createRandom(8);
        return Array.from({ length: 26 }, (_, i) => ({
            x: TREE.x - 1 - random(0, 11),
            z: random(-158, -147.5),
            late: (i % 7) * 0.09,
        }));
    });
    useFrame(() => {
        const { danger, phase, time } = street.run;
        const falls = danger === 'nuts' && phase === 'strike';
        all.current.forEach((nut, i) => {
            if (!nut) return;
            const k = time - nuts[i].late;
            nut.visible = falls && k > 0 && time < 3;
            const y = Math.max(0.2, 9 - k * k * 16);
            // One jump on the ground
            const up =
                k > 0.74 ? Math.max(0, Math.sin((k - 0.74) * 5)) * 0.6 : 0;
            nut.position.set(nuts[i].x, y + up, nuts[i].z);
            nut.rotation.set(k * 5, i, k * 3);
        });
    });
    return nuts.map(({ x, z }, i) => (
        <mesh
            key={`${x} ${z}`}
            ref={(nut) => {
                all.current[i] = nut;
            }}
            geometry={shape}
            material={street.materials.toon}
            visible={false}
        />
    ));
}

/** Leaves in the air: a few when it is restless, a flood, a wind, or a storm of them. */
function Leaves({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const [shapes] = useState(() =>
        ['#e0a63f', '#d9793f', '#8fb35a', '#c9584c'].map((color) =>
            make((b) => b.add(ball(0.2, 8), color, { scale: [1.5, 0.2, 0.8] })),
        ),
    );
    const [leaves] = useState(() => {
        const random = createRandom(12);
        return Array.from({ length: 90 }, () => ({
            x: random(-13, 13),
            z: random(-9, 10),
            fall: random(0, 9),
            quick: random(0.8, 1.3),
            turn: random(0, 6),
        }));
    });
    useFrame(({ clock }) => {
        const { danger, phase, time, restless } = street.run;
        const wind = danger === 'wind' && phase === 'strike';
        const falls = phase === 'storm' && time > 3.1;
        const many =
            wind || falls || (danger === 'flood' && phase === 'strike')
                ? 90
                : phase === 'storm'
                  ? 24
                  : restless
                    ? 14
                    : 5;
        const now = street.calm ? 0 : clock.elapsedTime;
        all.current.forEach((leaf, i) => {
            if (!leaf) return;
            const { x, z, fall, quick, turn } = leaves[i];
            leaf.visible = i < many;
            const speed = falls ? 9 : 1.5;
            const y = 9 - ((now * quick * speed + fall) % 9);
            const blown = wind
                ? ((now * 13 * quick + x) % 26) - 13
                : x + Math.sin(now + turn) * 0.4;
            leaf.position.set(
                TREE.x + blown,
                wind ? 0.4 + (fall % 3) : y,
                -154 + z,
            );
            leaf.rotation.set(now * quick + turn, turn, now * 0.7);
        });
    });
    return leaves.map(({ x, z }, i) => (
        <mesh
            key={`${x} ${z}`}
            ref={(leaf) => {
                all.current[i] = leaf;
            }}
            geometry={shapes[i % 4]}
            material={street.materials.bright}
            layers={1}
            visible={false}
        />
    ));
}

/** So many leaves on the ground that only the roots look out. */
function Flood({ street }: Props) {
    const group = useRef<Group>(null);
    const size = useRef(0);
    const [shape] = useState(() =>
        make((b) => {
            const random = createRandom(6);
            for (let i = 0; i < 120; i++) {
                const [x, z] = [random(-14, 14), random(-5.2, 8)];
                if (
                    KNOTS.some(
                        (knot) =>
                            Math.hypot(TREE.x + x - knot.x, -154 + z - knot.z) <
                            1.9,
                    )
                )
                    continue;
                b.blob(
                    random(0.5, 0.85),
                    ['#e0a63f', '#d9793f', '#c98d3f', '#b8633a'][i % 4],
                    x,
                    0,
                    z,
                    {
                        facets: 1,
                        scale: [1.3, 0.55, 1.1],
                    },
                );
            }
        }),
    );
    useFrame((_, dt) => {
        if (!group.current) return;
        const { danger, phase, left } = street.run;
        const to =
            danger !== 'flood' ? 0 : phase === 'strike' ? 1 : 0.3 * (1 - left);
        size.current += (to - size.current) * ease(street.calm ? 99 : 5, dt);
        group.current.visible = size.current > 0.02;
        group.current.scale.set(1, size.current * 1.5, 1);
    });
    return (
        <group ref={group} position={[TREE.x, 0, -154]} visible={false}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

/** Two boughs to stand on, and the tiles: one of them is bright, and nuts fall on the others. */
function Branches({ street }: Props) {
    const group = useRef<Group>(null);
    const tiles = useRef<(Mesh | null)[]>([]);
    const safe = useRef<(Mesh | null)[]>([]);
    const nuts = useRef<(Mesh | null)[]>([]);
    const [shapes] = useState(() => ({
        boughs: make((b) => {
            LEVELS.slice(1).forEach(({ x, y, z }, i) => {
                const r = i ? 0.42 : 0.2;
                b.tube(
                    [
                        [TREE.x + 1.6, y - 0.2 - i * 0.4, TREE.z + 1.2],
                        [x - 0.9, y - r - 0.12, z],
                        [x + TILE, y - r - 0.06, z + 0.05],
                        [x + TILE * 2.9, y - r, z],
                    ],
                    r,
                    BARK,
                );
                for (let n = 0; n < 5; n++)
                    b.blob(
                        0.42 - n * 0.03,
                        n % 2 ? '#5f9e6e' : '#4b8a5f',
                        x + TILE * 2.9 + Math.sin(n * 1.4) * 0.5,
                        y - 0.1 + Math.cos(n * 1.4) * 0.35,
                        z - 0.15,
                        { facets: 2 },
                    );
            });
        }),
        tile: make((b) =>
            b.box(TILE - 0.12, 0.08, 1.15, '#d9a87a', 0, -0.07, 0),
        ),
        safe: make((b) =>
            b.box(TILE - 0.12, 0.085, 1.15, '#ffe36a', 0, -0.07, 0),
        ),
        nut: make((b) => {
            b.add(ball(0.26, 12), '#a8743f', { scale: [1, 1.15, 1] });
            b.cyl(0.27, 0.22, 0.14, '#6b4a30', 0, 0.12, 0, { sides: 12 });
        }),
    }));
    useFrame(({ clock }) => {
        if (!group.current) return;
        const { game, phase, level, bright, spared, fell, falling } =
            street.run;
        const on = game.round === 2 && phase !== 'drill';
        group.current.visible = on;
        if (!on) return;
        const now = level ?? 0;
        for (const i of [0, 1, 2]) {
            const { x, y, z } = tileAt(Math.min(now, 2), i);
            const tile = tiles.current[i];
            const light = safe.current[i];
            if (tile) {
                tile.visible = phase === 'ask' || phase === 'talk';
                tile.position.set(x, y + 0.05, z);
            }
            if (light) {
                // It blinks when the nuts are near.
                light.visible =
                    bright === i &&
                    (falling < 0.7 ||
                        street.calm ||
                        Math.sin(clock.elapsedTime * 16) > -0.3);
                light.position.set(x, y + 0.06, z);
            }
            const nut = nuts.current[i];
            if (nut) {
                nut.visible = fell !== undefined && spared !== i;
                nut.position.set(x, y + 5 * (1 - (fell ?? 0)) ** 1.5, z - 0.5);
            }
        }
    });
    const { toon, bright } = street.materials;
    return (
        <group ref={group} visible={false}>
            <mesh geometry={shapes.boughs} material={toon} />
            {[0, 1, 2].map((i) => (
                <group key={i}>
                    <mesh
                        ref={(tile) => {
                            tiles.current[i] = tile;
                        }}
                        geometry={shapes.tile}
                        material={toon}
                    />
                    <mesh
                        ref={(tile) => {
                            safe.current[i] = tile;
                        }}
                        geometry={shapes.safe}
                        material={bright}
                    />
                    <mesh
                        ref={(nut) => {
                            nuts.current[i] = nut;
                        }}
                        geometry={shapes.nut}
                        material={toon}
                        visible={false}
                    />
                </group>
            ))}
        </group>
    );
}

/** They come back after fifty years. */
function Birds({ street }: Props) {
    const all = useRef<(Group | null)[]>([]);
    const wings = useRef<(Mesh | null)[]>([]);
    const since = useRef(0);
    const [shapes] = useState(() => ({
        bodies: ['#4f7fc4', '#d9534f', '#fbd452', '#9a63a8', '#4f9a8f'].map(
            (color) =>
                make((b) => {
                    const id = b.add(ball(0.2, 12), color, {
                        scale: [0.85, 0.9, 1.3],
                    });
                    b.add(ball(0.14, 10), color, { pos: [0, 0.16, 0.16], id });
                    b.add(new ConeGeometry(0.04, 0.12, 6), '#f0a02e', {
                        pos: [0, 0.15, 0.34],
                        rot: [Math.PI / 2, 0, 0],
                    });
                }),
        ),
        wing: make((b) =>
            b.add(ball(0.2, 10), '#fff4e6', {
                pos: [0.2, 0, 0],
                scale: [1.4, 0.18, 0.8],
            }),
        ),
    }));
    useFrame(({ clock }, dt) => {
        const { act } = street.run;
        const here = !!act && act !== 'story';
        since.current = here ? since.current + dt : 0;
        const time = street.calm ? 2 : clock.elapsedTime;
        const near = 1 - Math.min(1, since.current / 3);
        all.current.forEach((bird, i) => {
            if (!bird) return;
            bird.visible = here;
            const a = time * (0.5 + (i % 3) * 0.1) + i * 1.25;
            const r = 3.6 + (i % 3) * 1.5 + near * 14;
            bird.position.set(
                TREE.x + Math.sin(a) * r,
                5.4 + (i % 4) * 0.8 + Math.sin(time * 2 + i) * 0.3 + near * 3,
                TREE.z + 4 + Math.cos(a) * r * 0.45,
            );
            bird.rotation.y = a + Math.PI / 2;
        });
        wings.current.forEach((wing, i) => {
            if (wing)
                wing.rotation.z =
                    (i % 2 ? Math.PI : 0) +
                    Math.sin(time * 17 + i) * 0.6 * (i % 2 ? -1 : 1);
        });
    });
    const { cloth } = street.materials;
    return Array.from({ length: 9 }, (_, i) => (
        <group
            key={i}
            ref={(bird) => {
                all.current[i] = bird;
            }}
            visible={false}
        >
            <mesh geometry={shapes.bodies[i % 5]} material={cloth} />
            {[0, 1].map((side) => (
                <mesh
                    key={side}
                    ref={(wing) => {
                        wings.current[i * 2 + side] = wing;
                    }}
                    geometry={shapes.wing}
                    material={cloth}
                />
            ))}
        </group>
    ));
}

export function Scene({ street }: Props) {
    const { run } = street;
    const plain = street as never;
    const { people } = run;
    /** They come when the flower is open. */
    const there = () => !!run.act && run.act !== 'story' && run.act !== 'bloom';
    return (
        <>
            <MaybeTree
                street={plain}
                at={TREE}
                mood={() => run.mood}
                bloom={() => run.bloom}
                shakes={() =>
                    run.danger === 'nuts'
                        ? -1
                        : run.phase === 'storm'
                          ? Math.floor(run.time * 2) % 2
                              ? 1
                              : -1
                          : 0
                }
            />
            <Nuts street={street} />
            <Leaves street={street} />
            <Flood street={street} />
            <Branches street={street} />
            <Birds street={street} />
            <Forms street={plain} now={() => run.form} />
            <Folk
                street={plain}
                who="duy"
                at={() => (there() ? people.duy : undefined)}
                mood={() => 'happy'}
            />
            <Folk
                street={plain}
                who="lam"
                at={() => (there() ? people.lam : undefined)}
                mood={() => 'happy'}
            />
            <Folk
                street={plain}
                who="bay"
                at={() => (there() ? people.bay : undefined)}
                mood={() => 'laugh'}
            />
            <Folk
                street={plain}
                who="pip"
                at={() => (there() ? people.pip : undefined)}
                mood={() => 'smirk'}
            />
        </>
    );
}

/** The sixth piece, out of the flower. */
export function Held({ street }: Props) {
    const [shape] = useState(() =>
        make((b) => {
            b.box(0.34, 0.2, 0.014, '#f6dc9a', 0, 0, 0);
            b.box(0.02, 0.16, 0.018, '#ba4374', 0.08, 0.02, 0);
            for (let i = 0; i < 3; i++)
                b.box(
                    0.14,
                    0.014,
                    0.018,
                    '#8a5a3c',
                    -0.06,
                    0.05 + i * 0.045,
                    0,
                );
        }),
    );
    return <mesh geometry={shape} material={street.materials.cloth} />;
}

/** What moves in chapter 4: birds, a bell, Pip on the run, and planks made of words. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { ConeGeometry, type Group, type Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Folk } from '../place/folk';
import { MaybeTree } from '../place/maybe-tree';
import { WOOD } from '../place/parts';
import { CROSSING, EXITS, TREE } from '../place/spots';
import { PLANKS, TALKS } from './game';
import { plankAt, type HillRun } from './run';

type Props = { street: StreetState<HillRun> };

/** Four of them, asleep, until somebody climbs. */
function Birds({ street }: Props) {
    const all = useRef<(Group | null)[]>([]);
    const wings = useRef<(Mesh | null)[]>([]);
    const [shapes] = useState(() => ({
        bodies: ['#4f7fc4', '#d9534f', '#e0a63f', '#9a63a8'].map((color) =>
            make((b) => {
                const id = b.add(ball(0.15, 14), color, {
                    scale: [0.9, 1, 1.15],
                });
                b.add(ball(0.11, 12), color, { pos: [0, 0.15, 0.08], id });
                b.add(new ConeGeometry(0.03, 0.08, 6), '#f0a02e', {
                    pos: [0, 0.14, 0.21],
                    rot: [Math.PI / 2, 0, 0],
                });
                for (const side of [-1, 1])
                    b.box(
                        0.05,
                        0.012,
                        0.012,
                        '#351d2d',
                        side * 0.05,
                        0.17,
                        0.175,
                    );
                b.box(0.09, 0.03, 0.18, color, 0, 0, -0.2);
            }),
        ),
        wing: make((b) =>
            b.add(ball(0.12, 10), '#fff4e6', {
                pos: [0.12, 0, 0],
                scale: [1.3, 0.25, 0.8],
            }),
        ),
    }));
    useFrame(({ clock }) => {
        const { broken } = street.run;
        const up = broken?.id === 'wall' ? broken.since : 0;
        const time = street.calm ? 0 : clock.elapsedTime;
        all.current.forEach((bird, i) => {
            bird?.position.set(
                EXITS.wall.x - 1.8 + i * 1.15 + up * (i - 1.5) * 1.6,
                1.3 + up * (2 + i * 0.3) + Math.sin(time * 1.6 + i) * 0.012,
                EXITS.wall.z - 0.6 - up * 1.3,
            );
        });
        wings.current.forEach((wing, i) => {
            if (!wing) return;
            wing.visible = up > 0;
            wing.rotation.z =
                (i % 2 ? Math.PI : 0) +
                Math.sin(time * 30) * 0.7 * (i % 2 ? -1 : 1);
        });
    });
    const { cloth } = street.materials;
    return shapes.bodies.map((body, i) => (
        <group
            key={body.id}
            ref={(bird) => {
                all.current[i] = bird;
            }}
        >
            <mesh geometry={body} material={cloth} />
            {[0, 1].map((side) => (
                <mesh
                    key={side}
                    ref={(wing) => {
                        wings.current[i * 2 + side] = wing;
                    }}
                    geometry={shapes.wing}
                    material={cloth}
                    position-y={0.05}
                />
            ))}
        </group>
    ));
}

/** Footprints, and they are yours. */
function Prints({ street }: Props) {
    const prints = useRef<Mesh>(null);
    const [shape] = useState(() =>
        make((b) => {
            for (let i = 0; i < 6; i++)
                b.cyl(
                    0.13,
                    0.13,
                    0.02,
                    '#5d4030',
                    1.5 - i * 0.5,
                    0.045,
                    i % 2 ? 0.16 : -0.16,
                    { sides: 10, scale: [1.4, 1, 0.8] },
                );
        }),
    );
    useFrame(() => {
        if (prints.current)
            prints.current.visible = street.run.broken?.id === 'mud';
    });
    return (
        <mesh
            ref={prints}
            geometry={shape}
            material={street.materials.toon}
            position={[EXITS.mud.x, 0, EXITS.mud.z]}
        />
    );
}

/** Two for every sentence. Silence takes them away from behind. */
function Planks({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const rotten = useRef<Mesh>(null);
    const sizes = useRef<number[]>(
        Array.from({ length: PLANKS * TALKS }, () => 0),
    );
    const [shapes] = useState(() => ({
        plank: make((b) => {
            b.box(2, 0.13, 1.36, '#f6dc9a', 0, -0.13, 0);
            for (const z of [-0.4, 0.05, 0.45])
                b.box(1.7, 0.006, 0.03, '#c99c50', 0, 0, z);
            for (const x of [-0.85, 0.85])
                b.cyl(0.05, 0.05, 0.02, '#8a5a3c', x, 0, 0, { sides: 8 });
        }),
        rotten: make((b) => {
            b.box(0.9, 0.12, 1.1, '#7f7a4a', -0.5, -0.13, 0, {
                rot: [0, 0.1, 0.14],
            });
            b.box(0.8, 0.12, 1, WOOD, 0.55, -0.16, 0, {
                rot: [0, -0.12, -0.2],
            });
            b.blob(0.14, '#8fbf5a', -0.5, 0, 0.2, {
                facets: 1,
                scale: [1.4, 0.4, 1],
            });
        }),
    }));
    useFrame(({ clock }, dt) => {
        const { game, faded, stands, rotten: since, silent, asks } = street.run;
        const there = game.talked * PLANKS;
        all.current.forEach((plank, i) => {
            if (!plank) return;
            const gone = stands > 0 && i < faded && i < stands - 1;
            const on = i < there && !gone;
            sizes.current[i] +=
                (Number(on) - sizes.current[i]) *
                ease(street.calm ? 99 : 5, dt);
            const k = sizes.current[i];
            plank.visible = k > 0.03;
            // The next one to go shivers.
            const shakes =
                asks &&
                i === faded &&
                i < stands - 1 &&
                silent > 0.45 &&
                !street.calm;
            plank.scale.set(k, 1, k);
            plank.position.y =
                (k - 1) * 0.8 +
                (shakes ? Math.sin(clock.elapsedTime * 30) * 0.03 : 0);
        });
        if (rotten.current) {
            const { z } = plankAt(Math.min(there, PLANKS * TALKS - 1));
            rotten.current.visible = since < 1.8;
            rotten.current.position.set(
                CROSSING,
                since < 0.6 ? 0 : -((since - 0.6) ** 2) * 6,
                z,
            );
            rotten.current.rotation.x = Math.max(0, since - 0.6) * 1.4;
        }
    });
    const { cloth, toon } = street.materials;
    return (
        <>
            {Array.from({ length: PLANKS * TALKS }, (_, i) => {
                const { x, z } = plankAt(i);
                return (
                    <mesh
                        key={i}
                        ref={(plank) => {
                            all.current[i] = plank;
                        }}
                        geometry={shapes.plank}
                        material={cloth}
                        position={[x, 0, z]}
                    />
                );
            })}
            <mesh
                ref={rotten}
                geometry={shapes.rotten}
                material={toon}
                visible={false}
            />
        </>
    );
}

/** Five torn pieces in two small paws. */
function Ticket({ street }: Props) {
    const group = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            for (let i = 0; i < 5; i++)
                b.box(
                    0.16,
                    0.24,
                    0.012,
                    i === 4 ? '#f6dc9a' : '#fff4e6',
                    (i - 2) * 0.085,
                    0,
                    i * 0.012,
                    { rot: [0, 0, (2 - i) * 0.24] },
                );
        }),
    );
    useFrame(() => {
        if (!group.current) return;
        const { pip, game, last, you } = street.run;
        group.current.visible = game.rift;
        // First his, then yours
        const who = last ? you : pip;
        group.current.position.set(
            who.x + Math.sin(who.face) * 0.3,
            last ? 0.45 : 0.3,
            who.z + Math.cos(who.face) * 0.3,
        );
        group.current.rotation.y = who.face;
    });
    return (
        <group ref={group} scale={1.2}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const plain = street as never;
    const { people } = run;
    const far = () => run.game.rift;
    return (
        <>
            <Folk
                street={plain}
                who="duy"
                at={() => (far() ? undefined : people.duy)}
                mood={() => 'happy'}
            />
            <Folk
                street={plain}
                who="lam"
                at={() => (far() ? undefined : people.lam)}
                mood={() => (run.game.runs ? 'worried' : 'calm')}
            />
            <Folk
                street={plain}
                who="bay"
                at={() => (far() ? undefined : people.bay)}
                mood={() => 'calm'}
            />
            <Folk
                street={plain}
                who="pip"
                at={() => (run.game.runs ? run.pip : undefined)}
                mood={() =>
                    run.last || run.game.end
                        ? 'sad'
                        : run.game.rift
                          ? run.game.talked > 2
                              ? 'smirk'
                              : 'sad'
                          : 'panic'
                }
            />
            <Birds street={street} />
            <Prints street={street} />
            <Planks street={street} />
            <Ticket street={street} />
            <MaybeTree street={plain} at={TREE} mood={() => run.treeMood} />
        </>
    );
}

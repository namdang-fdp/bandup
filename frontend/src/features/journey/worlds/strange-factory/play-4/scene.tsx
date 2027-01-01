import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { ConeGeometry, type Group, type Mesh } from 'three';
import { C } from '@/features/town/kit/draw';
import { INK, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Bolt } from '../kit/bolt';
import { Helper } from '../kit/helper';
import { Folk } from '../kit/people';
import { Puffs } from '../kit/puffs';
import { Printer } from '../kit/reword';
import { bottle, buildSheet, GOLD, TEAL, TIN } from '../kit/things';
import { IRON } from '../place/parts';
import { person } from '../../../street/engine/person';
import { forks } from './data';
import { BELT_Y, GAPS, LANES, RUN_Z, shelvesZ, sillyAt, TRACK } from './map';
import type { TrailRun } from './run';

type Props = { street: StreetState<TrailRun> };
const LONG = TRACK.z1 - TRACK.z0;

/** Two sheets at every fork, and robots that take the wrong one at its word. */
function Trail({ street }: Props) {
    const [parts] = useState(() => ({
        sheet: buildSheet(0.7, 0.95),
        // Boxes that go for somebody
        boxes: make((b) => {
            for (const [x, z, turn] of [
                [-1, 0.1, 0.2],
                [1, 0, -0.3],
                [0, -0.9, 0],
            ]) {
                b.box(0.8, 0.66, 0.7, '#d9a066', x, 0, z, {
                    rot: [0, turn, 0],
                });
                b.box(0.1, 0.67, 0.71, C.butter, x, 0, z, {
                    rot: [0, turn, 0],
                });
                // They have got arms
                for (const side of [-1, 1])
                    b.cyl(
                        0.035,
                        0.035,
                        0.5,
                        INK,
                        x + side * 0.34,
                        0.5,
                        z + 0.3,
                        {
                            rot: [0.9, 0, -side * 0.5],
                            sides: 6,
                        },
                    );
            }
        }),
        stuffed: make((b) => {
            bottle(b, { lid: null, s: 1.5 });
            for (let i = 0; i < 6; i++)
                b.box(
                    0.3,
                    0.34,
                    0.04,
                    C.paper,
                    Math.sin(i) * 0.1,
                    0.9 + (i % 3) * 0.07,
                    Math.cos(i) * 0.1,
                    {
                        rot: [0.3 * Math.sin(i * 2), i, 0.4 * Math.cos(i)],
                    },
                );
        }),
        school: make((b) => {
            b.box(1.5, 0.9, 0.9, C.butter, 0, 0, 0);
            b.add(new ConeGeometry(1.15, 0.6, 4), C.red, {
                pos: [0, 1.2, 0],
                rot: [0, Math.PI / 4, 0],
                scale: [1, 1, 0.7],
            });
            b.box(0.3, 0.5, 0.06, '#8a4a52', 0, 0, 0.46);
            for (const x of [-0.5, 0.5])
                b.box(0.28, 0.28, 0.05, C.glassLit, x, 0.4, 0.46);
            // With a hammer in each hand
            for (const side of [-1, 1]) {
                b.cyl(0.05, 0.05, 0.7, INK, side * 0.95, 0.5, 0.3, {
                    rot: [0.8, 0, -side * 0.4],
                    sides: 6,
                });
                b.box(0.34, 0.16, 0.16, TIN, side * 1.1, 1, 0.62);
            }
            // The villagers that it is building
            for (const x of [-0.9, -0.3, 0.3, 0.9]) {
                b.cyl(
                    0.1,
                    0.13,
                    0.3,
                    [TEAL, C.red, C.sun, C.pink][Math.round((x + 0.9) / 0.6)],
                    x,
                    0,
                    1.15,
                );
                b.blob(0.11, '#f3c19d', x, 0.4, 1.15, { facets: 2 });
            }
        }),
    }));
    const [helpers] = useState(() =>
        forks.map((_, i) => {
            const { x, z } = sillyAt(i);
            return person({ x: x + 1.5, z: z + 0.5, face: -0.9 });
        }),
    );
    const props = useRef<(Group | null)[]>([]);
    useFrame(({ clock }) => {
        const time = street.calm ? 0 : clock.elapsedTime;
        props.current.forEach((own, i) => {
            if (!own) return;
            const { x, z } = sillyAt(i);
            own.visible = street.run.game.step === 'trail';
            own.position.set(
                x + (i === 0 ? Math.sin(time * 1.6) * 0.25 : 0),
                i === 2 ? 0 : Math.abs(Math.sin(time * 5)) * 0.06,
                z,
            );
            own.rotation.z = Math.sin(time * 5) * 0.03;
        });
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            {forks.flatMap((_, i) =>
                Object.values(GAPS).map((x) => (
                    <mesh
                        key={`${i} ${x}`}
                        geometry={parts.sheet}
                        material={bright}
                        position={[x, 0.03, shelvesZ(i) + 1.7]}
                        rotation={[
                            -Math.PI / 2 + 0.25,
                            0,
                            x < 8 ? 0.15 : -0.15,
                        ]}
                    />
                )),
            )}
            {(['boxes', 'stuffed', 'school'] as const).map((name, i) => (
                <group
                    key={name}
                    ref={(own) => {
                        props.current[i] = own;
                    }}
                >
                    <mesh geometry={parts[name]} material={cloth} />
                </group>
            ))}
            {helpers.map((helper, i) => (
                <Helper
                    key={i}
                    street={street}
                    n={i}
                    at={() => helper}
                    tool={() => (['tape', 'mop', 'spanner'] as const)[i]}
                />
            ))}
        </>
    );
}

/** One belt along z. The arrows say which way it rolls. */
function buildTrack() {
    return make((b) => {
        for (let z = 0; z < LONG + 1.8; z += 0.3)
            b.box(
                2.46,
                0.03,
                0.27,
                Math.round(z / 0.3) % 2 ? '#5d5580' : '#686090',
                0,
                0,
                -z,
            );
        for (let z = 0.9; z < LONG + 1.8; z += 1.8)
            for (const side of [-1, 1])
                b.box(0.7, 0.02, 0.14, C.sun, side * 0.22, 0.022, -z, {
                    rot: [0, side * -0.75, 0],
                });
    });
}
const PITCH = 1.8;
/** Shelves and lamps at the sides come back after so many metres. */
const ROUND = 9;

function Hall({ street }: Props) {
    const [parts] = useState(() => ({
        track: buildTrack(),
        side: make((b) => {
            for (let n = 0; n * ROUND < LONG + ROUND; n++)
                for (const [x, turn] of [
                    [29.4, 1],
                    [44.6, -1],
                ]) {
                    const z = -n * ROUND;
                    // A shelf, and a post with a lamp
                    for (const dz of [-2.4, 2.4])
                        b.box(0.5, 2.6, 0.1, TEAL, x, 0, z + dz);
                    for (const y of [0.3, 1.2, 2.1]) {
                        b.box(0.7, 0.07, 4.9, GOLD, x, y, z);
                        for (const dz of [-1.7, -0.6, 0.5, 1.6])
                            b.box(
                                0.5,
                                0.4 + ((n + dz * 3) % 2) * 0.1,
                                0.7,
                                ['#d9a066', '#c98d55', C.blush][
                                    Math.abs(Math.round(dz * 2 + y * 3)) % 3
                                ],
                                x,
                                y + 0.07,
                                z + dz,
                            );
                    }
                    b.box(0.12, 3, 0.12, IRON, x + turn * 0.3, 0, z + 4.4);
                    b.box(0.9, 0.08, 0.08, IRON, x + turn * 0.6, 3, z + 4.4);
                    b.cyl(0.1, 0.3, 0.2, TEAL, x + turn * 1, 2.78, z + 4.4);
                }
            // Joints in the floor
            for (let z = 0; z < LONG + ROUND; z += 3)
                for (const x of [31.6, 42.4])
                    b.box(2.1, 0.012, 0.05, '#6f6090', x, 0, -z);
        }),
        red: gate('#d9403f'),
        blue: gate('#3f74d0'),
        shutter: make((b) => {
            b.box(6.6, 2.9, 0.2, '#d9403f', 0, 0, 0);
            for (let y = 0.3; y < 2.9; y += 0.42)
                b.box(6.6, 0.06, 0.24, '#8f2430', 0, y, 0);
        }),
        pillar: make((b) => {
            b.box(1.9, 3.6, 0.6, IRON, 0, 0, 0);
            b.box(2, 0.3, 0.7, GOLD, 0, 3.6, 0);
        }),
        crate: make((b) => {
            b.box(1.9, 0.42, 0.6, '#d9a066', 0, 0, 0);
            b.box(1.94, 0.1, 0.64, '#8a5a3c', 0, 0.16, 0);
        }),
        heavy: make((b) => {
            b.box(1.9, 1.5, 1.5, '#c98d55', 0, 0, 0);
            b.box(1.96, 0.16, 1.56, '#8a5a3c', 0, 0.3, 0);
            b.box(1.96, 0.16, 1.56, '#8a5a3c', 0, 1, 0);
        }),
        wet: make((b) => {
            b.cyl(1.05, 1.05, 0.014, '#8fd0ee', 0, 0, 0, { sides: 24 });
            b.cyl(0.6, 0.6, 0.016, '#c9ecfa', 0.2, 0, 0.1, { sides: 20 });
        }),
        bucket: make((b) => {
            b.cyl(0.3, 0.22, 0.46, C.sun, 0, 0, 0);
            b.cyl(0.03, 0.03, 1.4, C.wood, 0.1, 0.1, 0, {
                rot: [0.3, 0, 0.3],
                sides: 6,
            });
        }),
    }));
    const root = useRef<Group>(null);
    const tracks = useRef<(Mesh | null)[]>([]);
    const side = useRef<Mesh>(null);
    const gates = useRef<Group>(null);
    const shutter = useRef<Mesh>(null);
    const falls = useRef<Group>(null);
    const wet = useRef<Group>(null);
    const crates = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        const { chase, game } = street.run;
        if (!root.current) return;
        root.current.visible = game.step === 'chase';
        if (!root.current.visible) return;
        chase.rolls.forEach((roll, i) => {
            const own = tracks.current[i];
            if (!own) return;
            const by = ((chase.went[i] % PITCH) + PITCH) % PITCH;
            // Turned round when it rolls against you
            const back = roll === 'against';
            own.rotation.y = back ? Math.PI : 0;
            own.position.z = back ? TRACK.z0 + by - PITCH : TRACK.z1 + by;
        });
        if (side.current)
            side.current.position.z = TRACK.z1 + (chase.hall % ROUND);
        const { thing } = chase;
        const is = (i: number) => !!thing && thing.i === i;
        if (gates.current && shutter.current) {
            gates.current.visible = is(0);
            gates.current.position.z = thing?.z ?? 0;
            const left = chase.left ?? 0;
            shutter.current.position.y = Math.max(0, left * 2.9 - 0.3);
        }
        if (falls.current) {
            falls.current.visible = is(2);
            falls.current.position.z = thing?.z ?? 0;
            const left = chase.left ?? 0;
            falls.current.children.forEach((box, i) => {
                const k = Math.max(0, left - 0.25 - (i % 3) * 0.5);
                box.position.y = (i % 3 === 2 ? 0 : BELT_Y) + k * 3.2;
                box.visible = k < 1.8;
            });
        }
        if (wet.current) {
            wet.current.visible = is(3);
            wet.current.position.z = thing?.z ?? 0;
        }
        crates.current.forEach((own, i) => {
            if (!own) return;
            const crate = chase.crates[i];
            own.visible = !!crate;
            if (crate)
                own.position.set(
                    LANES[crate.lane],
                    BELT_Y + 0.02,
                    RUN_Z - crate.away,
                );
        });
    });
    const { cloth } = street.materials;
    return (
        <group ref={root} visible={false}>
            {[1, 2, 3].map((lane, i) => (
                <mesh
                    key={lane}
                    ref={(own) => {
                        tracks.current[i] = own;
                    }}
                    geometry={parts.track}
                    material={cloth}
                    position={[LANES[lane as 1], BELT_Y, TRACK.z1]}
                />
            ))}
            <mesh ref={side} geometry={parts.side} material={cloth} />
            <group ref={gates} visible={false}>
                <mesh
                    geometry={parts.red}
                    material={cloth}
                    position={[32.6, 0, 0]}
                />
                <mesh
                    geometry={parts.blue}
                    material={cloth}
                    position={[41.4, 0, 0]}
                />
                <mesh
                    geometry={parts.pillar}
                    material={cloth}
                    position={[37, 0, 0]}
                />
                <mesh
                    ref={shutter}
                    geometry={parts.shutter}
                    material={cloth}
                    position={[32.6, 0, -0.1]}
                />
            </group>
            <group ref={falls} visible={false}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                    <mesh
                        key={i}
                        geometry={parts.heavy}
                        material={cloth}
                        position={[
                            [LANES[2], LANES[3], LANES[4]][i % 3],
                            0,
                            i > 2 ? -2.4 : 0,
                        ]}
                    />
                ))}
            </group>
            <group ref={wet} visible={false}>
                {[31.6, 42.4].flatMap((x) =>
                    [-4, -1.5, 1, 3.5].map((z) => (
                        <mesh
                            key={`${x} ${z}`}
                            geometry={parts.wet}
                            material={cloth}
                            position={[x, 0.01, z]}
                        />
                    )),
                )}
                {[31, 43].map((x) => (
                    <mesh
                        key={x}
                        geometry={parts.bucket}
                        material={cloth}
                        position={[x, 0, -3]}
                    />
                ))}
            </group>
            {Array.from({ length: 12 }, (_, i) => (
                <mesh
                    key={i}
                    ref={(own) => {
                        crates.current[i] = own;
                    }}
                    geometry={parts.crate}
                    material={cloth}
                    visible={false}
                />
            ))}
        </group>
    );
}
function gate(color: string) {
    return make((b) => {
        for (const x of [-3.4, 3.4]) b.box(0.3, 3.3, 0.5, color, x, 0, 0);
        b.box(7.1, 0.6, 0.5, color, 0, 3, 0);
    });
}

export function Scene({ street }: Props) {
    const { run } = street;
    const inPack = () => run.game.step === 'talk' || run.game.step === 'done';
    return (
        <>
            <Trail street={street} />
            <Hall street={street} />
            {(['thoa', 'vinh', 'cuc'] as const).map((who) => (
                <Folk
                    key={who}
                    street={street}
                    who={who}
                    at={() =>
                        inPack()
                            ? run.crowd[who]
                            : run.caller === who
                              ? run.runner
                              : undefined
                    }
                    does={() => (run.finale ? 'worries' : 'calm')}
                />
            ))}
            <Bolt
                street={street}
                at={() =>
                    inPack()
                        ? run.crowd.bolt
                        : run.caller === 'bolt'
                          ? run.runner
                          : undefined
                }
                mood={() => (inPack() ? 'happy' : 'cross')}
            />
            <Printer
                street={street}
                at={() =>
                    run.game.step === 'trail' && run.game.forks < forks.length
                        ? undefined
                        : run.printer
                }
                mood={() => run.mood}
                lit={() => (run.finale ? 1.4 : run.game.talks / 3)}
                order={() => run.holdsOrder}
            />
            <Puffs
                street={street}
                jet={() =>
                    run.game.step === 'chase' && run.chase.coughs
                        ? {
                              from: { ...run.printer, y: 1.4 },
                              to: { ...run.printer, y: 3 },
                              size: 1.3,
                          }
                        : undefined
                }
            />
        </>
    );
}
/** What Bu holds up at the end: the order of the school. */
export function Held({ street }: Props) {
    const [sheet] = useState(() => buildSheet(0.34, 0.44));
    return <mesh geometry={sheet} material={street.materials.bright} />;
}

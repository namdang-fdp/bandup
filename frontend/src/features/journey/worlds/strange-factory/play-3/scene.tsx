import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { TorusGeometry, type Group, type Mesh } from 'three';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Bolt } from '../kit/bolt';
import { Helper } from '../kit/helper';
import { Folk } from '../kit/people';
import { Puffs } from '../kit/puffs';
import { Printer, Reword } from '../kit/reword';
import { buildSheet, GOLD, TEAL } from '../kit/things';
import { DOOR_X, GATE_X, OIL, PAPER, REWORD, THINGS, WHEEL } from './map';
import type { HelpRun } from './run';
import type { ThingId } from './state';

type Props = { street: StreetState<HelpRun> };

const buildThings = () => ({
    glasses: make((b) => {
        b.box(0.42, 0.14, 0.2, '#8c4f6d', 0, 0, 0);
        b.box(0.44, 0.03, 0.22, GOLD, 0, 0.07, 0);
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.08, 0.016, 6, 16), C.pink, {
                pos: [side * 0.1, 0.24, 0],
            });
        b.box(0.05, 0.015, 0.015, C.pink, 0, 0.24, 0);
    }),
    helmet: make((b) => {
        b.add(ball(0.24, 18), '#4f9ed8', {
            pos: [0, 0.16, 0],
            scale: [1, 0.85, 1.1],
        });
        b.box(0.36, 0.05, 0.2, '#2c6ea8', 0, 0.1, 0.2);
        b.box(0.07, 0.3, 0.42, C.paper, 0, 0.2, 0);
        // So clean that it shines
        for (const [x, y] of [
            [0.26, 0.38],
            [-0.24, 0.42],
        ]) {
            b.box(0.12, 0.02, 0.02, C.paper, x, y, 0.12);
            b.box(0.02, 0.12, 0.02, C.paper, x, y - 0.05, 0.12);
        }
    }),
    roll: make((b) => {
        b.cyl(0.13, 0.13, 0.62, '#d9a066', 0, -0.2, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 18,
        });
        for (const side of [-1, 1])
            b.cyl(0.09, 0.09, 0.02, INK, side * 0.31, 0.1, 0, {
                rot: [0, 0, Math.PI / 2],
            });
        b.box(0.14, 0.1, 0.28, C.paper, 0.1, 0.06, 0.1);
    }),
});

function Things({ street }: Props) {
    const [parts] = useState(buildThings);
    const all = useRef<Partial<Record<ThingId, Mesh | null>>>({});
    useFrame(({ clock }) => {
        const { game, holds } = street.run;
        const bob = street.calm ? 0 : Math.sin(clock.elapsedTime * 2.6) * 0.04;
        for (const id of Object.keys(THINGS) as ThingId[]) {
            const own = all.current[id];
            if (!own) continue;
            own.visible =
                holds !== id && game.step === 'ask' && !game.asked.includes(id);
            own.position.y = THINGS[id].y - 0.08 + bob;
        }
    });
    return (Object.keys(THINGS) as ThingId[]).map((id) => (
        <mesh
            key={id}
            ref={(mesh) => {
                all.current[id] = mesh;
            }}
            geometry={parts[id]}
            material={street.materials.cloth}
            position={[THINGS[id].x, THINGS[id].y, THINGS[id].z]}
            rotation-y={0.3}
            scale={1.15}
        />
    ));
}
/** What Bu holds up. */
export function Held({ street }: Props) {
    const [parts] = useState(buildThings);
    const all = useRef<Partial<Record<ThingId, Mesh | null>>>({});
    useFrame(() => {
        for (const [id, mesh] of Object.entries(all.current))
            if (mesh) mesh.visible = street.run.holds === id;
    });
    return (Object.keys(THINGS) as ThingId[]).map((id) => (
        <mesh
            key={id}
            ref={(mesh) => {
                all.current[id] = mesh;
            }}
            geometry={parts[id]}
            material={street.materials.cloth}
            scale={0.7}
        />
    ));
}

const door = (color: string, more?: 'shines') =>
    make((b) => {
        b.box(0.18, 2.24, 5.5, color, 0, 0, 0);
        for (const z of [-1.4, 1.4]) b.box(0.24, 1.7, 2.1, color, 0, 0.25, z);
        b.box(0.34, 0.14, 0.5, C.sun, 0, 1, 0);
        for (let y = 0.1; y < 2.2; y += 0.5)
            b.box(0.22, 0.05, 5.5, INK, 0, y, 0);
        if (more)
            for (const [z, y] of [
                [-1.9, 1.7],
                [0.9, 1.5],
                [1.9, 0.9],
            ]) {
                b.box(0.3, 0.05, 0.34, C.paper, -0.03, y, z);
                b.box(0.3, 0.34, 0.05, C.paper, -0.03, y - 0.15, z);
            }
    });

/** The things in the way, and everything that is done to them. */
function Jobs({ street }: Props) {
    const [parts] = useState(() => ({
        door: door('#8a7a9c'),
        pink: door('#f27aa8'),
        shiny: door('#a9cbe0', 'shines'),
        gate: door(TEAL),
        oil: make((b) => {
            const puddle = b.cyl(1.1, 1.1, 0.016, '#3a2d4e', -0.9, 0, -1, {
                sides: 24,
            });
            // Each a little higher, so they do not fight for the same place
            for (const [i, [x, z, r]] of [
                [0.7, 0.2, 1.3],
                [-0.5, 1.3, 1],
                [1.1, -1.7, 0.8],
                [0.3, -2.3, 0.7],
            ].entries())
                b.cyl(r, r, 0.016, '#3a2d4e', x, 0.005 + i * 0.005, z, {
                    sides: 24,
                    id: puddle,
                });
            for (const [x, z] of [
                [-0.7, -1.2],
                [0.9, 0.1],
                [-0.4, 1.1],
            ])
                b.cyl(0.25, 0.25, 0.02, '#7d6fb0', x, 0.02, z, { sides: 16 });
        }),
        tape: make((b) => {
            b.box(3.3, 0.02, 0.1, C.sun, 0, 0.03, 0);
            for (let x = -1.5; x < 1.6; x += 0.3)
                b.box(0.02, 0.022, 0.1, INK, x, 0.032, 0);
        }),
        pipe: make((b) => {
            b.cyl(0.19, 0.19, 0.5, '#8a9ae0', 0, 0, 0);
            for (const y of [0, 0.44]) b.cyl(0.22, 0.22, 0.07, C.sun, 0, y, 0);
        }),
        star: make((b) => {
            for (const [x, y] of [
                [0.3, 0.5],
                [-0.3, 0.2],
            ]) {
                b.box(0.3, 0.04, 0.04, C.paper, x, y, 0);
                b.box(0.04, 0.3, 0.04, C.paper, x, y - 0.13, 0);
            }
        }),
        wheel: make((b) => {
            b.add(new TorusGeometry(0.62, 0.09, 8, 28), C.red, {});
            for (let i = 0; i < 3; i++)
                b.box(0.09, 1.2, 0.09, C.red, 0, -0.6, 0, {
                    rot: [0, 0, (i * Math.PI) / 3],
                });
            b.add(ball(0.14, 12), GOLD, {});
        }),
        rust: make((b) => {
            for (let i = 0; i < 9; i++)
                b.add(ball(0.09 + (i % 3) * 0.02, 8), '#a8622f', {
                    pos: [
                        Math.sin(i * 0.7) * 0.62,
                        Math.cos(i * 0.7) * 0.62,
                        0.05,
                    ],
                    scale: [1.2, 0.8, 0.7],
                });
        }),
        rope: make((b) => {
            for (let i = 0; i < 5; i++)
                b.box(1.6, 0.07, 0.3, '#d9b98a', 0, -0.5 + i * 0.22, 0, {
                    rot: [0, 0, i % 2 ? 0.25 : -0.25],
                });
        }),
        gift: make((b) => {
            b.box(1.5, 1.5, 0.5, '#8cc4ea', 0, -0.75, 0);
            b.box(0.16, 1.52, 0.52, C.red, 0, -0.76, 0);
            b.box(1.52, 0.16, 0.52, C.red, 0, -0.08, 0);
            for (const side of [-1, 1])
                b.add(new TorusGeometry(0.2, 0.06, 8, 14), C.red, {
                    pos: [side * 0.2, 0.9, 0],
                });
        }),
    }));
    const doors = useRef<Partial<Record<string, Mesh | null>>>({});
    const first = useRef<Group>(null);
    const gate = useRef<Group>(null);
    const oil = useRef<Group>(null);
    const tape = useRef<Mesh>(null);
    const pipe = useRef<Group>(null);
    const star = useRef<Mesh>(null);
    const wheel = useRef<Group>(null);
    const rust = useRef<Mesh>(null);
    const rope = useRef<Mesh>(null);
    const gift = useRef<Mesh>(null);
    useFrame((_, dt) => {
        const { run } = street;
        const { jobs: n, step } = run.game;
        const k = Math.min(1, dt * 3);
        const look = run.look('door');
        for (const [name, mesh] of Object.entries(doors.current))
            if (mesh)
                mesh.visible =
                    name ===
                    (look === 'painted'
                        ? 'pink'
                        : look === 'washed'
                          ? 'shiny'
                          : 'door');
        // Both slide into the wall in the north
        if (first.current)
            first.current.position.z +=
                ((n > 0 ? -6.2 : -1) - first.current.position.z) * k;
        if (gate.current)
            gate.current.position.z +=
                ((step === 'room' || step === 'done' ? -6.2 : -1) -
                    gate.current.position.z) *
                k;
        if (oil.current) {
            const to = n > 2 ? 0.001 : 1;
            oil.current.scale.setScalar(
                oil.current.scale.x + (to - oil.current.scale.x) * k,
            );
            oil.current.visible = oil.current.scale.x > 0.02;
        }
        if (tape.current)
            tape.current.visible = run.look('floor') === 'measured';
        const piped = run.look('pipe');
        if (pipe.current) pipe.current.visible = piped !== 'removed';
        if (star.current) star.current.visible = piped === 'cleaned';
        if (wheel.current) wheel.current.rotation.z = -run.turned * Math.PI * 4;
        if (rust.current) rust.current.visible = n < 4;
        if (rope.current) rope.current.visible = run.look('wheel') === 'tied';
        if (gift.current)
            gift.current.visible = run.look('wheel') === 'wrapped';
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={first} position={[DOOR_X, 0, -1]}>
                {(['door', 'pink', 'shiny'] as const).map((name) => (
                    <mesh
                        key={name}
                        ref={(mesh) => {
                            doors.current[name] = mesh;
                        }}
                        geometry={parts[name]}
                        material={cloth}
                    />
                ))}
            </group>
            <group ref={gate} position={[GATE_X, 0, -1]}>
                <mesh geometry={parts.gate} material={cloth} />
            </group>
            <group ref={oil} position={[(OIL[0] + OIL[1]) / 2, 0.01, -0.8]}>
                <mesh geometry={parts.oil} material={cloth} />
            </group>
            <mesh
                ref={tape}
                geometry={parts.tape}
                material={cloth}
                position={[34.9, 0.02, -0.4]}
                visible={false}
            />
            <group ref={pipe} position={[29.6, 1.2, -3.66]}>
                <mesh geometry={parts.pipe} material={cloth} />
                <mesh
                    ref={star}
                    geometry={parts.star}
                    material={cloth}
                    position={[0, 0, 0.26]}
                    visible={false}
                />
            </group>
            <group position={[WHEEL.x, WHEEL.y, WHEEL.z]}>
                <group ref={wheel}>
                    <mesh geometry={parts.wheel} material={cloth} />
                    <mesh ref={rust} geometry={parts.rust} material={cloth} />
                </group>
                <mesh
                    ref={rope}
                    geometry={parts.rope}
                    material={cloth}
                    visible={false}
                />
                <mesh
                    ref={gift}
                    geometry={parts.gift}
                    material={cloth}
                    visible={false}
                />
            </group>
        </>
    );
}

function Paper({ street }: Props) {
    const [sheet] = useState(() => buildSheet(0.6, 0.8));
    const mesh = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        mesh.current.visible =
            street.run.game.step === 'room' && !street.run.finale;
        mesh.current.position.y =
            0.35 + (street.calm ? 0 : Math.sin(clock.elapsedTime * 3) * 0.06);
    });
    return (
        <mesh
            ref={mesh}
            geometry={sheet}
            material={street.materials.bright}
            position={[PAPER.x, 0.35, PAPER.z]}
            rotation-x={-0.3}
            visible={false}
        />
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <Things street={street} />
            <Jobs street={street} />
            <Paper street={street} />
            {(['cuc', 'thoa', 'vinh'] as const).map((who) => (
                <Folk
                    key={who}
                    street={street}
                    who={who}
                    at={() => run.people[who]}
                    does={() => {
                        if (run.finale === 'jumps') return 'worries';
                        if (run.game.step === 'wheel' && run.turned === 1)
                            return 'cheers';
                        if (
                            who === 'thoa' &&
                            run.desk.cued &&
                            run.game.step === 'who'
                        )
                            return 'points';
                        return 'calm';
                    }}
                />
            ))}
            <Bolt
                street={street}
                at={() => run.people.bolt}
                mood={() =>
                    run.rests || run.game.step === 'room' ? 'happy' : 'wary'
                }
            />
            {run.helpers.map((_, i) => (
                <Helper
                    key={i}
                    street={street}
                    n={i}
                    at={() => run.helpers[i]}
                    tool={() =>
                        run.doing?.job === i ? run.doing.tool : 'none'
                    }
                    sits={() => run.rests}
                    tilts={() => run.puzzled}
                />
            ))}
            <Reword
                street={street}
                at={REWORD}
                mood={() => run.mood}
                prints={() => run.game.step === 'room'}
            />
            <Printer
                street={street}
                at={() => run.printer}
                mood={() => 'smirk'}
            />
            <Puffs street={street} jet={() => run.water} color="#8fd0ee" />
            <Puffs street={street} jet={() => run.steam} />
        </>
    );
}

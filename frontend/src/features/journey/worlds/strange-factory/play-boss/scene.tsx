import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { TorusGeometry, type Group, type Mesh } from 'three';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Bolt } from '../kit/bolt';
import { Folk } from '../kit/people';
import { Puffs } from '../kit/puffs';
import { Reword } from '../kit/reword';
import { buildSheet, GOLD, TEAL, TIN } from '../kit/things';
import { IRON } from '../place/parts';
import { sheets, type Lane } from './data';
import { BELT, CLOCK, DRAWER, LANES, MACHINE, MOUTH, YOU_Z } from './map';
import { SIGNS, type BossRun } from './run';

type Props = { street: StreetState<BossRun> };
const LONG = BELT.z1 - BELT.z0;
const PITCH = 1.6;
const ALL: readonly Lane[] = [0, 1, 2];

/** Flat belts that roll towards you, their lamps, and the two signs of the first round. */
function Belts({ street }: Props) {
    const [parts] = useState(() => ({
        slats: make((b) => {
            for (let z = 0; z < LONG; z += 0.4)
                b.box(
                    BELT.w,
                    0.03,
                    0.36,
                    Math.round(z / 0.4) % 2 ? '#5d5580' : '#686090',
                    0,
                    0,
                    z + 0.2,
                );
            for (let z = 0.8; z < LONG; z += PITCH)
                for (const side of [-1, 1])
                    b.box(0.6, 0.02, 0.12, '#8a80ac', side * 0.19, 0.022, z, {
                        rot: [0, side * 0.75, 0],
                    });
        }),
        post: make((b) => {
            for (const side of [-1, 1])
                b.box(0.16, 1.9, 0.16, IRON, side * 1.25, 0, 0);
            b.box(2.7, 0.2, 0.24, GOLD, 0, 1.9, 0);
            b.cyl(0.26, 0.3, 0.14, IRON, 0, 2.06, 0);
        }),
        off: make((b) => b.add(ball(0.24, 14), '#8a4a52', {})),
        on: make((b) => {
            b.add(ball(0.3, 14), '#ff5a3a', {});
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                b.box(
                    0.07,
                    0.24,
                    0.05,
                    C.sun,
                    Math.sin(a) * 0.5,
                    Math.cos(a) * 0.5 - 0.12,
                    0,
                    {
                        rot: [0, 0, -a],
                    },
                );
            }
        }),
        same: make((b) => {
            b.cyl(1, 1, 0.03, '#6fbf8f', 0, 0, 0, { sides: 30 });
            for (const z of [-0.26, 0.26])
                b.box(1.1, 0.05, 0.26, C.paper, 0, 0.02, z);
        }),
        other: make((b) => {
            b.cyl(1, 1, 0.03, '#e0606a', 0, 0, 0, { sides: 30 });
            for (const z of [-0.26, 0.26])
                b.box(1.1, 0.05, 0.26, C.paper, 0, 0.02, z);
            b.box(0.2, 0.06, 1.4, C.paper, 0, 0.022, 0, { rot: [0, -0.5, 0] });
        }),
    }));
    const slats = useRef<(Mesh | null)[]>([]);
    const ons = useRef<(Mesh | null)[]>([]);
    const offs = useRef<(Mesh | null)[]>([]);
    const signs = useRef<Group>(null);
    useFrame(({ clock }) => {
        const { lanes, round, game, ending, desk } = street.run;
        const rolls = game.stage === 'fight' && round < 4 && !desk.reads;
        const time = street.calm || !rolls ? 0 : clock.elapsedTime;
        for (const own of slats.current)
            if (own)
                own.position.z = BELT.z0 + ((time * 2.4) % PITCH) - PITCH / 2;
        ALL.forEach((lane, i) => {
            const lit =
                lanes.lit(lane) &&
                (street.calm || Math.floor(clock.elapsedTime * 7) % 2 === 0);
            const on = ons.current[i];
            const off = offs.current[i];
            if (on) on.visible = lit;
            if (off) off.visible = !lit;
        });
        if (signs.current)
            signs.current.visible =
                round === 1 && game.stage === 'fight' && !ending;
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            {ALL.map((lane, i) => (
                <group key={lane} position-x={LANES[lane]}>
                    <mesh
                        ref={(own) => {
                            slats.current[i] = own;
                        }}
                        geometry={parts.slats}
                        material={cloth}
                        position={[0, 0.005, BELT.z0]}
                    />
                    <group position-z={BELT.z0 + 1.5}>
                        <mesh geometry={parts.post} material={cloth} />
                        <mesh
                            ref={(own) => {
                                offs.current[i] = own;
                            }}
                            geometry={parts.off}
                            material={cloth}
                            position-y={2.4}
                        />
                        <mesh
                            ref={(own) => {
                                ons.current[i] = own;
                            }}
                            geometry={parts.on}
                            material={bright}
                            position-y={2.4}
                            visible={false}
                        />
                    </group>
                </group>
            ))}
            <group ref={signs}>
                {SIGNS.map(({ lane, same }) => (
                    <mesh
                        key={lane}
                        geometry={same ? parts.same : parts.other}
                        material={bright}
                        position={[LANES[lane], 0.05, YOU_Z - 0.1]}
                        scale={1.1}
                    />
                ))}
            </group>
        </>
    );
}

/** Boxes that hit, boxes that carry words, and the one that you end up in. */
function Boxes({ street }: Props) {
    const [parts] = useState(() => ({
        box: make((b) => {
            b.box(1.9, 0.5, 0.9, '#d9a066', 0, 0, 0);
            b.box(1.96, 0.1, 0.96, '#8a5a3c', 0, 0.2, 0);
            b.box(0.24, 0.51, 0.92, C.butter, 0, 0, 0);
        }),
        word: make((b) => {
            b.box(2, 0.72, 1.2, '#8cc4ea', 0, 0, 0);
            b.box(2.08, 0.1, 1.28, TEAL, 0, 0.66, 0);
            b.box(1.5, 0.36, 0.03, C.paper, 0, 0.18, 0.61);
        }),
        gift: make((b) => {
            b.box(1.2, 0.62, 1.1, '#e9a9bd', 0, 0, 0);
            b.box(0.2, 0.63, 1.12, C.red, 0, 0, 0);
            b.box(1.22, 0.63, 0.2, C.red, 0, 0, 0);
            // A bow in front
            for (const side of [-1, 1])
                b.add(new TorusGeometry(0.2, 0.07, 8, 16), C.red, {
                    pos: [side * 0.22, 0.46, 0.62],
                    rot: [0, 0, side * 0.4],
                });
            b.add(ball(0.1, 10), C.sun, { pos: [0, 0.44, 0.66] });
        }),
    }));
    const boxes = useRef<(Mesh | null)[]>([]);
    const words = useRef<(Mesh | null)[]>([]);
    const gift = useRef<Mesh>(null);
    useFrame(() => {
        const { lanes, trio, packed, you } = street.run;
        const out = lanes.boxes.filter(({ warn }) => warn <= 0);
        boxes.current.forEach((own, i) => {
            if (!own) return;
            const box = out[i];
            own.visible = !!box;
            if (box) own.position.set(LANES[box.lane], 0.05, box.z);
        });
        words.current.forEach((own, i) => {
            if (!own) return;
            own.visible = trio !== undefined;
            if (trio !== undefined)
                own.position.set(LANES[ALL[i]], 0.05, wordZ(trio));
        });
        if (!gift.current) return;
        gift.current.visible = packed;
        gift.current.position.set(you.x, 0.02, you.z);
    });
    const { cloth } = street.materials;
    return (
        <>
            {[0, 1, 2, 3, 4].map((i) => (
                <mesh
                    key={i}
                    ref={(own) => {
                        boxes.current[i] = own;
                    }}
                    geometry={parts.box}
                    material={cloth}
                    visible={false}
                />
            ))}
            {ALL.map((lane, i) => (
                <mesh
                    key={lane}
                    ref={(own) => {
                        words.current[i] = own;
                    }}
                    geometry={parts.word}
                    material={cloth}
                    visible={false}
                />
            ))}
            <mesh
                ref={gift}
                geometry={parts.gift}
                material={cloth}
                visible={false}
            />
        </>
    );
}
/** Out of the machine, and right up to you. */
export const wordZ = (part: number) =>
    BELT.z0 + 2 + part * (YOU_Z - 1.1 - BELT.z0 - 2);

/** Three labels that fly, and two hundred at the end. */
function Labels({ street }: Props) {
    const [parts] = useState(() => ({
        label: buildSheet(0.95, 0.68),
        burnt: make((b) => {
            b.box(0.95, 0.68, 0.02, '#5b3a3a', 0, 0, 0);
            for (const [x, y] of [
                [-0.4, 0.6],
                [0.3, 0.05],
                [0.42, 0.5],
            ])
                b.add(ball(0.09, 8), '#ff7a3a', {
                    pos: [x, y, 0.02],
                    scale: [1, 1, 0.3],
                });
        }),
        small: make((b) => {
            b.box(0.6, 0.42, 0.02, C.paper, 0, 0, 0);
            b.box(0.6, 0.09, 0.024, C.red, 0, 0.33, 0);
            b.box(0.4, 0.05, 0.024, '#b9a9c8', 0, 0.16, 0);
        }),
    }));
    const all = useRef<(Group | null)[]>([]);
    const fire = useRef<Mesh>(null);
    const many = useRef<(Mesh | null)[]>([]);
    const from = useRef(0);
    useFrame(({ clock }) => {
        const { game, held, burns, ending, desk, sheetAt } = street.run;
        const time = street.calm ? 0 : clock.elapsedTime;
        const flies =
            game.round === 4 &&
            game.read &&
            game.n === 0 &&
            game.stage === 'fight' &&
            game.packed === undefined;
        sheets.forEach(({ id }, i) => {
            const own = all.current[i];
            if (!own) return;
            own.visible =
                flies && id !== held && !game.burnt.includes(id) && !desk.reads;
            const { x, z } = sheetAt(id);
            own.position.set(x, 0.85 + Math.sin(time * 2 + i) * 0.16, z);
            own.rotation.set(
                -0.35,
                Math.sin(time * 0.9 + i) * 0.35,
                Math.sin(time * 1.7 + i) * 0.1,
            );
        });
        if (fire.current) {
            fire.current.visible = !!burns;
            fire.current.rotation.z = Math.sin(time * 20) * 0.06;
        }
        if (!ending) from.current = clock.elapsedTime;
        const since = clock.elapsedTime - from.current;
        many.current.forEach((own, i) => {
            if (!own) return;
            own.visible = !!ending;
            if (!ending) return;
            // Out of the mouth, up, and slowly down everywhere
            const t0 = Math.max(0, since * 0.5 - i * 0.045);
            const k = street.calm ? 0.6 : (t0 % 1.4) / 1.4;
            const a = i * 2.4;
            const far = 2 + (i % 9) * 1.05;
            own.visible = t0 > 0;
            own.position.set(
                Math.sin(a) * far * Math.min(1, k * 2),
                1.4 + Math.sin(Math.min(1, k * 1.15) * Math.PI) * 4.4 - k * 1.2,
                MOUTH.z + (Math.cos(a) * far * 0.6 + 4.6) * Math.min(1, k * 2),
            );
            own.rotation.set(a + time * 2, time + a, a);
        });
    });
    const { bright, cloth } = street.materials;
    return (
        <>
            {sheets.map(({ id }, i) => (
                <group
                    key={id}
                    ref={(own) => {
                        all.current[i] = own;
                    }}
                    visible={false}
                >
                    <mesh geometry={parts.label} material={bright} />
                </group>
            ))}
            <mesh
                ref={fire}
                geometry={parts.burnt}
                material={cloth}
                position={[MOUTH.x, 1.5, MOUTH.z + 0.5]}
                visible={false}
            />
            {Array.from({ length: 44 }, (_, i) => (
                <mesh
                    key={i}
                    ref={(own) => {
                        many.current[i] = own;
                    }}
                    geometry={parts.small}
                    material={bright}
                    visible={false}
                />
            ))}
        </>
    );
}

/** Half an hour is all you have. */
function Hands({ street }: Props) {
    const [parts] = useState(() =>
        [CLOCK.r * 0.45, CLOCK.r * 0.66].map((long, i) =>
            make((b) => b.box(i ? 0.07 : 0.11, long, 0.04, INK, 0, 0, 0)),
        ),
    );
    const hands = useRef<(Mesh | null)[]>([]);
    useFrame((_, dt) => {
        const { ending, game } = street.run;
        const hours = ending || game.stage === 'done' ? 6 : 5.5;
        [hours / 12, hours % 1].forEach((part, i) => {
            const own = hands.current[i];
            if (!own) return;
            // The long one goes on over the top
            const to = -(i && hours === 6 ? 1 : part) * Math.PI * 2;
            own.rotation.z += (to - own.rotation.z) * Math.min(1, dt * 3);
        });
    });
    return parts.map((shape, i) => (
        <mesh
            key={shape.id}
            ref={(own) => {
                hands.current[i] = own;
            }}
            geometry={shape}
            material={street.materials.cloth}
            position={[CLOCK.x, CLOCK.y, CLOCK.z + 0.18]}
        />
    ));
}

/** A drawer that nobody has opened for twenty years. */
function Drawer({ street }: Props) {
    const [parts] = useState(() => ({
        drawer: make((b) => {
            b.box(1.1, 0.5, 0.9, C.wood, 0, 0, 0);
            b.box(1.2, 0.56, 0.1, GOLD, 0, -0.03, 0.46);
            b.add(ball(0.08, 10), IRON, { pos: [0, 0.25, 0.55] });
            b.box(0.95, 0.04, 0.75, INK, 0, 0.49, -0.02);
        }),
        ticket: make((b) => {
            b.box(0.44, 0.3, 0.02, '#f6e3b8', 0, 0, 0);
            b.add(new TorusGeometry(0.07, 0.02, 6, 14), '#8a5a3c', {
                pos: [0, 0.15, 0.015],
            });
        }),
        radio: make((b) => {
            b.box(0.7, 0.44, 0.26, '#8a5a3c', 0, 0, 0);
            b.cyl(0.13, 0.13, 0.04, C.sun, -0.17, 0.2, 0.13, {
                rot: [Math.PI / 2, 0, 0],
            });
            for (const y of [0.1, 0.18, 0.26])
                b.box(0.22, 0.03, 0.02, INK, 0.16, y, 0.135);
            b.cyl(0.012, 0.012, 0.6, TIN, 0.26, 0.4, 0, {
                rot: [0, 0, -0.4],
                sides: 6,
            });
        }),
    }));
    const drawer = useRef<Mesh>(null);
    const ticket = useRef<Mesh>(null);
    const radio = useRef<Mesh>(null);
    useFrame(({ clock }, dt) => {
        const { ending, game, crowd } = street.run;
        const open =
            ending === 'ticket' || ending === 'radio' || game.stage === 'done';
        if (drawer.current)
            drawer.current.position.z +=
                ((open ? DRAWER.z + 1.1 : DRAWER.z - 0.1) -
                    drawer.current.position.z) *
                Math.min(1, dt * 4);
        if (ticket.current) {
            ticket.current.visible = open;
            ticket.current.position.y =
                1.5 +
                (street.calm ? 0 : Math.sin(clock.elapsedTime * 2) * 0.08);
            ticket.current.rotation.y = street.calm ? 0 : clock.elapsedTime;
        }
        if (!radio.current) return;
        const { x, z } = crowd.bolt;
        radio.current.visible = !!ending;
        radio.current.position.set(
            x + 0.75,
            0.02 +
                (ending === 'radio' && !street.calm
                    ? Math.abs(Math.sin(clock.elapsedTime * 9)) * 0.06
                    : 0),
            z + 0.5,
        );
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            <mesh
                ref={drawer}
                geometry={parts.drawer}
                material={cloth}
                position={[DRAWER.x, 0.5, DRAWER.z]}
            />
            <mesh
                ref={ticket}
                geometry={parts.ticket}
                material={bright}
                position={[DRAWER.x, 1.5, DRAWER.z + 1.2]}
                visible={false}
                scale={1.5}
            />
            <mesh
                ref={radio}
                geometry={parts.radio}
                material={cloth}
                visible={false}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const thanks = () => run.ending || run.game.stage === 'done';
    return (
        <>
            <Reword
                street={street}
                at={MACHINE}
                mood={() => run.mood}
                prints={() => !run.desk.reads}
                bow={() => !!thanks()}
                shakes={() => (run.mood === 'confused' ? 1.6 : 0.5)}
            />
            <Belts street={street} />
            <Boxes street={street} />
            <Labels street={street} />
            <Drawer street={street} />
            <Hands street={street} />
            {(['cuc', 'thoa', 'vinh'] as const).map((who) => (
                <Folk
                    key={who}
                    street={street}
                    who={who}
                    at={() => (thanks() ? run.crowd[who] : undefined)}
                    does={() => (who === 'cuc' ? 'calm' : 'cheers')}
                />
            ))}
            <Bolt
                street={street}
                at={() => (thanks() ? run.crowd.bolt : undefined)}
                mood={() => 'happy'}
            />
            <Puffs
                street={street}
                jet={() =>
                    run.mood === 'confused' && run.game.stage === 'fight'
                        ? {
                              from: { x: 0, y: 6.4, z: MACHINE.z },
                              to: { x: 0, y: 9, z: MACHINE.z },
                              size: 2.4,
                              wide: 1.2,
                          }
                        : undefined
                }
            />
        </>
    );
}
/** The label you have caught. */
export function Held({ street }: Props) {
    const [sheet] = useState(() => buildSheet(0.3, 0.22));
    return <mesh geometry={sheet} material={street.materials.bright} />;
}

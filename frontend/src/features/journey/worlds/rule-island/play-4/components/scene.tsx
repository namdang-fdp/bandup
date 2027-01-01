import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { ConeGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { Orchestra } from '../../place/orchestra';
import { Islander, SheepAt, Villager } from '../../place/people';
import { MACHINE, STEP, TOP_Y, UP, WIDE } from '../../place/tower';
import { useMade, Waves } from '../../place/things';
import {
    COILS,
    DOORS,
    GAP,
    KEYS,
    MICS,
    PADS,
    RECORDER,
    SWITCHES,
    WINDOW,
} from '../data/map';
import type { TowerRun } from '../engine/run';

type Props = { street: StreetState<TowerRun> };
const WOOD = '#b87a52';
const GOLD = '#f0b93f';

/** Two levers under two lamps. */
function Switches({ street }: Props) {
    const levers = useRef<(Group | null)[]>([]);
    const lamps = useRef<(Group | null)[]>([]);
    const box = useMade(street, (b) => {
        b.box(0.7, 0.9, 0.16, '#6b5a70', 0, 0.8, 0);
        b.box(0.1, 0.5, 0.06, '#351d2d', 0, 1, 0.08);
        b.cyl(0.14, 0.14, 0.1, '#6b5a70', 0, 1.95, 0, { sides: 12 });
    });
    const lever = useMade(street, (b) => {
        b.cyl(0.035, 0.035, 0.42, '#d5d3dd', 0, 0, 0, { sides: 8 });
        b.add(new SphereGeometry(0.09, 10, 8), '#e0312f', {
            pos: [0, 0.44, 0],
        });
    });
    const off = useMade(street, (b) =>
        b.add(new SphereGeometry(0.17, 12, 9), '#8d8496', {
            pos: [0, 2.15, 0],
        }),
    );
    const on = useMade(street, (b) =>
        b.add(new SphereGeometry(0.19, 12, 9), '#ffe27a', {
            pos: [0, 2.15, 0],
        }),
    );
    useFrame(({ clock }) => {
        SWITCHES.forEach((_, i) => {
            const left = street.run.lights[i];
            const lit =
                left > 90 ||
                (left > 0 &&
                    (left > 1.5 || Math.sin(clock.elapsedTime * 22) > 0));
            const arm = levers.current[i];
            const lamp = lamps.current[i];
            if (arm) arm.rotation.x = left > 0 ? -0.5 : 2.4;
            if (!lamp) return;
            lamp.children[0].visible = !lit;
            lamp.children[1].visible = lit;
        });
    });
    const { toon, bright } = street.materials;
    return SWITCHES.map(({ x }, i) => (
        <group key={x} position={[x, 0, -3.88]}>
            <mesh geometry={box} material={toon} />
            <group
                ref={(group) => {
                    levers.current[i] = group;
                }}
                position={[0, 1.22, 0.1]}
            >
                <mesh geometry={lever} material={toon} />
            </group>
            <group
                ref={(group) => {
                    lamps.current[i] = group;
                }}
            >
                <mesh geometry={off} material={toon} />
                <mesh geometry={on} material={bright} />
            </group>
        </group>
    ));
}
/** A grille that slides up when the floor is done. */
function Grille({ street, floor }: Props & { floor: 0 | 3 }) {
    const bars = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 6; i++)
            b.cyl(0.045, 0.045, 2.1, '#8d8496', 0, 0, -0.8 + i * 0.32, {
                sides: 7,
            });
        for (const y of [0.35, 1.7]) b.box(0.07, 0.09, 1.9, GOLD, 0, y, 0);
    });
    const frame = useMade(street, (b) => {
        for (const z of [-1, 1]) b.box(0.3, 2.5, 0.16, WOOD, 0, 0, z);
        b.box(0.3, 0.2, 2.2, WOOD, 0, 2.4, 0);
    });
    useFrame((_, dt) => {
        if (!bars.current) return;
        const { game, cracked } = street.run;
        const open =
            game.stage !== 'floor' ||
            game.floor > floor ||
            (game.floor === floor && game.open);
        const wanted = open ? 2.25 : floor === 3 && cracked > 0 ? 0.35 : 0;
        bars.current.position.y +=
            (wanted - bars.current.position.y) *
            (street.calm ? 1 : Math.min(1, dt * 5));
    });
    return (
        <group position={[floor * STEP + WIDE, floor * UP, 0]}>
            <mesh geometry={frame} material={street.materials.toon} />
            <group ref={bars}>
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
        </group>
    );
}
/** The hole in the floor, the planks over it, and two ropes. */
function Gap({ street }: Props) {
    const planks = useRef<Group>(null);
    const coils = useRef<(Group | null)[]>([]);
    const [x0, x1, z0, z1] = GAP;
    const [w, x] = [x1 - x0, (x0 + x1) / 2];
    const hole = useMade(street, (b) => {
        b.box(w, 0.02, z1 - z0, '#3a2a50', 0, 0.01, (z0 + z1) / 2);
        for (const z of [-3, -1.9, 1.9, 3])
            b.box(w - 0.6, 0.015, 0.1, '#55406e', 0, 0.025, z);
        for (const side of [-1, 1])
            b.box(0.12, 0.1, z1 - z0, GOLD, (side * w) / 2, 0, 0);
    });
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 7; i++)
            b.box(
                w / 7 - 0.05,
                0.1,
                1.7,
                i % 2 ? '#c98f62' : '#d9a273',
                -w / 2 + (i + 0.5) * (w / 7),
                0.05,
                0,
            );
        for (const z of [-0.9, 0.9])
            b.box(w + 0.3, 0.06, 0.06, '#f0dcb4', 0, 0.5, z);
    });
    const coil = useMade(street, (b) => {
        for (let i = 0; i < 3; i++)
            b.add(new TorusGeometry(0.3 - i * 0.03, 0.06, 6, 18), '#f0dcb4', {
                pos: [0, 0.08 + i * 0.11, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        b.cyl(0.4, 0.44, 0.05, WOOD, 0, 0, 0, { sides: 14 });
    });
    useFrame(({ clock }) => {
        const { bends, ropes } = street.run;
        if (planks.current) {
            planks.current.scale.y = 1;
            planks.current.position.y =
                bends > 0 ? -0.35 + Math.sin(clock.elapsedTime * 14) * 0.05 : 0;
            planks.current.rotation.z = bends > 0 ? 0.08 : 0;
        }
        coils.current.forEach((each, i) => {
            if (each) each.visible = !ropes.includes(i);
        });
    });
    const { toon } = street.materials;
    return (
        <>
            <group position={[x, UP, 0]}>
                <mesh geometry={hole} material={toon} />
                <group ref={planks}>
                    <mesh geometry={shape} material={toon} />
                </group>
            </group>
            {COILS.map((at, i) => (
                <group
                    key={at.z}
                    ref={(group) => {
                        coils.current[i] = group;
                    }}
                    position={[at.x, UP, at.z + (i ? 0.5 : -0.5)]}
                >
                    <mesh geometry={coil} material={toon} />
                </group>
            ))}
        </>
    );
}
/** Two doors, two keys, one window. */
function Doors({ street }: Props) {
    const y = 2 * UP;
    const keys = useRef<(Group | null)[]>([]);
    const leaves = useRef<(Group | null)[]>([]);
    const heaps = useRef<(Group | null)[]>([]);
    const key = useMade(street, (b) => {
        b.add(new TorusGeometry(0.13, 0.04, 6, 14), GOLD, { pos: [0, 0, 0] });
        b.box(0.06, 0.42, 0.05, GOLD, 0, -0.54, 0);
        b.box(0.14, 0.06, 0.05, GOLD, 0.07, -0.5, 0);
        b.box(0.1, 0.12, 0.08, WOOD, 0, 0.1, -0.05);
    });
    const frame = useMade(street, (b) => {
        for (const side of [-1, 1])
            b.box(0.14, 2.2, 0.16, WOOD, side * 0.62, 0, 0);
        b.box(1.4, 0.16, 0.16, WOOD, 0, 2.15, 0);
        b.box(1.1, 2.1, 0.04, '#3a2a50', 0, 0, -0.04);
    });
    const leaf = useMade(street, (b) => {
        b.box(1.08, 2.08, 0.08, '#c0654f', 0.54, 0, 0.04);
        b.box(0.7, 0.7, 0.1, '#d98a6f', 0.54, 1.1, 0.05);
        b.box(0.18, 0.24, 0.1, GOLD, 0.9, 0.85, 0.08);
    });
    const heap = useMade(street, (b) => {
        for (const [x, z, s, turn] of [
            [-0.3, 0.5, 0.5, 0.4],
            [0.35, 0.7, 0.42, -0.8],
            [0, 1.1, 0.36, 2],
            [0.1, 0.5, 0.4, 1.2],
        ])
            b.add(new ConeGeometry(0.5 * s, 1.1 * s, 12), GOLD, {
                pos: [x, 0.22 * s + (z < 0.6 ? 0.35 : 0.1), z],
                rot: [1.3, turn, 0],
            });
    });
    const sill = useMade(street, (b) => {
        b.box(0.14, 1.5, 1.7, '#e8c9a8', 0, 0.75, 0);
        b.box(0.1, 1.25, 1.45, '#cfeaf5', -0.06, 0.88, 0);
        b.box(0.12, 1.25, 0.06, '#e8c9a8', -0.1, 0.88, 0);
        b.tube(
            [
                [-0.15, 2.2, 0.5],
                [-0.2, 1.3, 0.62],
                [-0.15, 0.4, 0.55],
            ],
            0.04,
            '#f0dcb4',
        );
    });
    useFrame((_, dt) => {
        const { tried, fell } = street.run;
        keys.current.forEach((each, i) => {
            if (each) each.rotation.z = tried.has(i) ? 0.5 : 0;
        });
        leaves.current.forEach((each, i) => {
            const open = fell[i] < 20;
            if (each)
                each.rotation.y +=
                    ((open ? -1.9 : 0) - each.rotation.y) * Math.min(1, dt * 7);
            const pile = heaps.current[i];
            if (pile) pile.visible = open;
        });
    });
    const { toon } = street.materials;
    return (
        <>
            {KEYS.map(({ x }, i) => (
                <group
                    key={x}
                    ref={(group) => {
                        keys.current[i] = group;
                    }}
                    position={[x, y + 1.7, -3.9]}
                >
                    <mesh geometry={key} material={street.materials.bright} />
                </group>
            ))}
            {DOORS.map(({ x }, i) => (
                <group key={x} position={[x, y, -3.93]}>
                    <mesh geometry={frame} material={toon} />
                    <group
                        ref={(group) => {
                            leaves.current[i] = group;
                        }}
                        position-x={-0.54}
                    >
                        <mesh geometry={leaf} material={toon} />
                    </group>
                    <group
                        ref={(group) => {
                            heaps.current[i] = group;
                        }}
                    >
                        <mesh geometry={heap} material={toon} />
                    </group>
                </group>
            ))}
            <mesh
                geometry={sill}
                material={toon}
                position={[2 * STEP + WIDE - 0.12, y, WINDOW.z]}
            />
        </>
    );
}
function Pads({ street }: Props) {
    const pads = useRef<(Group | null)[]>([]);
    const shape = useMade(street, (b) => {
        b.cyl(0.62, 0.7, 0.12, '#6b5a70', 0, 0, 0, { sides: 18 });
    });
    const top = useMade(street, (b) =>
        b.cyl(0.52, 0.52, 0.12, '#e0312f', 0, 0, 0, { sides: 18 }),
    );
    useFrame(() => {
        const { you, sheep } = street.run;
        PADS.forEach((at, i) => {
            const down = [you, sheep].some(
                ({ x, z }) => Math.hypot(x - at.x, z - at.z) < 0.7,
            );
            const pad = pads.current[i];
            if (pad) pad.position.y = down ? 0.03 : 0.12;
        });
    });
    return PADS.map((at, i) => (
        <group key={at.x} position={[at.x, 3 * UP, at.z]}>
            <mesh geometry={shape} material={street.materials.toon} />
            <group
                ref={(group) => {
                    pads.current[i] = group;
                }}
            >
                <mesh geometry={top} material={street.materials.toon} />
            </group>
        </group>
    ));
}
function Tables({ street }: Props) {
    const reels = useRef<(Group | null)[]>([]);
    const mics = useMade(street, (b) => {
        b.box(1.5, 0.08, 0.6, WOOD, 0, 0.72, 0);
        for (const x of [-0.65, 0.65]) b.box(0.08, 0.72, 0.5, WOOD, x, 0, 0);
        for (const x of [-0.4, 0.4]) {
            b.cyl(0.14, 0.16, 0.05, '#351d2d', x, 0.8, 0, { sides: 12 });
            b.cyl(0.025, 0.025, 0.4, '#d5d3dd', x, 0.84, 0, { sides: 6 });
            b.add(new SphereGeometry(0.13, 12, 9), x < 0 ? '#d5d3dd' : GOLD, {
                pos: [x, 1.32, 0],
                scale: [1, 1.3, 1],
            });
        }
    });
    const recorder = useMade(street, (b) => {
        b.box(1.7, 0.75, 0.6, WOOD, 0, 0, 0);
        b.box(1.5, 0.95, 0.35, '#3f8f95', 0, 0.75, -0.05);
        for (let i = 0; i < 3; i++)
            b.cyl(0.07, 0.07, 0.06, '#fff4e6', -0.35 + i * 0.35, 0.83, 0.14, {
                rot: [Math.PI / 2, 0, 0],
                sides: 12,
            });
    });
    const reel = useMade(street, (b) => {
        b.cyl(0.27, 0.27, 0.05, '#351d2d', 0, -0.025, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2;
            b.cyl(
                0.07,
                0.07,
                0.06,
                '#fff4e6',
                Math.cos(a) * 0.14,
                Math.sin(a) * 0.14 - 0.03,
                0.01,
                { rot: [Math.PI / 2, 0, 0], sides: 10 },
            );
        }
    });
    useFrame((_, dt) => {
        if (!street.run.tuner || street.calm) return;
        for (const each of reels.current) if (each) each.rotation.z -= dt * 2.4;
    });
    const { toon } = street.materials;
    return (
        <>
            <mesh
                geometry={mics}
                material={toon}
                position={[MICS.x, TOP_Y, MICS.z - 0.95]}
            />
            <group position={[RECORDER.x, TOP_Y, RECORDER.z - 0.95]}>
                <mesh geometry={recorder} material={toon} />
                {[-0.4, 0.4].map((x, i) => (
                    <group
                        key={x}
                        ref={(group) => {
                            reels.current[i] = group;
                        }}
                        position={[x, 1.38, 0.17]}
                    >
                        <mesh geometry={reel} material={toon} />
                    </group>
                ))}
            </group>
        </>
    );
}
/** In two halves, from the middle to the sides. */
function Curtain({ street }: Props) {
    const halves = useRef<(Group | null)[]>([]);
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 20; i++)
            b.cyl(
                0.27,
                0.34,
                3.4,
                i % 2 ? '#a32748' : '#c43a5c',
                0.25 + i * 0.49,
                0,
                0,
                { sides: 9 },
            );
        b.box(9.9, 0.16, 0.3, GOLD, 4.95, 3.3, 0);
    });
    useFrame((_, dt) => {
        halves.current.forEach((half, i) => {
            if (!half) return;
            const wanted = (street.run.curtain ? 0.13 : 1) * (i ? 1 : -1);
            const k = street.calm ? 1 : Math.min(1, dt * 2.6);
            half.scale.x += (wanted - half.scale.x) * k;
            const at = street.run.curtain ? (i ? 82.6 : 65.4) : 74;
            half.position.x += (at - half.position.x) * k;
        });
    });
    return [0, 1].map((i) => (
        <group
            key={i}
            ref={(group) => {
                halves.current[i] = group;
            }}
            position={[74, TOP_Y, -3.4]}
            scale-x={i ? 1 : -1}
        >
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    ));
}
/** Who speaks on the radio is heard next to Bu. */
function Radio({ street }: Props) {
    const box = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.box(0.17, 0.26, 0.1, '#3f8f95', 0, 0, 0);
        b.cyl(0.012, 0.012, 0.22, '#351d2d', 0.05, 0.25, 0, { sides: 5 });
        b.box(0.1, 0.08, 0.02, '#fbd452', 0, 0.14, 0.055);
    });
    useFrame(() => {
        const { you, game } = street.run;
        const at = {
            x: you.x + 0.5,
            y: you.y + you.air + 0.72,
            z: you.z + 0.05,
            seen: false,
        };
        street.setHead('kien', at);
        street.setHead('hanh', at);
        street.setHead('yen', { x: 3, y: 3.2, z: -3.6, seen: false });
        if (!box.current) return;
        box.current.visible = game.stage !== 'done' && !street.run.curtain;
        box.current.position.set(
            you.x + 0.3,
            you.y + you.air + 0.3,
            you.z + 0.16,
        );
    });
    return (
        <group ref={box}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <Switches street={street} />
            <Grille street={street} floor={0} />
            <Gap street={street} />
            <Doors street={street} />
            <Pads street={street} />
            <Grille street={street} floor={3} />
            <Tables street={street} />
            <Curtain street={street} />
            <Radio street={street} />
            <Orchestra
                street={street}
                at={MACHINE}
                beat={() => (run.curtain ? 1 : 0.4)}
            />
            <SheepAt street={street} at={() => run.sheep} />
            <Islander
                street={street}
                who="noise"
                size={1.05}
                at={() => run.noise}
                mood={() => run.desk.mood('noise') ?? 'happy'}
                gesture={() => 'drums'}
            />
            {run.people.map((one, i) => (
                <Villager
                    key={i}
                    street={street}
                    look={i}
                    at={() => one.who}
                    gesture={() =>
                        run.acts === 'hands'
                            ? 'hands'
                            : run.acts === 'sit'
                              ? 'ears'
                              : undefined
                    }
                />
            ))}
            {run.flock.map((each, i) => (
                <SheepAt
                    key={i}
                    street={street}
                    at={() => (run.acts === 'sleep' ? each : undefined)}
                />
            ))}
            <Waves
                street={street}
                color="#ff8f5a"
                size={2.4}
                at={() =>
                    run.windy && run.horn.phase === 'blows'
                        ? {
                              x: run.you.x + 1.6,
                              y: run.you.y + 1.4,
                              z: run.you.z,
                          }
                        : undefined
                }
            />
        </>
    );
}

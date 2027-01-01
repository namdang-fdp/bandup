import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { Orchestra } from '../../place/orchestra';
import { Islander, SheepAt, type Gesture } from '../../place/people';
import { useMade, Waves } from '../../place/things';
import { MACHINE, TOP_Y, UP } from '../../place/tower';
import {
    BROKEN,
    COINS,
    DRUMS,
    GAP,
    ROPES,
    SHIELDS,
    SHIP,
    SPLASH,
} from '../data/map';
import type { BossRun } from '../engine/run';
import { FALLS, type Pot } from '../logic/beat';
import { Rugs } from './rugs';

type Props = { street: StreetState<BossRun> };
const GOLD = '#f0b93f';
const MOST = 9;

/** Pots from the big machine. The shadow on the floor is there first. */
function Pots({ street }: Props) {
    const pots = useRef<(Group | null)[]>([]);
    const shades = useRef<(Mesh | null)[]>([]);
    const shape = useMade(street, (b) => {
        b.cyl(0.42, 0.34, 0.42, '#d98352', 0, 0, 0, { sides: 16 });
        b.cyl(0.46, 0.46, 0.06, '#c06f42', 0, 0.4, 0, { sides: 16 });
        for (const x of [-0.5, 0.5])
            b.add(new TorusGeometry(0.1, 0.035, 5, 10), '#6b5a70', {
                pos: [x, 0.3, 0],
            });
    });
    useFrame(() => {
        const list: readonly (Pot | undefined)[] = street.run.arena.pots;
        for (let i = 0; i < MOST; i++) {
            const pot = list[i];
            const [own, shade] = [pots.current[i], shades.current[i]];
            if (!own || !shade) continue;
            own.visible = shade.visible = !!pot;
            if (!pot) continue;
            const k = Math.max(0, pot.left) / FALLS;
            // With a shield over you it jumps off to the side.
            const lies = pot.left < 0;
            own.position.set(
                pot.x,
                TOP_Y +
                    k * k * 9 +
                    (lies
                        ? Math.sin(Math.min(1, -pot.left * 3) * Math.PI) * 0.4
                        : 0),
                pot.z,
            );
            own.rotation.set(k * 5 + (lies ? 1.2 : 0), pot.n, 0);
            shade.position.set(pot.x, TOP_Y + 0.07, pot.z);
            shade.scale.setScalar(0.35 + (1 - k) * 0.75);
        }
    });
    return Array.from({ length: MOST }, (_, i) => (
        <group key={i}>
            <group
                ref={(group) => {
                    pots.current[i] = group;
                }}
                visible={false}
            >
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
            <mesh
                ref={(mesh) => {
                    shades.current[i] = mesh;
                }}
                rotation-x={-Math.PI / 2}
                layers={1}
                visible={false}
            >
                <circleGeometry args={[0.72, 24]} />
                <meshBasicMaterial
                    color="#3a1f4a"
                    transparent
                    opacity={0.5}
                    depthWrite={false}
                />
            </mesh>
        </group>
    ));
}

/** Two drums, two ropes over a gap, or two shields. */
function Pairs({ street }: Props) {
    const sets = useRef<Record<string, Group | null>>({});
    const drums = useRef<(Group | null)[]>([]);
    const ropes = useRef<(Group | null)[]>([]);
    const shields = useRef<(Group | null)[]>([]);
    const drum = useMade(street, (b) => {
        b.cyl(0.72, 0.72, 0.85, '#c5303f', 0, 0.1, 0, { sides: 22 });
        for (const y of [0.1, 0.9])
            b.cyl(0.78, 0.78, 0.1, GOLD, 0, y, 0, { sides: 22 });
        b.cyl(0.69, 0.69, 0.04, '#fff4e6', 0, 0.97, 0, { sides: 22 });
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            b.box(
                0.05,
                0.75,
                0.05,
                GOLD,
                Math.cos(a) * 0.74,
                0.16,
                Math.sin(a) * 0.74,
            );
        }
    });
    const gap = useMade(street, (b) => {
        const [x0, x1, z0, z1] = GAP;
        b.box(x1 - x0, 0.03, z1 - z0, '#2b1c40', 0, 0, (z0 + z1) / 2);
        for (const side of [-1, 1])
            for (let z = z0 + 0.4; z < z1; z += 0.9)
                b.box(
                    0.16,
                    0.09,
                    0.8,
                    side > 0 ? '#9f86b0' : '#b39ac2',
                    (side * (x1 - x0)) / 2,
                    0,
                    z,
                    { rot: [0, side * 0.1, 0] },
                );
    });
    const rope = useMade(street, (b) => {
        b.cyl(0.07, 0.09, 2.6, '#8a5a3c', 0, 0, 0, { sides: 8 });
        b.cyl(0.07, 0.09, 2.6, '#8a5a3c', 2.8, 0, 0, { sides: 8 });
        // It is worn through in the middle.
        b.tube(
            [
                [0, 2.5, 0],
                [0.7, 1.9, 0],
                [1.25, 1.7, 0],
            ],
            0.05,
            '#f0dcb4',
        );
        b.tube(
            [
                [2.8, 2.5, 0],
                [2.1, 1.9, 0],
                [1.5, 1.72, 0],
            ],
            0.05,
            '#f0dcb4',
        );
        for (const [x, lean] of [
            [1.28, 0.5],
            [1.48, -0.5],
        ])
            b.cyl(0.012, 0.03, 0.25, '#e0c48c', x, 1.5, 0, {
                sides: 5,
                rot: [0, 0, lean],
            });
    });
    const shield = useMade(street, (b) => {
        b.cyl(0.62, 0.62, 0.1, '#3f8f95', 0, 0, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 26,
        });
        b.add(new TorusGeometry(0.6, 0.07, 6, 28), GOLD, {
            pos: [0, 0.05, 0.02],
        });
        b.add(new SphereGeometry(0.17, 12, 8), GOLD, {
            pos: [0, 0.05, 0.08],
            scale: [1, 1, 0.6],
        });
    });
    useFrame(({ clock }) => {
        const { arena, you } = street.run;
        const time = clock.elapsedTime;
        for (const [id, set] of Object.entries(sets.current))
            if (set) set.visible = arena.pair === id;
        drums.current.forEach((each, i) => {
            if (!each) return;
            const loud = arena.stopped[1 - i] && !arena.stopped[i] ? 2 : 1;
            const beat =
                arena.stopped[i] || street.calm
                    ? 0
                    : Math.max(0, Math.sin(time * 9 + i)) * 0.1 * loud;
            each.scale.set(1 + beat, 1 - beat, 1 + beat);
        });
        ropes.current.forEach((each, i) => {
            if (each)
                each.rotation.x = street.calm
                    ? 0
                    : Math.sin(time * 1.6 + i) * 0.04;
        });
        shields.current.forEach((each, i) => {
            if (!each) return;
            if (arena.held[i]) {
                // Over your ears, one on top of the other
                each.position.set(
                    you.x,
                    you.y + you.air + 1.35 + i * 0.16,
                    you.z,
                );
                each.rotation.set(-Math.PI / 2, 0, 0);
            } else {
                each.position.set(SHIELDS[i].x, TOP_Y + 0.72, SHIELDS[i].z);
                each.rotation.set(-0.15, 0, 0);
            }
        });
    });
    const { toon } = street.materials;
    return (
        <>
            <group
                ref={(group) => {
                    sets.current.drums = group;
                }}
            >
                {DRUMS.map(({ x, z }, i) => (
                    <group
                        key={x}
                        ref={(group) => {
                            drums.current[i] = group;
                        }}
                        position={[x, TOP_Y, z]}
                    >
                        <mesh geometry={drum} material={toon} />
                    </group>
                ))}
            </group>
            <group
                ref={(group) => {
                    sets.current.gap = group;
                }}
            >
                <mesh
                    geometry={gap}
                    material={toon}
                    position={[(GAP[0] + GAP[1]) / 2, TOP_Y, 0]}
                />
                {ROPES.map(({ x, z }, i) => (
                    <group
                        key={z}
                        ref={(group) => {
                            ropes.current[i] = group;
                        }}
                        position={[x, TOP_Y, z - 0.5]}
                    >
                        <mesh geometry={rope} material={toon} />
                    </group>
                ))}
            </group>
            <group
                ref={(group) => {
                    sets.current.shields = group;
                }}
            >
                {SHIELDS.map(({ x }, i) => (
                    <group
                        key={x}
                        ref={(group) => {
                            shields.current[i] = group;
                        }}
                    >
                        <mesh geometry={shield} material={toon} />
                    </group>
                ))}
            </group>
        </>
    );
}

/** The biggest horn: in his arms, over the edge, and into the water. */
function Horn({ street }: Props) {
    const all = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.add(new ConeGeometry(0.5, 0.9, 18, 1, true), GOLD, {
            pos: [0, 0, 0.75],
            rot: [-Math.PI / 2, 0, 0],
        });
        b.add(new TorusGeometry(0.5, 0.05, 6, 20), '#d99a1f', {
            pos: [0, 0, 1.2],
        });
        b.add(new SphereGeometry(0.46, 14, 6), '#8a5a2c', {
            pos: [0, 0, 1.15],
            scale: [1, 1, 0.08],
        });
        b.tube(
            [
                [0, 0, 0.5],
                [0.1, 0.1, 0],
                [-0.1, 0, -0.4],
                [0, -0.1, -0.8],
            ],
            0.09,
            GOLD,
        );
    });
    useFrame(() => {
        if (!all.current) return;
        const { run } = street;
        const { stage } = run.game;
        const { noise, sunk } = run;
        const { position, rotation } = all.current;
        all.current.visible =
            (stage === 'chase' && !run.card) ||
            (stage === 'quiet' && sunk >= 0 && sunk < 1.15) ||
            stage === 'end';
        if (stage === 'end') {
            // Out of the water again, and there is something in it.
            position.set(noise.x + 0.7, 0.55, noise.z + 0.5);
            rotation.set(0, 1, 0);
            return;
        }
        if (stage === 'quiet') {
            const k = Math.min(1, sunk / 1.05);
            position.set(
                noise.x + (SPLASH.x - noise.x) * k,
                1.2 + Math.sin(k * Math.PI) * 1.9 - k * 2.4,
                noise.z + (SPLASH.z - noise.z) * k,
            );
            rotation.set(k * 6, 0.8, 0);
            return;
        }
        position.set(
            noise.x + Math.sin(noise.face) * 0.35,
            noise.y + 0.95,
            noise.z + Math.cos(noise.face) * 0.35,
        );
        rotation.set(-0.3, noise.face + 0.5, 0);
    });
    return (
        <group ref={all}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}
function Splash({ street }: Props) {
    return (
        <Waves
            street={street}
            color="#ffffff"
            size={2.6}
            at={() => (street.run.splash ? { ...SPLASH, y: -0.9 } : undefined)}
        />
    );
}
/** Coins that are bottle tops, and a step that breaks. */
function Way({ street }: Props) {
    const coins = useRef<(Group | null)[]>([]);
    const step = useRef<Group>(null);
    const coin = useMade(street, (b) => {
        b.cyl(0.2, 0.2, 0.05, GOLD, 0, 0, 0, { sides: 16 });
        b.cyl(0.13, 0.13, 0.06, '#ffe27a', 0, 0, 0, { sides: 16 });
    });
    const board = useMade(street, (b) => {
        b.box(0.5, 0.1, 1.1, '#8a5a3c', 0, 0, -0.6, { rot: [0.35, 0, 0.2] });
        b.box(0.5, 0.1, 1.1, '#a8705f', 0, 0, 0.6, { rot: [-0.35, 0, -0.1] });
    });
    useFrame(({ clock }) => {
        const { chase, game } = street.run;
        coins.current.forEach((each, i) => {
            if (!each) return;
            each.visible = game.stage === 'chase' && !chase.picked.has(i);
            each.rotation.y = street.calm ? 0 : clock.elapsedTime * 2 + i;
        });
        if (step.current) step.current.visible = chase.broken;
    });
    const { toon, bright } = street.materials;
    return (
        <>
            {COINS.map(({ x, z }, i) => (
                <group
                    key={x}
                    ref={(group) => {
                        coins.current[i] = group;
                    }}
                    position={[x, 2 * UP + 0.32, z]}
                >
                    <mesh
                        geometry={coin}
                        material={bright}
                        rotation-x={Math.PI / 2}
                    />
                </group>
            ))}
            <group
                ref={step}
                position={[BROKEN, 3 * UP + 1.9, 0]}
                visible={false}
            >
                <mesh geometry={board} material={toon} />
            </group>
        </>
    );
}
/** It begins to rain over the boat. */
function Rain({ street }: Props) {
    const all = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 260; i++)
            b.box(
                0.02,
                0.5,
                0.02,
                '#cfd8ff',
                ((i * 7.31) % 16) - 6,
                (i * 3.77) % 9,
                ((i * 5.13) % 15) - 9,
            );
    });
    useFrame(({ clock }) => {
        if (!all.current) return;
        all.current.visible = street.run.ship;
        const k = street.calm ? 0 : (clock.elapsedTime * 9) % 9;
        all.current.children.forEach((half, i) => {
            half.position.y = i * 9 - k;
        });
    });
    return (
        <group ref={all} position={[SHIP.x, 0, SHIP.z]} visible={false}>
            {[0, 1].map((i) => (
                <group key={i}>
                    <mesh
                        geometry={shape}
                        material={street.materials.bright}
                        layers={1}
                    />
                </group>
            ))}
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const { desk } = run;
    const stage = () => run.game.stage;
    const near = () =>
        stage() !== 'words' &&
        stage() !== 'pairs' &&
        stage() !== 'done' &&
        !run.ship;
    const calls = (who: 'hanh' | 'kien' | 'bao') => (): Gesture | undefined =>
        stage() === 'chase'
            ? 'cheers'
            : desk.talking && street.speaks(who)
              ? 'waves'
              : undefined;
    return (
        <>
            <Orchestra
                street={street}
                at={MACHINE}
                beat={() => (run.onTop ? (run.arena.beat.rolls ? 1 : 0.25) : 0)}
                big={() => run.onTop}
            />
            <Rugs street={street} />
            <Pots street={street} />
            <Pairs street={street} />
            <Horn street={street} />
            <Splash street={street} />
            <Way street={street} />
            <Rain street={street} />
            <SheepAt street={street} at={() => run.companion} />
            <Islander
                street={street}
                who="noise"
                size={run.onTop ? 1.05 : 0.9}
                at={() =>
                    stage() === 'done' || run.ship ? undefined : run.noise
                }
                mood={() => desk.mood('noise') ?? 'happy'}
                gesture={() =>
                    run.onTop
                        ? 'drums'
                        : stage() === 'chase'
                          ? 'holds'
                          : undefined
                }
            />
            {(['hanh', 'kien', 'bao'] as const).map((who) => (
                <Islander
                    key={who}
                    street={street}
                    who={who}
                    at={() =>
                        near() && (stage() === 'chase' || run.sunk > 3)
                            ? run.friends[who]
                            : undefined
                    }
                    mood={() =>
                        desk.mood(who) ??
                        (who === 'kien'
                            ? 'happy'
                            : who === 'hanh'
                              ? 'proud'
                              : 'happy')
                    }
                    gesture={calls(who)}
                />
            ))}
            <Islander
                street={street}
                who="yen"
                at={() =>
                    near() && stage() !== 'chase' && run.sunk > 3
                        ? run.friends.yen
                        : undefined
                }
                mood={() => desk.mood('yen') ?? 'calm'}
            />
        </>
    );
}

/** The hill in the wind: who calls, who runs, the gates with their papers, and the board. */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import type { Group, InstancedMesh } from 'three';
import { Object3D } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { away } from '../../../../street/logic/spot';
import { glide } from '../../kit/stage';
import { Thing } from '../../place/bits';
import { BOARD, GATE, H, passed, TOWER } from '../../place/hill';
import {
    buildBulb,
    buildHeap,
    buildLeaf,
    buildPage,
    buildSheet,
    buildTent,
} from '../../place/models';
import { FriendFigure } from '../../place/people';
import { Scribble } from '../../place/scribble';
import { CORNERED, HEAPS, SCRAPS, TENTS } from '../data/map';
import { gates, ORDER } from '../data/talk';
import type { HillRun } from '../engine/run';

type Props = { street: StreetState<HillRun> };

const WHO = ['khang', 'thu', 'ngan'] as const;
function Callers({ street }: Props) {
    const { run } = street;
    return WHO.map((who, i) => (
        <FriendFigure
            key={who}
            street={street}
            who={who}
            at={() => run.callers[i]}
            act={() =>
                run.game.stage === 'chase' &&
                run.game.fork === i &&
                away(run.callers[i], run.walk.you) < 12
                    ? 'wave'
                    : 'stand'
            }
            mood={() => (run.game.fork > i ? 'happy' : 'worried')}
        />
    ));
}

function Monster({ street }: Props) {
    const { run } = street;
    return (
        <Scribble
            street={street}
            at={() => {
                if (run.does === 'gone') return;
                const { it, end, endTime } = run;
                const grow = end === 2 ? glide(endTime, 0.4, 4.4) : 0;
                return {
                    x: it.x,
                    y: it.y + it.air,
                    ground: it.y > 3 ? H : it.y,
                    z: it.z,
                    face: it.face,
                    size: 1.05 + grow * 2.6,
                };
            }}
            act={() =>
                run.does === 'runs'
                    ? 'walk'
                    : run.end === 2
                      ? 'throw'
                      : run.does === 'corner'
                        ? 'stand'
                        : 'hug'
            }
            mood={() =>
                run.end === 1
                    ? 'sad'
                    : run.does === 'corner' && !run.end
                      ? 'sad'
                      : 'smirk'
            }
        />
    );
}

const LEAVES = 90;
/** Paper in the wind: a cloud where it disappears, and a storm in the end. */
function Storm({ street }: Props) {
    const { run } = street;
    const mesh = useRef<InstancedMesh>(null);
    const [sheet] = useState(buildSheet);
    const dummy = useMemo(() => new Object3D(), []);
    useFrame(({ clock }) => {
        const own = mesh.current;
        if (!own) return;
        const { puff, end, endTime } = run;
        const on = !!puff || end === 2 || run.game.stage === 'done';
        own.visible = on;
        if (!on) return;
        const time = clock.elapsedTime;
        for (let i = 0; i < LEAVES; i++) {
            const a = i * 2.4 + time * (puff ? 5 : 2.6);
            if (puff) {
                const k = puff.time / 1.6;
                const r = 0.3 + k * 1.8 * (0.4 + (i % 7) / 10);
                dummy.position.set(
                    puff.at.x + Math.sin(a) * r,
                    run.it.y + 0.2 + (i % 11) * 0.16 * (1 + k),
                    puff.at.z + Math.cos(a) * r,
                );
                dummy.scale.setScalar(Math.max(0, 1 - k) * 1.1);
            } else {
                const high = ((i * 0.37 + time * 0.3) % 1) * 11;
                const r = 1.6 + high * 0.22 + (i % 5) * 0.4;
                const k = Math.min(1, endTime / 1.6);
                dummy.position.set(
                    CORNERED.x + Math.sin(a) * r * k,
                    H + high * k,
                    CORNERED.z + Math.cos(a) * r * k,
                );
                dummy.scale.setScalar(k * 1.3);
            }
            dummy.rotation.set(a, i, time * 2 + i);
            dummy.updateMatrix();
            own.setMatrixAt(i, dummy.matrix);
        }
        own.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh
            ref={mesh}
            args={[sheet, street.materials.bright, LEAVES]}
            frustumCulled={false}
            visible={false}
        />
    );
}

function Ways({ street }: Props) {
    const { run } = street;
    const { cloth, bright } = street.materials;
    const [parts] = useState(() => ({
        heaps: HEAPS.map(([, , z0, z1]) => buildHeap(z1 - z0)),
        tents: TENTS.map(([x0, x1, z0, z1]) =>
            buildTent(Math.min(x1 - x0, 2.2), z1 - z0),
        ),
        across: buildTent(1.4, 8),
        sheet: buildSheet(),
    }));
    return (
        <>
            {HEAPS.map(([x0, x1, z0, z1], i) => {
                // The one on the ramp lies across it, and half way up.
                const turned = x1 - x0 > 1;
                return (
                    <Thing
                        key={`${x0} ${z0}`}
                        of={turned ? parts.heaps[0] : parts.heaps[i]}
                        material={cloth}
                        at={() => ({
                            x: (x0 + x1) / 2,
                            y: turned ? 0.66 : i ? H : 0,
                            z: (z0 + z1) / 2,
                            turn: turned ? Math.PI / 2 : 0,
                        })}
                    />
                );
            })}
            {TENTS.map(([x0, x1, z0, z1], i) => {
                const turned = x1 - x0 > 3;
                return (
                    <Thing
                        key={`${x0} ${z0}`}
                        of={turned ? parts.across : parts.tents[i]}
                        material={cloth}
                        at={(time) => ({
                            x: (x0 + x1) / 2,
                            y:
                                (i ? H : 0) +
                                (street.calm
                                    ? 0
                                    : Math.sin(time * 3 + i) * 0.04),
                            z: (z0 + z1) / 2,
                            turn: turned ? Math.PI / 2 : 0,
                        })}
                    />
                );
            })}
            {SCRAPS.map(({ x, z, leg }, i) => (
                <Thing
                    key={`${x} ${z}`}
                    of={parts.sheet}
                    material={bright}
                    at={() =>
                        // Only where it has been
                        (run.game.fork > leg ||
                            (run.game.fork === leg &&
                                run.does !== 'waits')) && {
                            x,
                            y: (leg ? H : 0) + 0.03,
                            z,
                            turn: i * 1.7,
                        }
                    }
                />
            ))}
        </>
    );
}

function Gates({ street }: Props) {
    const { run } = street;
    const { cloth } = street.materials;
    const [leaf] = useState(() => buildLeaf(GATE.half, 2.1));
    const [page] = useState(() => buildPage());
    const swing = useRef<number[]>([1, 1, 1]);
    useFrame((_, dt) => {
        for (const i of [0, 1, 2]) {
            const to = run.shut && run.game.gate <= i ? 0 : 1;
            swing.current[i] += (to - swing.current[i]) * Math.min(1, dt * 7);
        }
    });
    return (
        <>
            {GATE.z.map((z, i) =>
                [-1, 1].map((side) => (
                    <Thing
                        key={`${z} ${side}`}
                        of={leaf}
                        material={cloth}
                        at={() => {
                            if (passed(i, run.walk.you)) return;
                            const shakes =
                                run.game.gate === i && run.shaken < 0.7
                                    ? Math.sin(run.shaken * 55) * 0.07
                                    : 0;
                            const open = swing.current[i] * 1.5 + shakes;
                            return {
                                x: GATE.x + side * GATE.half,
                                y: H,
                                z,
                                turn: side < 0 ? open : Math.PI - open,
                            };
                        }}
                    />
                )),
            )}
            {[0, 1, 2].map((i) => (
                <Thing
                    key={i}
                    of={page}
                    material={cloth}
                    at={(time) => {
                        if (!run.asks || run.game.tried.includes(i)) return;
                        if (run.held === i) {
                            const { x, y, z, air } = run.walk.you;
                            return { x, y: y + air + 1.75, z, size: 0.8 };
                        }
                        const at = run.sheetAt(i);
                        return {
                            ...at,
                            turn: Math.sin(time * 1.3 + i) * 0.35,
                            tilt: -0.25 + Math.sin(time * 2 + i) * 0.1,
                        };
                    }}
                />
            ))}
            {/* The answers stay on the gates, beside the way. */}
            {gates.map((_, i) => (
                <Thing
                    key={i}
                    of={page}
                    material={cloth}
                    at={() =>
                        run.game.gate > i &&
                        !passed(i, run.walk.you) && {
                            x: GATE.x + GATE.half + 1.1,
                            y: H + 0.85,
                            z: GATE.z[i] + 0.16,
                            size: 0.9,
                        }
                    }
                />
            ))}
        </>
    );
}

function Board({ street }: Props) {
    const { run } = street;
    const [page] = useState(() => buildPage());
    const [lamp] = useState(() => buildBulb('#ff6a5a'));
    const red = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (red.current)
            red.current.visible = Math.sin(clock.elapsedTime * 3) > -0.2;
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            {ORDER.map((_, i) => (
                <Thing
                    key={i}
                    of={page}
                    material={cloth}
                    at={() =>
                        run.game.parts.length > i && {
                            x: BOARD.x - 1.28 + i * 0.64,
                            y: H + 1.55,
                            z: BOARD.z + 0.09,
                            size: 0.78,
                        }
                    }
                />
            ))}
            {/* The others lie in the grass. */}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <Thing
                    key={i}
                    of={page}
                    material={cloth}
                    at={() =>
                        run.game.stage === 'news' &&
                        i >= run.game.parts.length && {
                            x: BOARD.x - 1.9 + i * 0.72,
                            y: H + 0.05,
                            z: BOARD.z + 1 + (i % 3) * 0.55,
                            tilt: -Math.PI / 2,
                            roll: i * 0.8,
                            size: 0.7,
                        }
                    }
                />
            ))}
            <group ref={red}>
                <Thing
                    of={lamp}
                    material={bright}
                    at={() => ({
                        x: TOWER.x,
                        y: H + 12.3,
                        z: TOWER.z,
                        size: 2.2,
                    })}
                />
            </group>
        </>
    );
}

export function Scene({ street }: Props) {
    return (
        <>
            <Callers street={street} />
            <Monster street={street} />
            <Storm street={street} />
            <Ways street={street} />
            <Gates street={street} />
            <Board street={street} />
        </>
    );
}

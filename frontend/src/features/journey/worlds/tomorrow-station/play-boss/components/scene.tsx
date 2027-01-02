/** The roof in the storm: the mast, sheets and slabs, paper planes, Scribble, and the calm after it. */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import {
    MeshBasicMaterial,
    Object3D,
    type InstancedMesh,
    type Mesh,
} from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { glide } from '../../kit/stage';
import { Hands, Thing } from '../../place/bits';
import { buildPage, buildPlane, buildSheet } from '../../place/models';
import { FriendFigure } from '../../place/people';
import { Scribble } from '../../place/scribble';
import {
    buildAnswer,
    buildBroken,
    buildCone,
    buildFace,
    buildMast,
    buildPiece,
    buildRing,
    buildRoof,
    buildShield,
    buildSlab,
    buildStreak,
    buildStrip,
    CLOCK,
    RINGS,
    SLOT,
} from '../../place/tower';
import { PIECE_AT, SHEET, SHEETS, SLAB } from '../data/map';
import { facts, slots } from '../data/talk';
import { SPEED, WARNING } from '../engine/planes';
import { END, type TowerRun } from '../engine/run';

type Props = { street: StreetState<TowerRun> };
const QUIET = ['drill', 'lost'];

function Tower({ street }: Props) {
    const { run } = street;
    const { cloth, bright } = street.materials;
    const [parts] = useState(() => ({
        roof: buildRoof(),
        broken: buildBroken(),
        mast: buildMast(),
        on: buildRing(true),
        off: buildRing(false),
        face: buildFace(),
        strip: buildStrip(),
        lit: buildStrip('#ffe9a0'),
        piece: buildPiece(),
    }));
    const minutes = () => {
        const { round, turn, end } = run.game;
        if (round === 5) return end >= END.clock ? 21 * 60 : 20 * 60 + 58;
        return 20 * 60 + 30 + (round - 1) * 7 + turn;
    };
    return (
        <>
            <Thing
                of={parts.roof}
                material={cloth}
                at={() => run.game.round !== 2 && { x: 0, z: 0 }}
            />
            <Thing
                of={parts.broken}
                material={cloth}
                at={() => run.game.round === 2 && { x: 0, z: 0 }}
            />
            <Thing
                of={parts.mast}
                material={cloth}
                at={() => ({ x: 0, z: 0 })}
            />
            {RINGS.map((y, i) =>
                [true, false].map((on) => (
                    <Thing
                        key={`${y} ${on}`}
                        of={on ? parts.on : parts.off}
                        material={on ? bright : cloth}
                        at={(time) =>
                            run.rings > i === on && {
                                x: 0,
                                y,
                                z: 0,
                                turn: street.calm
                                    ? 0
                                    : time * (i % 2 ? 0.2 : -0.2),
                                size: 1.15 - i * 0.14,
                            }
                        }
                    />
                )),
            )}
            {/* After nine strokes its face springs open. */}
            <Thing
                of={parts.face}
                material={cloth}
                at={() => {
                    const open =
                        run.game.round === 5 && run.game.end > END.clock;
                    const k = open
                        ? run.game.end === END.piece
                            ? glide(run.endTime, 0, 0.4)
                            : 1
                        : 0;
                    return {
                        x: -CLOCK.r * k,
                        y: CLOCK.y,
                        z: CLOCK.z + CLOCK.r * k,
                        turn: -k * 1.5,
                    };
                }}
            />
            <Hidden
                when={() => run.game.round === 5 && run.game.end > END.clock}
            >
                <Hands
                    street={street}
                    at={[0, CLOCK.y, CLOCK.z + 0.1]}
                    r={CLOCK.r}
                    minutes={minutes}
                />
            </Hidden>
            <Thing
                of={parts.piece}
                material={cloth}
                at={(time) =>
                    run.game.round === 5 &&
                    run.game.end === END.piece && {
                        x: PIECE_AT.x,
                        y:
                            0.25 +
                            (1 - glide(run.endTime, 0.1, 0.8)) * 3.2 +
                            Math.sin(time * 3) * 0.05,
                        z: PIECE_AT.z,
                        turn: time,
                        tilt: 0.5,
                        size: 1.3,
                    }
                }
            />
            {slots.map(({ name }, i) =>
                [true, false].map((lit) => (
                    <Thing
                        key={`${name.en} ${lit}`}
                        of={lit ? parts.lit : parts.strip}
                        material={lit ? bright : cloth}
                        at={() => {
                            const { round, turn } = run.game;
                            if (round < 4 || (round === 4 && turn <= i)) return;
                            if ((run.reading === i || round === 4) !== lit)
                                return;
                            return {
                                x: 0,
                                y: SLOT.y - i * SLOT.step,
                                z: SLOT.z,
                            };
                        }}
                    />
                )),
            )}
        </>
    );
}
function Hidden({
    when,
    children,
}: {
    when: () => boolean;
    children: React.ReactNode;
}) {
    const box = useRef<Object3D>(null);
    useFrame(() => {
        if (box.current) box.current.visible = !when();
    });
    return <object3D ref={box}>{children}</object3D>;
}

function Floor({ street }: Props) {
    const { run } = street;
    const { cloth } = street.materials;
    const [parts] = useState(() => ({
        sheets: ['#fffaf0', '#f3ecff'].map((color) =>
            buildAnswer(SHEET.w, SHEET.d, color),
        ),
        slab: buildSlab(SLAB.w, SLAB.d),
        mine: buildSlab(SLAB.w, SLAB.d, '#ffe2a6'),
        page: buildPage(),
    }));
    return (
        <>
            {SHEETS.map(({ x, z }, i) => (
                <Thing
                    key={x}
                    of={parts.sheets[i]}
                    material={cloth}
                    at={(time) => {
                        const { asks, game, phase, phaseTime } = run;
                        if (!asks || game.tried.includes(i)) return;
                        const k =
                            phase === 'ask'
                                ? glide(phaseTime, i * 0.25, 1.1)
                                : 1;
                        return {
                            x,
                            z,
                            y: 0.03 + (1 - k) * 9,
                            tilt: (1 - k) * Math.sin(time * 5) * 0.4,
                            roll: (1 - k) * 0.6 * (i ? 1 : -1),
                        };
                    }}
                />
            ))}
            <Thing
                of={parts.mine}
                material={cloth}
                at={() => run.game.round === 2 && { ...run.slab, y: 0 }}
            />
            {[0, 1, 2].map((i) => (
                <Thing
                    key={i}
                    of={parts.slab}
                    material={cloth}
                    at={(time) => {
                        const slab = run.options()[i];
                        if (!slab?.there) return;
                        const k =
                            run.phase === 'play'
                                ? glide(run.phaseTime, 0, 0.5)
                                : 1;
                        return {
                            ...slab.at,
                            y:
                                (run.game.tried.length ? 0 : (k - 1) * 4) +
                                Math.sin(time * 1.7 + i) * 0.03,
                        };
                    }}
                />
            ))}
            {[0, 1, 2, 3].map((i) => (
                <Thing
                    key={i}
                    of={parts.slab}
                    material={cloth}
                    at={() => {
                        const gone = run.folded[i];
                        if (!gone || run.game.round !== 2) return;
                        const k = gone.time / 1.4;
                        return {
                            ...gone.at,
                            y: -k * k * 9,
                            roll: k * 2.2,
                            tilt: k,
                            size: Math.max(0.05, 1 - k * 0.7),
                        };
                    }}
                />
            ))}
            {facts.map(({ en }, i) => (
                <Thing
                    key={en}
                    of={parts.page}
                    material={cloth}
                    at={(time) => {
                        const { got, gone } = run.game;
                        if (!run.catching || got.includes(i)) return;
                        const at = run.paperAt(i);
                        if (gone.includes(i)) {
                            // Off it goes, when it has bitten.
                            const k = run.hurt;
                            if (k > 1.2 || gone.at(-1) !== i) return;
                            return { ...at, y: at.y + k * 9, turn: k * 9 };
                        }
                        return {
                            ...at,
                            turn: Math.sin(time * 1.4 + i) * 0.4,
                            tilt: -0.3,
                            size: 1.15,
                        };
                    }}
                />
            ))}
        </>
    );
}

/** Stripes that warn, and what flies along them. */
function Planes({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => ({
        plane: buildPlane(),
        streak: buildStreak(),
    }));
    const [glow] = useState(() => {
        const made = new MeshBasicMaterial({
            color: '#ffcf5a',
            transparent: true,
            opacity: 0.6,
            depthWrite: false,
        });
        street.onDispose(() => made.dispose());
        return made;
    });
    const stripes = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const light = street.calm
            ? 0.6
            : 0.5 + Math.sin(clock.elapsedTime * 14) * 0.2;
        stripes.current.forEach((mesh, i) => {
            const plane = run.planes.list[i];
            if (!mesh) return;
            mesh.visible = !!plane;
            if (!plane) return;
            (mesh.material as MeshBasicMaterial).opacity = light;
            const { from, dir, long, time } = plane;
            // It grows towards you, and then the plane eats it up.
            const head = Math.min(1, time / 0.45) * long;
            const tail = Math.max(0, (time - WARNING) * SPEED);
            mesh.position.set(
                from.x + dir.x * tail,
                0.07,
                from.z + dir.z * tail,
            );
            mesh.rotation.y = Math.atan2(dir.x, dir.z);
            mesh.scale.set(1.1, 1, Math.max(0.01, head - tail));
        });
    });
    return [0, 1].map((i) => (
        <group key={i}>
            <mesh
                ref={(mesh) => {
                    stripes.current[i] = mesh;
                }}
                geometry={parts.streak}
                material={glow}
                layers={1}
                visible={false}
            />
            <Thing
                of={parts.plane}
                material={street.materials.cloth}
                at={() => {
                    const plane = run.planes.list[i];
                    if (!plane) return;
                    const { from, dir, time } = plane;
                    const on = Math.max(0, time - WARNING) * SPEED;
                    return {
                        x: from.x + dir.x * on,
                        y: 0.5 + Math.max(0, WARNING - time) * 1.1,
                        z: from.z + dir.z * on,
                        turn: Math.atan2(dir.x, dir.z),
                        size: 1.1,
                    };
                }}
            />
        </group>
    ));
}

function Bodies({ street }: Props) {
    const { run } = street;
    const { cloth } = street.materials;
    const [parts] = useState(() => ({
        shield: buildShield(),
        cone: buildCone(),
    }));
    return (
        <>
            <Scribble
                street={street}
                at={() => {
                    const { round, end } = run.game;
                    const { it } = run;
                    const small =
                        round === 5 && end >= END.peace
                            ? end === END.peace
                                ? glide(run.endTime, 0, 1.4)
                                : 1
                            : 0;
                    const big = [2.9, 2.2, 2.9, 1.7, 1.7][round - 1];
                    return {
                        x: it.x,
                        z: it.z,
                        face: it.face,
                        y:
                            (round < 4 ? 0.9 : 0) +
                            (round < 4
                                ? Math.sin(run.walk.clock * 1.3) * 0.3
                                : 0),
                        size: big + (0.62 - big) * small,
                    };
                }}
                act={() => {
                    const { round, end } = run.game;
                    if (round === 5) return end >= END.peace ? 'stand' : 'hug';
                    if (round === 4) return run.duck ? 'stand' : 'hug';
                    return run.planes.list.length ? 'throw' : 'stand';
                }}
                mood={() => {
                    const { round, end } = run.game;
                    if (round < 4) return 'smirk';
                    if (round === 4) return run.duck ? 'smirk' : 'sad';
                    return end === END.read
                        ? 'sad'
                        : end === END.peace && run.endTime < 9
                          ? 'sad'
                          : 'happy';
                }}
            />
            <FriendFigure
                street={street}
                who="ngan"
                at={() => (run.game.round >= 4 ? run.ngan : undefined)}
                act={() => (run.reading >= 0 ? 'hold' : 'stand')}
                mood={() => (run.game.round === 5 ? 'happy' : 'calm')}
            />
            {/* Pieces of cardboard go round you, as many as you have. */}
            {[0, 1, 2].map((i) => (
                <Thing
                    key={i}
                    of={parts.shield}
                    material={cloth}
                    at={(time) => {
                        const { you } = run.walk;
                        const { shields, round } = run.game;
                        if (round > 3 || QUIET.includes(run.phase)) return;
                        if (i >= shields) {
                            // The one you have just lost flies off.
                            if (i !== shields || run.hurt > 0.9) return;
                            return {
                                x: you.x + run.hurt * 4,
                                y: you.y + 0.6 + run.hurt * 3,
                                z: you.z + run.hurt,
                                turn: run.hurt * 12,
                                tilt: run.hurt * 9,
                            };
                        }
                        const a =
                            (street.calm ? 0 : time * 1.6) +
                            (i * Math.PI * 2) / 3;
                        return {
                            x: you.x + Math.sin(a) * 0.62,
                            y: you.y + you.air + 0.55,
                            z: you.z + Math.cos(a) * 0.62,
                            turn: a,
                        };
                    }}
                />
            ))}
            <Thing
                of={parts.cone}
                material={cloth}
                at={() => {
                    if (!QUIET.includes(run.phase)) return;
                    const { x, y, z } = run.walk.you;
                    const k =
                        run.phase === 'lost' ? glide(run.phaseTime, 0, 0.9) : 1;
                    return {
                        x,
                        y: y + (1 - k) * 2.6,
                        z,
                        size: 0.85,
                        turn: (1 - k) * 9,
                        roll: Math.sin(run.walk.clock * 5) * 0.05,
                    };
                }}
            />
        </>
    );
}

const LEAVES = 220;
/** Paper that flies around the tower, and falls like snow when the news is read. */
function Storm({ street }: Props) {
    const { run } = street;
    const mesh = useRef<InstancedMesh>(null);
    const [sheet] = useState(buildSheet);
    const dummy = useMemo(() => new Object3D(), []);
    /** 1 in the storm, 0 when all is quiet. */
    const wild = useRef(1);
    const turn = useRef(0);
    useFrame(({ clock }, dt) => {
        const own = mesh.current;
        if (!own) return;
        const { round } = run.game;
        const to = round < 4 ? 1 : round === 4 ? 0.55 : 0;
        wild.current += (to - wild.current) * Math.min(1, dt * 0.9);
        const k = wild.current;
        turn.current += dt * (street.calm ? 0.1 : 0.15 + k * 0.75);
        const time = street.calm ? 0 : clock.elapsedTime;
        for (let i = 0; i < LEAVES; i++) {
            const a = i * 2.4 + turn.current * (1 + (i % 5) * 0.1);
            // Never where you have to read: outside, and quiet around the mast.
            const r = 15.5 + (i % 11) * 1.3 - (1 - k) * (i % 11) * 2;
            const drop = (i * 0.61 + time * (0.02 + (1 - k) * 0.05)) % 1;
            dummy.position.set(
                Math.sin(a) * r,
                10 -
                    drop * 13 +
                    Math.sin(a * 3) * k -
                    // Nothing flies between you and the picture.
                    Math.max(0, Math.cos(a) * r - 5) * 1.3,
                Math.cos(a) * r,
            );
            dummy.rotation.set(a * 2, i, time * (0.6 + k) + i);
            dummy.scale.setScalar(1.5);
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
        />
    );
}

export function Scene({ street }: Props) {
    return (
        <>
            <Tower street={street} />
            <Floor street={street} />
            <Planes street={street} />
            <Bodies street={street} />
            <Storm street={street} />
        </>
    );
}

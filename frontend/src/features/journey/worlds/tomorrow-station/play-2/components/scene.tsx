/** The dark station: six lamps, a shadow with a hungry look, six lines on the wall. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    BufferAttribute,
    BufferGeometry,
    CircleGeometry,
    DoubleSide,
    MeshBasicMaterial,
    type Mesh,
} from 'three';
import { C } from '@/features/town/kit/draw';
import { INK, make } from '../../../../street/engine/models';
import type { StreetState } from '../../../../street/engine/state';
import { sight } from '../../kit/paths';
import { Thing } from '../../place/bits';
import {
    buildBulb,
    buildNote,
    buildPlane,
    buildRadio,
    buildStand,
} from '../../place/models';
import { FriendFigure } from '../../place/people';
import { Scribble } from '../../place/scribble';
import { SCREENS } from '../../place/station';
import { lampAt, wireAt } from '../data/map';
import { BULBS } from '../data/talk';
import type { StationRun } from '../engine/run';
import { Silly } from './silly';

type Props = { street: StreetState<StationRun> };

/** So many slices has what it sees. */
const SLICES = 44;
/** The floor it looks at: not behind shelves. Stay out of it. */
function Eyes({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => {
        const geometry = new BufferGeometry();
        geometry.setAttribute(
            'position',
            new BufferAttribute(new Float32Array((SLICES + 2) * 3), 3),
        );
        geometry.setIndex(
            Array.from({ length: SLICES }, (_, i) => [0, i + 1, i + 2]).flat(),
        );
        const material = new MeshBasicMaterial({
            color: '#ffdf6b',
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
        });
        street.onDispose(() => {
            geometry.dispose();
            material.dispose();
        });
        return { geometry, material };
    });
    const mesh = useRef<Mesh>(null);
    useFrame(() => {
        const own = mesh.current;
        if (!own) return;
        const { eyes, who, doing } = run.shadow;
        own.visible = !!eyes && run.game.stage === 'bulbs' && !run.fly;
        if (!eyes || !own.visible) return;
        const half = Math.acos(eyes.wide);
        const points = own.geometry.getAttribute('position');
        points.setXYZ(0, who.x, 0.03, who.z);
        for (let i = 0; i <= SLICES; i++) {
            const face = who.face - half + (i / SLICES) * half * 2;
            const far = sight(who, face, eyes.far, SCREENS);
            points.setXYZ(
                i + 1,
                who.x + Math.sin(face) * far,
                0.03,
                who.z + Math.cos(face) * far,
            );
        }
        points.needsUpdate = true;
        (own.material as MeshBasicMaterial).opacity =
            doing === 'look' ? 0.36 : 0.18;
    });
    return (
        <mesh
            ref={mesh}
            geometry={parts.geometry}
            material={parts.material}
            layers={1}
            frustumCulled={false}
            visible={false}
        />
    );
}

function Lamps({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => {
        const pool = new MeshBasicMaterial({
            color: '#ffd24d',
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
        });
        street.onDispose(() => pool.dispose());
        return {
            stand: buildStand(),
            bulb: buildBulb(),
            round: new CircleGeometry(1.5, 30).rotateX(-Math.PI / 2),
            pool,
        };
    });
    const pools = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        BULBS.forEach((id, i) => {
            const own = pools.current[i];
            if (own) own.visible = !run.game.taken.includes(id);
        });
    });
    const { cloth, bright } = street.materials;
    return BULBS.map((id, i) => {
        const spot = lampAt[id];
        return (
            <group key={id}>
                <mesh
                    ref={(mesh) => {
                        pools.current[i] = mesh;
                    }}
                    geometry={parts.round}
                    material={parts.pool}
                    position={[spot.x, 0.025, spot.z]}
                    layers={1}
                />
                <mesh
                    geometry={parts.stand}
                    material={cloth}
                    position={[spot.x, 0, spot.z]}
                />
                <Thing
                    of={parts.bulb}
                    material={bright}
                    at={(time) => {
                        if (run.game.taken.includes(id)) return;
                        const mine =
                            run.walk.near?.kind === 'bulb' &&
                            run.walk.near.id === id;
                        return {
                            ...spot,
                            y: 1.02 + (mine ? run.part * 0.12 : 0),
                            turn: mine ? run.part * 9 : 0,
                            size: street.calm
                                ? 1
                                : 1 + Math.sin(time * 3 + spot.x) * 0.04,
                        };
                    }}
                />
            </group>
        );
    });
}

/** Two halves of a story, and a gap between them. */
function Lines({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => {
        const sheet = (tone: string) =>
            make((b) => {
                b.box(0.92, 0.62, 0.03, tone, 0, 0, 0);
                for (let i = 0; i < 4; i++)
                    b.box(
                        0.7 - (i === 3 ? 0.3 : (i % 2) * 0.1),
                        0.035,
                        0.01,
                        '#8a769c',
                        -0.06,
                        0.46 - i * 0.12,
                        0.022,
                    );
            });
        const cable = (color: string) =>
            make((b) => {
                b.tube(
                    [
                        [-0.72, 0.62, 0],
                        [-0.3, 0.3, 0.05],
                        [0, 0.24, 0.07],
                        [0.3, 0.3, 0.05],
                        [0.72, 0.62, 0],
                    ],
                    0.035,
                    color,
                );
            });
        return {
            dark: sheet('#cfc2dc'),
            lit: sheet('#fffbe6'),
            off: cable(INK),
            on: cable('#ffd24d'),
            socket: make((b) => {
                b.cyl(0.12, 0.09, 0.14, C.steel, 0, 0.12, 0.08, { sides: 10 });
            }),
            bulb: buildBulb('#fff3a8'),
        };
    });
    const { cloth, bright } = street.materials;
    return BULBS.map((id) => {
        const { x, z } = wireAt(id);
        const lit = () => run.game.joined.includes(id);
        return (
            <group key={id}>
                {[-0.72, 0.72].map((dx) => (
                    <group key={dx}>
                        <Thing
                            of={parts.dark}
                            material={cloth}
                            at={() => !lit() && { x: x + dx, y: 1.55, z }}
                        />
                        <Thing
                            of={parts.lit}
                            material={bright}
                            at={() => lit() && { x: x + dx, y: 1.55, z }}
                        />
                    </group>
                ))}
                <Thing
                    of={parts.off}
                    material={cloth}
                    at={() => !lit() && { x, y: 1, z: z + 0.04 }}
                />
                <Thing
                    of={parts.on}
                    material={bright}
                    at={() => lit() && { x, y: 1, z: z + 0.04 }}
                />
                <mesh
                    geometry={parts.socket}
                    material={cloth}
                    position={[x, 0.95, z + 0.04]}
                />
                <Thing
                    of={parts.bulb}
                    material={bright}
                    at={() => {
                        if (lit())
                            return { x, y: 1.28, z: z + 0.12, size: 1.1 };
                        // The wrong one jumps out again.
                        const { silly } = run;
                        if (silly?.id !== id || silly.time > 1.1) return;
                        const t = silly.time;
                        return {
                            x: x + t * 0.5,
                            y: Math.max(0.1, 1.28 + t * 1.6 - t * t * 3.1),
                            z: z + 0.12 + t * 1.1,
                            roll: t * 7,
                        };
                    }}
                />
            </group>
        );
    });
}

function Radio({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => ({
        radio: buildRadio(),
        note: buildNote(),
    }));
    const { cloth, bright } = street.materials;
    return (
        <>
            <Thing
                of={parts.radio}
                material={cloth}
                at={(time) =>
                    run.shadow.radio && {
                        ...run.shadow.radio,
                        size: 1.3 + Math.sin(time * 16) * 0.05,
                    }
                }
            />
            {[0, 1, 2].map((i) => (
                <Thing
                    key={i}
                    of={parts.note}
                    material={bright}
                    at={(time) => {
                        const { radio } = run.shadow;
                        if (!radio) return;
                        const up = (time * 0.7 + i / 3) % 1;
                        return {
                            x: radio.x + Math.sin(time * 2 + i * 2) * 0.3,
                            y: 0.45 + up * 1.2,
                            z: radio.z,
                            size: 1 + up * 0.5,
                        };
                    }}
                />
            ))}
        </>
    );
}

function Plane({ street }: Props) {
    const { run } = street;
    const [plane] = useState(buildPlane);
    return (
        <Thing
            of={plane}
            material={street.materials.cloth}
            at={() => {
                if (!run.fly) return;
                const { x, z, air, face } = run.walk.you;
                return {
                    x,
                    y: air - 0.02,
                    z,
                    turn: face,
                    size: Math.min(1.25, 0.2 + run.fly.time * 1.9),
                };
            }}
        />
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <FriendFigure
                street={street}
                who="ngan"
                at={() => run.people.ngan}
                act={() => (run.end ? 'hold' : 'stand')}
                mood={() =>
                    run.game.stage === 'meet'
                        ? 'worried'
                        : run.end
                          ? 'happy'
                          : 'calm'
                }
            />
            <FriendFigure
                street={street}
                who="khang"
                at={() =>
                    run.end === 3 || run.done ? run.people.khang : undefined
                }
                mood={() => 'happy'}
            />
            <Scribble
                street={street}
                at={() => run.scribble}
                shade={() => !run.end}
                mood={() => 'sad'}
                act={() => {
                    if (run.end) return run.end === 1 ? 'hug' : 'walk';
                    if (run.game.stage !== 'bulbs') return 'stand';
                    const { doing } = run.shadow;
                    if (doing === 'eat') return 'munch';
                    return doing === 'go' || doing === 'run' ? 'walk' : 'stand';
                }}
            />
            <Eyes street={street} />
            <Lamps street={street} />
            <Lines street={street} />
            <Radio street={street} />
            <Plane street={street} />
            <Silly street={street} />
        </>
    );
}

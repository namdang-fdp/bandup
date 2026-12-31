import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    CircleGeometry,
    Color,
    DoubleSide,
    InstancedMesh,
    MathUtils,
    Object3D,
    PlaneGeometry,
    type Group,
    type Mesh,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { ease } from '@/features/town/engine/player';
import {
    BACK_DOOR,
    crates,
    gates,
    PLAZA_GATE,
    prints,
    sheets,
    SLIP,
} from '../data/map';
import { make } from '../engine/models';
import type { StreetState } from '../engine/state';
import { Neighbours } from './neighbours';
import { Toys } from './toys';
import { Weather } from './weather';

type Props = { street: StreetState };

const DRY = new Color('#bfb0c4');
const MUD = new Color('#5a3320');
/** Hard to see until the torch is on them. */
function Prints({ street }: Props) {
    const mesh = useRef<InstancedMesh>(null);
    const [sole] = useState(() =>
        new CircleGeometry(0.1, 14).scale(0.62, 1.35, 1).rotateX(-Math.PI / 2),
    );
    const placed = useRef(false);
    useFrame((_, dt) => {
        const all = mesh.current;
        if (!all) return;
        const color = new Color();
        prints.forEach((print, i) => {
            if (!placed.current) {
                const at = new Object3D();
                at.position.set(print.x, 0.112, print.z);
                at.rotation.y = print.face;
                at.updateMatrix();
                all.setMatrixAt(i, at.matrix);
                all.setColorAt(i, DRY);
            }
            all.getColorAt(i, color);
            all.setColorAt(
                i,
                color.lerp(street.run.lit(print) ? MUD : DRY, ease(10, dt)),
            );
        });
        if (!placed.current) all.instanceMatrix.needsUpdate = true;
        placed.current = true;
        all.instanceColor!.needsUpdate = true;
    });
    return (
        <instancedMesh
            ref={mesh}
            args={[sole, undefined, prints.length]}
            layers={1}
            frustumCulled={false}
        >
            <meshToonMaterial gradientMap={street.materials.ramp} />
        </instancedMesh>
    );
}

/** Swings open when `open` says so. `hinge` is the end it turns around. */
function Door({
    street,
    x,
    z,
    w,
    color,
    along,
    open,
    turn,
}: Props & {
    x: number;
    z: number;
    w: number;
    color: string;
    along: 'x' | 'z';
    open: () => boolean;
    turn: number;
}) {
    const leaf = useRef<Group>(null);
    const [geometry] = useState(() =>
        make((b) => {
            b.box(w, 1.85, 0.08, color, w / 2, 0.08, 0);
            for (let i = 1; i < 5; i++)
                b.box(0.05, 1.8, 0.04, '#351d2d', (w * i) / 5, 0.1, 0.05);
            b.cyl(0.05, 0.05, 0.08, '#fbd452', w * 0.85, 0.9, 0.08, {
                rot: [Math.PI / 2, 0, 0],
            });
        }),
    );
    useFrame((_, dt) => {
        if (!leaf.current) return;
        const base = along === 'x' ? 0 : -Math.PI / 2;
        leaf.current.rotation.y = MathUtils.lerp(
            leaf.current.rotation.y,
            base + (open() ? turn : 0),
            ease(9, dt),
        );
    });
    return (
        <group ref={leaf} position={[x, 0, z]}>
            <mesh geometry={geometry} material={street.materials.toon} />
        </group>
    );
}

const COLOURS = { blue: '#3f74d1', green: '#3f8f5c' };

function Gates({ street }: Props) {
    const { run } = street;
    return (
        <>
            {(['flowers', 'shop', 'green'] as const).map((id) => (
                <Door
                    key={id}
                    street={street}
                    x={gates[id].x - gates[id].w / 2}
                    z={gates[id].z - 0.05}
                    w={gates[id].w}
                    color={COLOURS[gates[id].colour]}
                    along="x"
                    turn={1.9}
                    open={() =>
                        id === 'shop' && run.mission.segment !== 'trail'
                    }
                />
            ))}
            <Door
                street={street}
                x={BACK_DOOR[0] + 0.1}
                z={BACK_DOOR[2]}
                w={BACK_DOOR[3] - BACK_DOOR[2]}
                color="#3f8f95"
                along="z"
                turn={2}
                open={() => run.fleeing && run.doorOpen}
            />
            <Door
                street={street}
                x={PLAZA_GATE[0] + 0.1}
                z={PLAZA_GATE[2]}
                w={PLAZA_GATE[3] - PLAZA_GATE[2]}
                color="#ba4374"
                along="z"
                turn={2}
                open={() => run.fleeing}
            />
        </>
    );
}

function Things({ street }: Props) {
    const first = useRef<Mesh>(null);
    const slip = useRef<Mesh>(null);
    const { run, materials } = street;
    const crate = ([x0, x1, z0, z1, h]: (typeof crates)[number], b: Batch) => {
        const n = Math.max(1, Math.round((z1 - z0) / 0.6));
        for (let i = 0; i < n; i++)
            b.box(
                x1 - x0,
                h,
                (z1 - z0) / n - 0.04,
                i % 2 ? '#d9a066' : '#c98d55',
                (x0 + x1) / 2,
                0,
                z0 + ((i + 0.5) * (z1 - z0)) / n,
            );
    };
    const [fallen] = useState(() => make((b) => crate(crates[0], b)));
    const [rest] = useState(() =>
        make((b) => crates.slice(1).forEach((c) => crate(c, b))),
    );
    const [wash] = useState(() =>
        make((b) => {
            for (const [x0, x1, z0, z1] of sheets) {
                const across = x1 - x0 > z1 - z0;
                b.box(
                    across ? x1 - x0 + 1 : 0.03,
                    0.03,
                    across ? 0.03 : z1 - z0 + 1.2,
                    '#351d2d',
                    (x0 + x1) / 2,
                    1.55,
                    (z0 + z1) / 2,
                );
                b.box(
                    Math.max(0.05, x1 - x0 - 0.35),
                    1.1,
                    Math.max(0.05, z1 - z0 - 0.35),
                    '#fff4e6',
                    (x0 + x1) / 2,
                    0.45,
                    (z0 + z1) / 2,
                );
            }
        }),
    );
    const [paper] = useState(() =>
        new PlaneGeometry(0.34, 0.46).rotateX(-Math.PI / 2),
    );
    useFrame(({ clock }) => {
        if (!first.current || !slip.current) return;
        first.current.visible = run.fleeing;
        slip.current.visible = !run.mission.slip;
        slip.current.rotation.y =
            0.4 + (street.calm ? 0 : Math.sin(clock.elapsedTime * 5) * 0.08);
    });
    return (
        <>
            <mesh ref={first} geometry={fallen} material={materials.toon} />
            <mesh geometry={rest} material={materials.toon} />
            <mesh geometry={wash} material={materials.toon} />
            <mesh
                ref={slip}
                geometry={paper}
                position={[SLIP.x, 0.045, SLIP.z]}
            >
                <meshBasicMaterial color="#fff4e6" side={DoubleSide} />
            </mesh>
        </>
    );
}

export function Props({ street }: Props) {
    return (
        <>
            <Weather street={street} />
            <Neighbours street={street} />
            <Toys street={street} />
            <Prints street={street} />
            <Gates street={street} />
            <Things street={street} />
        </>
    );
}

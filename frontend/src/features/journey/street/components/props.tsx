import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    Color,
    InstancedMesh,
    MathUtils,
    Object3D,
    Shape,
    ShapeGeometry,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { ease } from '@/features/town/engine/player';
import {
    BACK_DOOR,
    crates,
    gates,
    inShop,
    PLAZA_GATE,
    prints,
    sheets,
    SLIP,
} from '../play-2/data/map';
import { make } from '../engine/models';
import type { StreetState } from '../engine/state';
import { Picture, Steam, WallPictures } from '../play-2/components/details';
import { Neighbours } from '../play-2/components/neighbours';
import { Toys } from './toys';
import { Weather } from './weather';

type Props = { street: StreetState };

/** A shoe with a grooved sole, from above. Its toes point to +z, like everything that walks. */
function sole() {
    /** Half as wide as the shoe is there, for `v` from the heel (0) to the toes (1). */
    const half = (v: number) =>
        0.062 *
        (1 + 0.42 * Math.sin((v - 0.32) * 4.2)) *
        Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.04 + v * 0.93)))) *
        1.12;
    const bars = [
        [0.02, 0.11],
        [0.14, 0.21],
        [0.24, 0.31],
        [0.46, 0.55],
        [0.58, 0.66],
        [0.69, 0.77],
        [0.8, 0.98],
    ].map(([from, to]) => {
        const shape = new Shape();
        const steps = [0, 0.25, 0.5, 0.75, 1].map(
            (k) => from + (to - from) * k,
        );
        const spot = (v: number, side: number) =>
            [side * half(v), v * 0.36 - 0.18] as const;
        shape.moveTo(...spot(from, -1));
        for (const v of steps) shape.lineTo(...spot(v, -1));
        for (const v of steps.toReversed()) shape.lineTo(...spot(v, 1));
        return shape;
    });
    // Flat on the ground, and y becomes z.
    return new ShapeGeometry(bars).rotateX(-Math.PI / 2).rotateY(Math.PI);
}

const DRY = new Color('#bfb0c4');
const MUD = new Color('#5a3320');
/** Hard to see until the torch is on them. */
function Prints({ street }: Props) {
    const mesh = useRef<InstancedMesh>(null);
    const [shape] = useState(sole);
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
            args={[shape, undefined, prints.length]}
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
    sinks,
}: Props & {
    x: number;
    z: number;
    w: number;
    color: string;
    along: 'x' | 'z';
    open: () => boolean;
    turn: number;
    /** Out of the picture while you are in the shop. */
    sinks?: boolean;
}) {
    const leaf = useRef<Group>(null);
    const [geometry] = useState(() =>
        make((b) => {
            const dark = `#${new Color(color).multiplyScalar(0.62).getHexString()}`;
            // Planks of two shades in a frame, on iron straps
            const n = Math.round(w / 0.225);
            for (let i = 0; i < n; i++)
                b.box(
                    w / n - 0.012,
                    1.8,
                    0.06,
                    i % 2
                        ? color
                        : `#${new Color(color).multiplyScalar(0.84).getHexString()}`,
                    ((i + 0.5) * w) / n,
                    0.1,
                    0,
                );
            for (const y of [0.08, 1.83]) b.box(w, 0.1, 0.1, dark, w / 2, y, 0);
            for (const x of [0.05, w - 0.05])
                b.box(0.1, 1.85, 0.1, dark, x, 0.08, 0);
            for (const y of [0.42, 1.42]) {
                b.box(w * 0.62, 0.075, 0.03, '#4a3a55', w * 0.31, y, 0.055);
                for (const x of [0.14, 0.34, 0.54])
                    b.cyl(
                        0.018,
                        0.018,
                        0.02,
                        '#c9bdd6',
                        w * x,
                        y + 0.03,
                        0.075,
                        {
                            rot: [Math.PI / 2, 0, 0],
                            sides: 8,
                        },
                    );
            }
            // A ring to knock with, and a slot for letters
            b.cyl(0.06, 0.06, 0.03, '#d99a1f', w * 0.84, 0.92, 0.06, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.add(new TorusGeometry(0.075, 0.016, 6, 18), '#fbd452', {
                pos: [w * 0.84, 0.87, 0.095],
            });
            b.box(0.28, 0.08, 0.03, '#fbd452', w * 0.5, 1.12, 0.045);
            b.box(0.22, 0.025, 0.03, '#351d2d', w * 0.5, 1.145, 0.052);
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
        leaf.current.scale.y = MathUtils.lerp(
            leaf.current.scale.y,
            sinks && inShop(street.run.you) ? 0.12 : 1,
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
                    sinks={id === 'shop'}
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
    const slip = useRef<Group>(null);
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
            <group ref={slip} position={[SLIP.x, 0.045, SLIP.z]}>
                <group rotation-x={-Math.PI / 2}>
                    <Picture street={street} of="slip" />
                </group>
            </group>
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
            <WallPictures street={street} />
            <Steam street={street} />
        </>
    );
}

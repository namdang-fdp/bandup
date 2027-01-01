import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    Color,
    InstancedMesh,
    Object3D,
    Shape,
    ShapeGeometry,
    type Group,
    type Mesh,
} from 'three';
import { ease } from '@/features/town/engine/player';
import { Door } from '../../components/door';
import { drawCrates } from '../../components/obstacles';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import {
    BACK_DOOR,
    crates,
    gates,
    inShop,
    PLAZA_GATE,
    prints,
    SLIP,
} from '../data/map';
import type { NamRun } from '../engine/run';
import { Picture, Steam, WallPictures } from './details';
import { Items } from './items';
import { Nam } from './nam';
import { Neighbours } from './neighbours';

type Props = { street: StreetState<NamRun> };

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
                color.lerp(
                    street.run.walk.lit(print) ? MUD : DRY,
                    ease(10, dt),
                ),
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
                    sinks={id === 'shop' ? () => inShop(run.you) : undefined}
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
    const [fallen] = useState(() => make((b) => drawCrates(crates[0], b)));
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
            <group ref={slip} position={[SLIP.x, 0.045, SLIP.z]}>
                <group rotation-x={-Math.PI / 2}>
                    <Picture street={street} of="slip" />
                </group>
            </group>
        </>
    );
}

/** All that is only in this chapter. */
export function Scene({ street }: Props) {
    return (
        <>
            {/* Warm in the shop, and at the stall */}
            <pointLight
                position={[22.6, 2.7, -7.2]}
                color="#ffc27a"
                intensity={8.5}
                distance={7}
                decay={1.2}
            />
            <pointLight
                position={[28, 2, -1.4]}
                color="#ffae66"
                intensity={6}
                distance={6}
                decay={1.2}
            />
            <Nam street={street} />
            <Neighbours street={street} />
            <Items street={street} />
            <Prints street={street} />
            <Gates street={street} />
            <Things street={street} />
            <WallPictures street={street} />
            <Steam street={street} />
        </>
    );
}

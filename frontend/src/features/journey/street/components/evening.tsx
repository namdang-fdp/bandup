/** What is on the street tonight in every chapter: doors, people, prints, warm light and steam. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    Color,
    InstancedMesh,
    Object3D,
    Shape,
    ShapeGeometry,
    SphereGeometry,
    type BufferGeometry,
    type Group,
    type PointLight,
} from 'three';
import { movePoints, warp } from '@/features/town/engine/batch';
import { ease } from '@/features/town/engine/player';
import {
    BACK_DOOR,
    gates,
    inShop,
    people,
    PLAZA_GATE,
    prints,
    SHOP,
    WALL,
    type DoorId,
} from '../data/street';
import { wallPictures } from '../engine/pictures';
import type { StreetState } from '../engine/state';
import { Door } from './door';
import { Person, type Neighbour } from './neighbour';

type Props = { street: StreetState };
type EveningProps = Props & {
    /** Read in every frame. Everything is shut without it; `solids` of the walker must agree. */
    open?: (door: DoorId) => boolean;
    /** Somebody is somewhere else right now. */
    away?: (who: Neighbour) => boolean;
    /** The lamps of the shop and of the stall are off. */
    dark?: () => boolean;
};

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
/** Hard to see until the torch is on them, or from the start when they are `muddy`. */
export function Prints({ street, muddy }: Props & { muddy?: boolean }) {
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
                    muddy || street.run.walk.lit(print) ? MUD : DRY,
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
function Gates({ street, open = () => false }: EveningProps) {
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
                    sinks={
                        id === 'shop'
                            ? () => inShop(street.run.walk.you)
                            : undefined
                    }
                    turn={1.9}
                    open={() => id === 'shop' && open(id)}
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
                open={() => open('backDoor')}
            />
            <Door
                street={street}
                x={PLAZA_GATE[0] + 0.1}
                z={PLAZA_GATE[2]}
                w={PLAZA_GATE[3] - PLAZA_GATE[2]}
                color="#ba4374"
                along="z"
                turn={2}
                open={() => open('plaza')}
            />
        </>
    );
}

/** On the wall behind the counter. They follow the bend of the wall. */
function WallPictures({ street }: Props) {
    const { clock, map } = wallPictures(street);
    const [shapes] = useState(() => ({
        clock: movedTo(clock.shape, 2, WALL.clock, 1.825, 0.17),
        map: movedTo(map.shape, 3.29, WALL.map, 1.54, 0.17),
    }));
    useEffect(
        () => () => Object.values(shapes).forEach((shape) => shape.dispose()),
        [shapes],
    );
    return (['clock', 'map'] as const).map((of) => (
        <mesh key={of} geometry={shapes[of]} layers={1}>
            <meshToonMaterial
                map={wallPictures(street)[of].map}
                gradientMap={street.materials.ramp}
            />
        </mesh>
    ));
}
function movedTo(
    shape: BufferGeometry,
    size: number,
    x: number,
    y: number,
    z: number,
) {
    const moved = shape
        .clone()
        .scale(size, size, 1)
        .translate(x, y, SHOP[2] + z);
    movePoints(moved, warp);
    return moved;
}

/** Over the pot and the bowls of the noodle stall. */
const HOT = [
    [29.3, 1.45, -2.95],
    [29.3, 1.45, -2.95],
    [29.3, 1.45, -2.95],
    [26.35, 1.1, -2.77],
    [27.19, 1.1, -2.77],
    [28.03, 1.1, -2.77],
] as const;
const PUFFS = 3;
function Steam({ street }: Props) {
    const mesh = useRef<InstancedMesh>(null);
    const [ball] = useState(() => new SphereGeometry(0.16, 12, 8));
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        // The stall sinks when you are behind it.
        mesh.current.visible = street.run.walk.you.z > -5;
        const at = new Object3D();
        const time = street.calm ? 0.4 : clock.elapsedTime;
        HOT.forEach(([x, y, z], i) => {
            for (let n = 0; n < PUFFS; n++) {
                const k = (time * 0.38 + n / PUFFS + i * 0.23) % 1;
                at.position.set(
                    x + Math.sin(k * 5 + i) * 0.07,
                    y + k * (i < 3 ? 0.8 : 0.45),
                    z,
                );
                at.scale.setScalar(
                    Math.sin(k * Math.PI) * (i < 3 ? 1.1 : 0.55) + 0.001,
                );
                at.updateMatrix();
                mesh.current!.setMatrixAt(i * PUFFS + n, at.matrix);
            }
        });
        mesh.current.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh
            ref={mesh}
            args={[ball, undefined, HOT.length * PUFFS]}
            layers={1}
            frustumCulled={false}
        >
            <meshBasicMaterial
                color="#fff4e6"
                transparent
                opacity={0.22}
                depthWrite={false}
            />
        </instancedMesh>
    );
}

const HATS = { vendor: undefined, auntie: 'umbrella', uncle: 'cone' } as const;
function People({ street, away }: EveningProps) {
    const groups = useRef<Partial<Record<Neighbour, Group | null>>>({});
    const { without = [] } = street.map;
    const here = (Object.keys(people) as Neighbour[]).filter(
        (who) => !without.includes(who),
    );
    useFrame(() => {
        for (const who of here) {
            const group = groups.current[who];
            if (group) group.visible = !away?.(who);
        }
    });
    return here.map((who) => (
        <group
            key={who}
            ref={(group) => {
                groups.current[who] = group;
            }}
            position={[people[who].x, 0, people[who].z]}
            rotation-y={people[who].face}
        >
            <Person street={street} who={who} hat={HATS[who]} />
        </group>
    ));
}

/** Warm in the shop, and at the stall. They go out with the lamps. */
const WARM = [
    { at: [22.6, 2.7, -7.2], color: '#ffc27a', power: 8.5, far: 7 },
    { at: [28, 2, -1.4], color: '#ffae66', power: 6, far: 6 },
] as const;
function Warm({ street, dark }: Pick<EveningProps, 'street' | 'dark'>) {
    const lights = useRef<(PointLight | null)[]>([]);
    useFrame(() => {
        const mood = street.run.sky?.mood ?? street.map.mood;
        lights.current.forEach((light, i) => {
            if (light)
                light.intensity = dark?.()
                    ? 0
                    : WARM[i].power * (mood?.lamp ?? 1);
        });
    });
    return WARM.map(({ at, color, power, far }, i) => (
        <pointLight
            key={color}
            ref={(light) => {
                lights.current[i] = light;
            }}
            position={at}
            color={color}
            intensity={power}
            distance={far}
            decay={1.2}
        />
    ));
}

/** Put it into your `Scene`. `map.without` leaves people and prints out. */
export function Evening(props: EveningProps) {
    const { street, dark } = props;
    return (
        <>
            <Warm street={street} dark={dark} />
            <People {...props} />
            {!street.map.without?.includes('prints') && (
                <Prints street={street} />
            )}
            <Gates {...props} />
            <WallPictures street={street} />
            <Steam street={street} />
        </>
    );
}

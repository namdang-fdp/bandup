import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    InstancedMesh,
    MathUtils,
    Object3D,
    SphereGeometry,
    type Group,
    type Mesh,
} from 'three';
import { buildCat } from '@/features/town/engine/cat';
import { C } from '@/features/town/engine/palette';
import type { StreetEvent, Toy } from '../chapter';
import { heart, make } from '../engine/models';
import type { StreetState } from '../engine/state';

type Props = { street: StreetState };
type ToyProps = Props & { toy: Toy };

/** From 1 to 0 in `seconds` after you touched it. */
const fades = (street: StreetState, id: string, seconds: number) =>
    MathUtils.clamp(1 - street.since(id) / seconds, 0, 1);

function Cat({ street, toy }: ToyProps) {
    const [parts] = useState(buildCat);
    const head = useRef<Group>(null);
    const all = useRef<Group>(null);
    const open = useRef<Mesh>(null);
    const shut = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!head.current || !all.current || !open.current || !shut.current)
            return;
        const awake = fades(street, toy.id, 4);
        const since = street.since(toy.id);
        const time = street.calm ? 0 : clock.elapsedTime;
        head.current.position.y = 0.24 + Math.min(1, awake * 6) * 0.1;
        head.current.rotation.z = Math.sin(time * 3) * 0.08 * awake;
        all.current.position.y =
            since < 0.4 ? Math.sin((since / 0.4) * 3.14) * 0.3 : 0;
        all.current.scale.y = 1 + Math.sin(time * 1.9) * 0.025;
        open.current.visible = awake > 0;
        shut.current.visible = !awake;
    });
    const { cloth } = street.materials;
    return (
        <group position={[toy.x, toy.y - 0.03, toy.z]} rotation-y={-1.1}>
            <group ref={all}>
                <mesh geometry={parts.body} material={cloth} />
                <mesh geometry={parts.paws} material={cloth} />
                <mesh geometry={parts.tail} material={cloth} />
                <group ref={head} position={[0.24, 0.24, 0.05]}>
                    <mesh geometry={parts.head} material={cloth} />
                    <mesh ref={open} geometry={parts.open} material={cloth} />
                    <mesh ref={shut} geometry={parts.shut} material={cloth} />
                </group>
            </group>
        </group>
    );
}

/** Hangs from a nail and swings: tubes that ring, or a lantern. */
function Swings({ street, toy }: ToyProps) {
    const group = useRef<Group>(null);
    const rings = toy.kind === 'chime';
    const [geometry] = useState(() =>
        make((b) => {
            b.box(0.03, 0.5, 0.03, C.ink, 0, -0.5, 0);
            if (rings) {
                b.cyl(0.2, 0.2, 0.05, C.wood, 0, -0.55, 0);
                [C.teal, C.sun, C.pink, C.teal, C.sun].forEach((color, i) => {
                    const a = (i / 5) * Math.PI * 2;
                    b.cyl(
                        0.032,
                        0.032,
                        0.42 + (i % 3) * 0.1,
                        color,
                        Math.sin(a) * 0.14,
                        -1.05 - (i % 3) * 0.1,
                        Math.cos(a) * 0.14,
                        { sides: 8 },
                    );
                });
            }
        }),
    );
    const [paper] = useState(() =>
        make((b) => {
            b.add(new SphereGeometry(0.27, 14, 9), '#e85a4f', {
                pos: [0, -0.78, 0],
                scale: [1, 1.1, 1],
            });
        }),
    );
    useFrame(({ clock }) => {
        if (!group.current) return;
        const time = clock.elapsedTime;
        const push = fades(street, toy.id, 3.5);
        const wind = street.calm ? 0 : 0.05;
        group.current.rotation.z =
            Math.sin(time * 1.7 + toy.x) * wind +
            Math.sin(time * 8) * 0.5 * push;
        group.current.rotation.x = Math.sin(time * 1.3) * wind;
    });
    return (
        <group ref={group} position={[toy.x, 2.55, toy.z + 0.12]}>
            <mesh geometry={geometry} material={street.materials.toon} />
            {!rings && (
                <mesh geometry={paper} material={street.materials.glow} />
            )}
        </group>
    );
}

/** A can rolls out of the drinks machine. */
function Can({ street, toy }: ToyProps) {
    const can = useRef<Mesh>(null);
    const [geometry] = useState(() =>
        make((b) => {
            b.cyl(0.085, 0.085, 0.24, '#e0453f', 0, -0.12, 0, {
                rot: [0, 0, Math.PI / 2],
            });
            b.cyl(0.088, 0.088, 0.06, C.cream, 0, -0.03, 0, {
                rot: [0, 0, Math.PI / 2],
            });
        }),
    );
    useFrame(() => {
        if (!can.current) return;
        const since = street.since(toy.id) - 0.35;
        can.current.visible = since > 0 && since < 9;
        const t = Math.min(since, 1.1);
        can.current.position.set(
            toy.x - 0.1 + t * 0.1,
            Math.max(0.09, 0.4 - t * t * 5),
            toy.z + 0.5 + t * 0.75,
        );
        can.current.rotation.x = t * 9;
    });
    return (
        <mesh ref={can} geometry={geometry} material={street.materials.toon} />
    );
}

type Kind = 'heart' | 'note' | 'drop' | 'spark';
type Bit = {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    born: number;
};
const MOST = 28;
const LIFE = { heart: 1.4, note: 1.6, drop: 0.7, spark: 0.7 };

/** Little things that fly up: hearts, notes, drops and stars. */
function Bits({ street }: Props) {
    const [shapes] = useState(() => ({
        heart: make((b) => {
            b.add(heart(0.09), '#ff6f9f');
        }),
        note: make((b) => {
            b.add(new SphereGeometry(0.06, 8, 6), C.sun, {
                scale: [1.2, 0.9, 0.6],
            });
            b.box(0.025, 0.24, 0.025, C.sun, 0.055, 0, 0);
            b.box(0.11, 0.04, 0.025, C.sun, 0.1, 0.21, 0);
        }),
        drop: make((b) => {
            b.add(new SphereGeometry(0.045, 6, 5), '#c9d6ff', {
                scale: [1, 1.3, 1],
            });
        }),
        spark: make((b) => {
            b.box(0.13, 0.03, 0.03, C.sun, 0, 0, 0);
            b.box(0.03, 0.13, 0.03, C.sun, 0, -0.05, 0);
        }),
    }));
    const meshes = useRef<Partial<Record<Kind, InstancedMesh | null>>>({});
    const bits = useRef<Record<Kind, Bit[]>>({
        heart: [],
        note: [],
        drop: [],
        spark: [],
    });
    useEffect(() => {
        const fly = (
            kind: Kind,
            n: number,
            x: number,
            y: number,
            z: number,
            up: number,
            out: number,
        ) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + Math.random();
                bits.current[kind].push({
                    x,
                    y,
                    z,
                    vx: Math.sin(a) * out,
                    vy: up * (0.7 + Math.random() * 0.5),
                    vz: Math.cos(a) * out,
                    born:
                        street.run.walk.clock +
                        (kind === 'note' ? i * 0.25 : 0),
                });
            }
            bits.current[kind] = bits.current[kind].slice(-MOST);
        };
        return street.listen((each) => {
            const event = each as StreetEvent;
            if (event.type === 'splash')
                fly('drop', 11, event.at.x, 0.05, event.at.z, 2.6, 1.3);
            else if (event.type === 'effect') {
                const { name, at } = event;
                if (name === 'burst' || name === 'slam' || name === 'gate')
                    fly('spark', 9, at.x, 1.1, at.z, 1.6, 2);
                if (name === 'rustle') fly('drop', 8, at.x, 1, at.z, 1.4, 1.1);
            } else if (event.type === 'toy') {
                const { toy, at } = event;
                const { y } = street.map.toys.find(
                    ({ id }) => id === event.id,
                )!;
                if (toy === 'cat')
                    fly('heart', 4, at.x, y + 0.5, at.z, 0.9, 0.3);
                else if (toy === 'machine')
                    fly('spark', 7, at.x, 0.6, at.z + 0.5, 1.4, 1);
                else if (toy === 'lantern')
                    fly('spark', 9, at.x, 1.8, at.z + 0.2, 1.2, 1.3);
                else if (toy !== 'person')
                    fly('note', 4, at.x, y + 0.2, at.z + 0.3, 0.9, 0.35);
            }
        });
    }, [street]);
    useFrame(() => {
        const at = new Object3D();
        for (const kind of Object.keys(shapes) as Kind[]) {
            const mesh = meshes.current[kind];
            if (!mesh) continue;
            const now = street.run.walk.clock;
            const alive = (bits.current[kind] = bits.current[kind].filter(
                ({ born }) => now - born < LIFE[kind],
            ));
            mesh.count = alive.length;
            alive.forEach(({ x, y, z, vx, vy, vz, born }, i) => {
                const t = Math.max(0, now - born);
                const heavy = kind === 'drop' || kind === 'spark' ? 4.9 : 0;
                at.position.set(
                    x + vx * t,
                    Math.max(0.03, y + vy * t - heavy * t * t),
                    z + vz * t,
                );
                at.rotation.set(
                    0,
                    0.2,
                    kind === 'spark' ? t * 6 : Math.sin(t * 5) * 0.3,
                );
                at.scale.setScalar(
                    now < born
                        ? 0.001
                        : Math.min(1, t * 8 + 0.2, (LIFE[kind] - t) * 4) * 1.5,
                );
                at.updateMatrix();
                mesh.setMatrixAt(i, at.matrix);
            });
            mesh.instanceMatrix.needsUpdate = true;
        }
    });
    return (Object.keys(shapes) as Kind[]).map((kind) => (
        <instancedMesh
            key={kind}
            ref={(mesh) => {
                meshes.current[kind] = mesh;
            }}
            args={[shapes[kind], street.materials.bright, MOST]}
            layers={1}
            frustumCulled={false}
        />
    ));
}

export function Toys({ street }: Props) {
    return (
        <>
            {street.map.toys.map((toy) => {
                const props = { street, toy };
                if (toy.kind === 'cat') return <Cat key={toy.id} {...props} />;
                if (toy.kind === 'chime' || toy.kind === 'lantern')
                    return <Swings key={toy.id} {...props} />;
                if (toy.kind === 'machine')
                    return <Can key={toy.id} {...props} />;
                return null;
            })}
            <Bits street={street} />
        </>
    );
}

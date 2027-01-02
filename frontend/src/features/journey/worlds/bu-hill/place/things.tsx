import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    MeshBasicMaterial,
    RingGeometry,
    type Group,
    type Material,
    type Mesh,
} from 'three';
import type { Point } from '../../../street/chapter';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { buildCat, buildTank, TANK, THINGS, type ThingId } from './models';

/** Something at a spot that the chapter moves. Away while `at` says nothing. */
export function At({
    at,
    children,
}: {
    at: () =>
        (Point & { face?: number; tilt?: number; size?: number }) | undefined;
    children: ReactNode;
}) {
    const group = useRef<Group>(null);
    useFrame(() => {
        const own = group.current;
        if (!own) return;
        const spot = at();
        own.visible = !!spot;
        if (!spot) return;
        own.position.set(spot.x, spot.y, spot.z);
        own.rotation.set(spot.tilt ?? 0, spot.face ?? 0, 0, 'YXZ');
        own.scale.setScalar(spot.size ?? 1);
    });
    return <group ref={group}>{children}</group>;
}

export function Thing({
    street,
    id,
    material = street.materials.cloth,
}: {
    street: StreetState;
    id: ThingId;
    material?: Material;
}) {
    const [geometry] = useState(() => make(THINGS[id]));
    return (
        <mesh
            geometry={geometry}
            material={material}
            layers={material.transparent ? 1 : 0}
        />
    );
}

/** A light ring on the ground that says: here. It grows and fades, again and again. */
export function Ring({
    street,
    at,
    color = '#fbd452',
    size = 0.42,
}: {
    street: StreetState;
    at: () => Point | undefined | false;
    color?: string;
    size?: number;
}) {
    const mesh = useRef<Mesh>(null);
    const [geometry] = useState(() =>
        new RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2),
    );
    const [material] = useState(
        () =>
            new MeshBasicMaterial({
                color,
                transparent: true,
                depthWrite: false,
                depthTest: false,
            }),
    );
    useEffect(() => () => geometry.dispose(), [geometry]);
    useFrame(({ clock }) => {
        const own = mesh.current;
        if (!own) return;
        const spot = at();
        own.visible = !!spot;
        if (!spot) return;
        const t = street.calm ? 0.4 : (clock.elapsedTime * 0.9) % 1;
        own.position.set(spot.x, spot.y + 0.05, spot.z);
        own.scale.setScalar(size * (0.7 + t * 0.5));
        (own.material as MeshBasicMaterial).opacity = 0.95 - t * 0.55;
    });
    return (
        <mesh
            ref={mesh}
            geometry={geometry}
            material={material}
            layers={1}
            renderOrder={3}
        />
    );
}

/** The fish tank. `level` is how full it is, `slosh` how much the water leans. */
export function Tank({
    street,
    level = () => 0.8,
    slosh = () => 0,
}: {
    street: StreetState;
    level?: () => number;
    slosh?: () => number;
}) {
    const [parts] = useState(buildTank);
    const water = useRef<Mesh>(null);
    const fish = useRef<(Mesh | null)[]>([]);
    const [wet] = useState(
        () =>
            new MeshBasicMaterial({
                color: '#8fd3ee',
                transparent: true,
                opacity: 0.45,
                depthWrite: false,
            }),
    );
    useFrame(({ clock }) => {
        const time = street.calm ? 0 : clock.elapsedTime;
        const high = TANK.h * level() * 0.95;
        water.current?.scale.set(1, high, 1);
        if (water.current) water.current.rotation.z = slosh() * 0.22;
        fish.current.forEach((own, i) => {
            if (!own) return;
            const a = time * (0.7 + i * 0.2) + i * 2.1;
            own.position.set(
                Math.sin(a) * 0.26,
                high * (0.4 + i * 0.16),
                Math.cos(a * 1.3) * 0.1,
            );
            own.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
        });
    });
    return (
        <group>
            <mesh geometry={parts.frame} material={street.materials.cloth} />
            {parts.fish.map((own, i) => (
                <mesh
                    key={own.id}
                    ref={(mesh) => {
                        fish.current[i] = mesh;
                    }}
                    geometry={own}
                    material={street.materials.bright}
                />
            ))}
            <mesh
                ref={water}
                geometry={parts.water}
                material={wet}
                position-y={0.03}
                layers={1}
            />
        </group>
    );
}

export type CatState = Point & {
    face: number;
    /** `play` looks down at something before it, `eat` has its head in a bowl. */
    act: 'sit' | 'walk' | 'lick' | 'play' | 'eat' | 'away';
    /** Grows with the way it goes. */
    stride?: number;
};
/** Muc never makes a sound. */
export function Cat({
    street,
    at,
}: {
    street: StreetState;
    at: () => CatState;
}) {
    const [parts] = useState(buildCat);
    const root = useRef<Group>(null);
    const sits = useRef<Mesh>(null);
    const walks = useRef<Group>(null);
    const head = useRef<Group>(null);
    const tail = useRef<Mesh>(null);
    const tongue = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        if (!root.current || !sits.current || !walks.current || !head.current)
            return;
        const { x, y, z, face, act, stride = 0 } = at();
        root.current.visible = act !== 'away';
        if (act === 'away') return;
        const time = street.calm ? 0 : clock.elapsedTime;
        root.current.position.set(x, y, z);
        root.current.rotation.y = face;
        const up = act !== 'walk' && act !== 'eat';
        sits.current.visible = up;
        walks.current.visible = !up;
        const eats = act === 'eat';
        head.current.position.set(
            0,
            up ? 0.46 : eats ? 0.25 : 0.38,
            up ? 0.05 : eats ? 0.33 : 0.26,
        );
        head.current.rotation.set(
            eats
                ? 0.55 + Math.sin(time * 6) * 0.14
                : act === 'play'
                  ? 0.3 + Math.sin(time * 4.4) * 0.1
                  : act === 'lick'
                    ? Math.sin(time * 6) * 0.1
                    : 0,
            act === 'sit' ? Math.sin(time * 0.7) * 0.35 : 0,
            0,
        );
        if (tongue.current)
            tongue.current.visible = act === 'lick' && Math.sin(time * 6) > 0;
        if (tail.current) {
            tail.current.position.set(0, up ? 0.06 : 0.3, up ? -0.16 : -0.22);
            tail.current.rotation.z = Math.sin(time * 1.6) * 0.3;
        }
        legs.current.forEach((leg, i) => {
            if (leg)
                leg.rotation.x =
                    Math.sin(stride * 9 + (i % 3 ? Math.PI : 0)) * 0.6;
        });
    });
    const { cloth } = street.materials;
    return (
        <group ref={root}>
            <mesh ref={sits} geometry={parts.sits} material={cloth} />
            <group ref={walks}>
                <mesh geometry={parts.walks} material={cloth} />
                {[
                    [-0.07, 0.15],
                    [0.07, 0.15],
                    [-0.07, -0.15],
                    [0.07, -0.15],
                ].map(([dx, dz], i) => (
                    <mesh
                        key={`${dx},${dz}`}
                        ref={(mesh) => {
                            legs.current[i] = mesh;
                        }}
                        geometry={parts.leg}
                        material={cloth}
                        position={[dx, 0.18, dz]}
                    />
                ))}
            </group>
            <group ref={head}>
                <mesh geometry={parts.head} material={cloth} />
                <mesh ref={tongue} geometry={parts.tongue} material={cloth} />
            </group>
            <mesh ref={tail} geometry={parts.tail} material={cloth} />
        </group>
    );
}

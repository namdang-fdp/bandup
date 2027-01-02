/** Small parts of a scene that several chapters use. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { BufferGeometry, Group, Material, Mesh } from 'three';
import type { StreetState } from '../../../street/engine/state';
import { buildBus, buildHands, buildTruck, WHEELS } from './models';

/** Both hands show so many minutes after midnight. */
export function Hands({
    street,
    at: [x, y, z],
    r,
    minutes,
}: {
    street: StreetState;
    at: readonly [x: number, y: number, z: number];
    r: number;
    minutes: () => number;
}) {
    const [parts] = useState(() => buildHands(r));
    const hour = useRef<Mesh>(null);
    const minute = useRef<Mesh>(null);
    useFrame(() => {
        const now = minutes();
        if (hour.current) hour.current.rotation.z = (-now / 720) * Math.PI * 2;
        if (minute.current)
            minute.current.rotation.z = (-now / 60) * Math.PI * 2;
    });
    const { cloth } = street.materials;
    return (
        <group position={[x, y, z]}>
            <mesh ref={hour} geometry={parts.hour} material={cloth} />
            <mesh ref={minute} geometry={parts.minute} material={cloth} />
        </group>
    );
}

export type Place = {
    x: number;
    y?: number;
    z: number;
    turn?: number;
    tilt?: number;
    roll?: number;
    size?: number;
};
/** One thing that is where the rules say, or not there. */
export function Thing({
    of,
    material,
    at,
    paint,
}: {
    of: BufferGeometry;
    material: Material;
    /** Colour only, without ink around it. */
    paint?: boolean;
    at: (time: number) => Place | undefined | false;
}) {
    const mesh = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        const own = mesh.current;
        if (!own) return;
        const place = at(clock.elapsedTime);
        own.visible = !!place;
        if (!place) return;
        const { x, y = 0, z, turn = 0, tilt = 0, roll = 0, size = 1 } = place;
        own.position.set(x, y, z);
        own.rotation.set(tilt, turn, roll);
        own.scale.setScalar(size);
    });
    return (
        <mesh
            ref={mesh}
            geometry={of}
            material={material}
            visible={false}
            layers={paint ? 1 : 0}
        />
    );
}

/** The school bus. It looks to the east. */
export function Bus({
    material,
    at,
    truck,
}: {
    material: Material;
    /** A delivery truck in its place. */
    truck?: boolean;
    at: (time: number) => Place | undefined | false;
}) {
    const [parts] = useState(() => {
        const bus = buildBus();
        return truck ? { ...bus, ...buildTruck() } : bus;
    });
    const root = useRef<Group>(null);
    const wheels = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const own = root.current;
        if (!own) return;
        const place = at(clock.elapsedTime);
        own.visible = !!place;
        if (!place) return;
        own.position.set(place.x, place.y ?? 0, place.z);
        own.rotation.y = place.turn ?? 0;
        for (const wheel of wheels.current)
            if (wheel) wheel.rotation.z = -(place.x + place.z) / 0.38;
    });
    return (
        <group ref={root} visible={false}>
            <mesh geometry={parts.body} material={material} />
            {WHEELS.map(([x, z], i) => (
                <mesh
                    key={`${x} ${z}`}
                    ref={(mesh) => {
                        wheels.current[i] = mesh;
                    }}
                    geometry={parts.wheel}
                    material={material}
                    position={[x, 0.38, z]}
                />
            ))}
        </group>
    );
}

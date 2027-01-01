import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    CircleGeometry,
    ConeGeometry,
    MeshBasicMaterial,
    RingGeometry,
    SphereGeometry,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import { Disc } from '@/features/town/components/disc';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import type { CaseRun } from '../engine/run';
import { HEAR } from '../logic/call';

const COAT = '#3b3350';
const DARK = '#1f1a30';
/** A long coat, a hood and an umbrella. Nothing here may tell who it is. */
const buildCaller = () => ({
    coat: make((b) => {
        b.cyl(0.19, 0.36, 1.02, COAT, 0, 0.2, 0, { sides: 18 });
        b.cyl(0.13, 0.2, 0.1, '#4a4064', 0, 1.18, 0, { sides: 16 });
        b.box(0.03, 0.8, 0.02, DARK, 0, 0.3, 0.3, { rot: [-0.15, 0, 0] });
        // The hood, and only the dark in it
        const hood = b.add(new SphereGeometry(0.27, 20, 14), COAT, {
            pos: [0, 1.44, -0.01],
            scale: [1, 1.08, 1],
        });
        b.add(new ConeGeometry(0.15, 0.24, 12), COAT, {
            pos: [0, 1.62, -0.17],
            rot: [-1, 0, 0],
            id: hood,
        });
        b.add(new TorusGeometry(0.185, 0.04, 8, 22), '#4a4064', {
            pos: [0, 1.42, 0.19],
            scale: [1, 1.15, 1],
        });
        b.add(new SphereGeometry(0.185, 16, 12), DARK, {
            pos: [0, 1.42, 0.12],
            scale: [1, 1.14, 0.75],
        });
        // One arm holds the umbrella, one the phone.
        for (const [x, z, tilt] of [
            [-0.24, 0.1, 0.5],
            [0.25, 0.12, -0.55],
        ])
            b.cyl(0.07, 0.085, 0.42, COAT, x, 0.86, z, {
                rot: [-0.9, 0, tilt],
                sides: 12,
            });
        b.box(0.04, 0.2, 0.1, '#1b1428', 0.25, 1.32, 0.13);
    }),
    umbrella: make((b) => {
        b.add(new ConeGeometry(0.86, 0.4, 10), '#4d3a62', {
            pos: [0, 2.06, 0],
        });
        b.cyl(0.018, 0.018, 1.15, DARK, 0, 0.95, 0, { sides: 7 });
        b.cyl(0.02, 0.03, 0.12, DARK, 0, 2.24, 0, { sides: 7 });
    }),
    shoe: make((b) => {
        b.cyl(0.075, 0.075, 0.26, DARK, 0, 0.03, 0);
        b.box(0.15, 0.09, 0.27, DARK, 0, 0, 0.05);
    }),
    glow: new CircleGeometry(0.05, 10),
});

const RING = { wide: 0.07, color: '#9fe8ff' };
const SIGHT = { far: 6.4, half: 0.85 };

/** With the ring in which you hear the words, and what is seen when that hood turns round. */
export function Caller({ street }: { street: StreetState<CaseRun> }) {
    const [parts] = useState(buildCaller);
    const [flats] = useState(() => ({
        ring: new RingGeometry(HEAR - RING.wide, HEAR, 64),
        disc: new CircleGeometry(HEAR - RING.wide, 48),
        fan: new CircleGeometry(
            SIGHT.far,
            24,
            Math.PI / 2 - SIGHT.half,
            SIGHT.half * 2,
        ),
    }));
    const [lights] = useState(() => {
        const light = (color: string, opacity: number) =>
            new MeshBasicMaterial({
                color,
                transparent: true,
                opacity,
                depthWrite: false,
            });
        return {
            ring: light(RING.color, 0.7),
            disc: light(RING.color, 0.09),
            fan: light('#ffdf7a', 0),
        };
    });
    useEffect(
        () =>
            street.onDispose(() => {
                for (const each of [
                    ...Object.values(flats),
                    ...Object.values(lights),
                    ...Object.values(parts),
                ])
                    each.dispose();
            }),
        [street, flats, lights, parts],
    );
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const ring = useRef<Group>(null);
    const fan = useRef<Mesh>(null);
    const shadow = useRef<Mesh>(null);
    const shoes = useRef<(Mesh | null)[]>([]);
    /* eslint-disable react-hooks/immutability -- materials, written every frame */
    useFrame(({ clock }) => {
        const { run, calm } = street;
        const { caller, watch, game } = run;
        if (!root.current || !rig.current || !ring.current || !fan.current)
            return;
        const there =
            game.segment === 'call' ||
            (game.segment === 'fill' &&
                watch.phase === 'gone' &&
                run.busy &&
                caller.z > -3.7 &&
                caller.x > 140);
        root.current.visible = ring.current.visible = there;
        if (shadow.current) shadow.current.visible = there;
        if (!there) {
            street.heads.delete('caller');
            return;
        }
        const { x, z, face, stride, pace } = caller;
        root.current.position.set(x, 0, z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, 0.035, z);
        street.setHead('caller', { x, y: 1.45, z, seen: true });
        const time = calm ? 0 : clock.elapsedTime;
        const startled = watch.phase === 'stir' ? 0.07 : 0;
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * 0.05 * pace + startled;
        rig.current.rotation.z = Math.sin(time * 1.4) * 0.02;
        shoes.current.forEach((shoe, i) =>
            shoe?.position.set(
                i ? 0.12 : -0.12,
                0,
                Math.sin(stride + i * Math.PI) * 0.14 * pace,
            ),
        );
        ring.current.position.set(x, 0.05, z);
        lights.ring.opacity = watch.phase === 'talk' ? 0.75 : 0.25;
        lights.disc.opacity = watch.phase === 'talk' ? 0.1 : 0.03;
        const looks = watch.phase === 'look' || watch.phase === 'asks';
        fan.current.visible = looks || watch.phase === 'stir';
        fan.current.rotation.z =
            looks || watch.phase !== 'stir'
                ? face + Math.PI
                : -Math.PI / 2 + Math.PI;
        lights.fan.opacity = looks ? 0.3 : 0.1;
    });
    /* eslint-enable react-hooks/immutability */
    const { cloth } = street.materials;
    return (
        <>
            <group ref={root}>
                <group ref={rig}>
                    <mesh geometry={parts.coat} material={cloth} />
                    <mesh
                        geometry={parts.umbrella}
                        material={cloth}
                        position={[-0.22, 0, 0.16]}
                        rotation-x={-0.12}
                    />
                    <mesh
                        geometry={parts.glow}
                        position={[0.222, 1.42, 0.14]}
                        rotation-y={-Math.PI / 2}
                        layers={1}
                    >
                        <meshBasicMaterial color="#a9e8ff" />
                    </mesh>
                </group>
                {[0, 1].map((i) => (
                    <mesh
                        key={i}
                        ref={(mesh) => {
                            shoes.current[i] = mesh;
                        }}
                        geometry={parts.shoe}
                        material={cloth}
                    />
                ))}
            </group>
            <Disc ref={shadow} />
            <group ref={ring} rotation-x={-Math.PI / 2}>
                <mesh geometry={flats.ring} material={lights.ring} layers={1} />
                <mesh geometry={flats.disc} material={lights.disc} layers={1} />
                <mesh
                    ref={fan}
                    geometry={flats.fan}
                    material={lights.fan}
                    layers={1}
                    position-z={0.01}
                />
            </group>
        </>
    );
}

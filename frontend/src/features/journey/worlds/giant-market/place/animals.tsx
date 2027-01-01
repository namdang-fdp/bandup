import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { buildCat } from '@/features/town/engine/cat';
import type { Point } from '../../../street/chapter';
import type { StreetState } from '../../../street/engine/state';
import { buildHen } from './beasts';
import { DISC } from './magic';

export type Beast = Point & {
    face: number;
    /** Grows with every step. Without it, it stands. */
    stride?: number;
    /** From 0 to 1: the head is down on the ground. */
    pecks?: number;
};

/** The hen, as big as `size` metres. */
export function Hen({
    street,
    at,
    size,
}: {
    street: Pick<StreetState, 'materials' | 'calm'>;
    at: () => Beast | undefined;
    size: () => number;
}) {
    const [parts] = useState(buildHen);
    const root = useRef<Group>(null);
    const body = useRef<Group>(null);
    const head = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const shadow = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        const own = root.current;
        if (!own || !body.current || !head.current || !shadow.current) return;
        const beast = at();
        own.visible = shadow.current.visible = !!beast;
        if (!beast) return;
        const { x, y, z, face, stride, pecks = 0 } = beast;
        const time = street.calm ? 0 : clock.elapsedTime;
        const big = size();
        own.position.set(x, y, z);
        own.rotation.y = face;
        own.scale.setScalar(big);
        shadow.current.position.set(x, y + 0.02, z);
        shadow.current.scale.setScalar((0.5 / DISC) * big);
        const walks = stride !== undefined;
        body.current.rotation.x = pecks * 0.5;
        body.current.position.y = walks ? Math.abs(Math.sin(stride)) * 0.03 : 0;
        head.current.position.z =
            parts.neck.z + (walks ? Math.sin(stride * 2) * 0.05 : 0);
        head.current.rotation.set(
            pecks * 1.5,
            pecks || walks ? 0 : Math.round(Math.sin(time * 1.3)) * 0.5,
            pecks ? 0 : Math.round(Math.sin(time * 0.9)) * 0.14,
        );
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(
                walks ? Math.sin(stride + i * Math.PI) * 0.6 : 0,
                0,
                0,
            ),
        );
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={root} visible={false}>
                <group ref={body}>
                    <mesh geometry={parts.body} material={cloth} />
                    <mesh
                        ref={head}
                        geometry={parts.head}
                        material={cloth}
                        position={[0, parts.neck.y, parts.neck.z]}
                    />
                </group>
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={side}
                        ref={(mesh) => {
                            legs.current[i] = mesh;
                        }}
                        geometry={parts.leg}
                        material={cloth}
                        position={[side * parts.hip.x, parts.hip.y, 0]}
                    />
                ))}
            </group>
            <Disc ref={shadow} />
        </>
    );
}

/** The cat of the alley, as big as the wand has made it. It sleeps until `awake`. */
export function BigCat({
    street,
    at,
    size,
    awake,
}: {
    street: Pick<StreetState, 'materials' | 'calm'>;
    at: () => Beast | undefined;
    size: () => number;
    awake: () => boolean;
}) {
    const [parts] = useState(buildCat);
    const all = useRef<Group>(null);
    const head = useRef<Group>(null);
    const open = useRef<Mesh>(null);
    const shut = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!all.current || !head.current || !open.current || !shut.current)
            return;
        const beast = at();
        all.current.visible = !!beast;
        if (!beast) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const up = awake();
        const big = size();
        all.current.position.set(beast.x, beast.y - 0.03 * big, beast.z);
        all.current.rotation.y = beast.face;
        all.current.scale.set(
            big,
            big * (1 + Math.sin(time * 1.9) * 0.025),
            big,
        );
        head.current.position.y = up ? 0.34 : 0.24;
        open.current.visible = up;
        shut.current.visible = !up;
    });
    const { cloth } = street.materials;
    return (
        <group ref={all} visible={false}>
            <mesh geometry={parts.body} material={cloth} />
            <mesh geometry={parts.paws} material={cloth} />
            <mesh geometry={parts.tail} material={cloth} />
            <group ref={head} position={[0.24, 0.24, 0.05]}>
                <mesh geometry={parts.head} material={cloth} />
                <mesh ref={open} geometry={parts.open} material={cloth} />
                <mesh ref={shut} geometry={parts.shut} material={cloth} />
            </group>
        </group>
    );
}

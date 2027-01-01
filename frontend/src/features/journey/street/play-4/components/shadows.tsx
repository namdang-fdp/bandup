import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    Color,
    MeshToonMaterial,
    PlaneGeometry,
    type Group,
    type Mesh,
} from 'three';
import { ease } from '@/features/town/engine/player';
import { buildBody } from '@/features/town/engine/body';
import { drawScooter } from '../../data/parts';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import { Suspect } from '../../components/suspect';
import { SUSPECTS, type Suspect as Who } from '../../../data/types';
import type { CaseRun } from '../engine/run';
import type { Look, Seen } from '../engine/shadows';
import { CUSTOMER, STORIES } from '../logic/tape';

type Props = { street: StreetState<CaseRun> };

/** A story is like breath on glass. What is proved has its colours back. */
const LOOKS: Record<Look, { color: string; glow: string; opacity: number }> = {
    story: { color: '#d8fff4', glow: '#4fb8a8', opacity: 0.5 },
    solid: { color: '#ffffff', glow: '#3a5a50', opacity: 1 },
    torn: { color: '#ffb3b3', glow: '#b8444e', opacity: 0.42 },
    true: { color: '#ffd9ec', glow: '#ba4374', opacity: 0.78 },
};
function useGlass(street: StreetState) {
    const [glass] = useState(
        () =>
            new MeshToonMaterial({
                vertexColors: true,
                gradientMap: street.materials.ramp,
                transparent: true,
                opacity: 0,
            }),
    );
    useEffect(() => street.onDispose(() => glass.dispose()), [street, glass]);
    /** Turns into the look of this one, and is gone without one. */
    const follow = (seen: Seen | undefined, dt: number, flicker: number) => {
        const look = LOOKS[seen?.look ?? 'story'];
        const k = ease(7, dt);
        /* eslint-disable react-hooks/immutability -- a material, written every frame */
        glass.color.lerp(new Color(look.color), k);
        glass.emissive.lerp(new Color(look.glow), k);
        glass.emissiveIntensity = seen?.look === 'solid' ? 0.35 : 0.8;
        glass.opacity = seen ? look.opacity * seen.there * flicker : 0;
        /* eslint-enable react-hooks/immutability */
    };
    return { glass, follow };
}

const CALM = { nam: 'calm', hoa: 'chatty', tu: 'sleepy' } as const;
const WORRIED = { nam: 'nervous', hoa: 'surprised', tu: 'shy' } as const;

/** Somebody at ten past eight, as they told it. */
function Story({ street, who }: Props & { who: Who }) {
    const { glass, follow } = useGlass(street);
    const seen = useRef<Seen>(undefined);
    useFrame(({ clock }, dt) => {
        const { run, calm } = street;
        seen.current = run.onTape
            ? run.scene.seen(who, run.tape.time, run.game.placed)
            : undefined;
        const torn = seen.current?.look === 'torn' && !calm;
        follow(
            seen.current,
            dt,
            torn ? 0.75 + Math.sin(clock.elapsedTime * 31) * 0.25 : 1,
        );
    });
    const shown = {
        street,
        at: () => seen.current?.at,
        material: glass,
    };
    if (who === 'nam')
        return (
            <>
                <Suspect {...shown} who="nam" mood={() => CALM.nam} />
                <Ride street={street} material={glass} />
                <Customer street={street} material={glass} />
            </>
        );
    return who === 'hoa' ? (
        <>
            <Suspect {...shown} who="hoa" mood={() => CALM.hoa} />
            <Window street={street} material={glass} />
        </>
    ) : (
        <>
            <Suspect {...shown} who="tu" mood={() => CALM.tu} />
            <Visitor street={street} material={glass} />
        </>
    );
}

type Glass = Props & { material: MeshToonMaterial };

/** His scooter: under him, or where he got off. */
function Ride({ street, material }: Glass) {
    const group = useRef<Group>(null);
    const [bike] = useState(() =>
        make((b) => drawScooter({ inked: b }, '#1d9a90')),
    );
    useFrame(() => {
        if (!group.current) return;
        const { run } = street;
        const { time } = run.tape;
        const at = run.scene.story('nam', time);
        group.current.visible = run.onTape && !!at;
        if (!at) return;
        // He leaves it where the last ride ended.
        const [first, , , , second] = STORIES.nam;
        const parked = time < second.at ? STORIES.nam[1] : STORIES.nam[5];
        const on = at.rides ? at : parked;
        const west = time < second.at && time >= first.at;
        group.current.position.set(
            on.x + (at.rides ? 0 : 0.2),
            0,
            on.z + (at.rides ? 0 : 0.4),
        );
        group.current.rotation.y = west ? Math.PI : 0;
    });
    return (
        <group ref={group}>
            <mesh geometry={bike} material={material} />
        </group>
    );
}

/** The door of his customer, in the middle of the road: his story needs one. */
function Customer({ street, material }: Glass) {
    const group = useRef<Group>(null);
    const leaf = useRef<Group>(null);
    const [parts] = useState(() => ({
        frame: make((b) => {
            for (const side of [-1, 1])
                b.box(0.12, 2.1, 0.16, '#7d5a86', side * 0.52, 0, 0);
            b.box(1.3, 0.14, 0.2, '#7d5a86', 0, 2.1, 0);
            b.box(1.2, 0.06, 0.5, '#d9b9a8', 0, 0, 0.1);
        }),
        leaf: make((b) => {
            b.box(0.92, 2.02, 0.07, '#4f7fc4', 0.46, 0.06, 0);
            b.cyl(0.05, 0.05, 0.05, '#fbd452', 0.8, 0.98, 0.05, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.box(0.3, 0.2, 0.02, '#fffaf7', 0.46, 1.5, 0.04);
        }),
    }));
    useFrame((_, dt) => {
        if (!group.current || !leaf.current) return;
        const { run } = street;
        const { time } = run.tape;
        group.current.visible =
            run.onTape &&
            time >= 6 &&
            !!run.scene.seen('nam', time, run.game.placed);
        const fed =
            time > 14.5 &&
            run.culprit !== 'nam' &&
            run.game.placed.includes('nam');
        leaf.current.rotation.y +=
            ((fed ? 1.7 : 0) - leaf.current.rotation.y) * ease(6, dt);
    });
    return (
        <group ref={group} position={[CUSTOMER.x, 0, CUSTOMER.z]}>
            <mesh geometry={parts.frame} material={material} />
            <group ref={leaf} position={[-0.46, 0, 0]}>
                <mesh geometry={parts.leaf} material={material} />
            </group>
        </group>
    );
}

/** Ms. Hoa says that she was inside: she brought her window with her. */
function Window({ street, material }: Glass) {
    const mesh = useRef<Mesh>(null);
    const [frame] = useState(() =>
        make((b) => {
            b.box(2.3, 0.72, 0.1, '#f6d98f', 0, 0, 0);
            b.box(2.5, 0.08, 0.3, '#b87a52', 0, 0.72, 0.04);
            for (const x of [-1.15, 1.15])
                b.box(0.1, 2.1, 0.12, '#b87a52', x, 0, 0);
            b.box(2.5, 0.12, 0.16, '#b87a52', 0, 2.1, 0);
            for (const side of [-1, 1])
                b.box(0.34, 1.3, 0.05, '#e0608f', side * 0.96, 0.78, 0.02);
            // Two bowls she did not want to cook
            for (const x of [-0.5, -0.16])
                b.cyl(0.13, 0.08, 0.1, '#fffaf7', x, 0.8, 0.06);
        }),
    );
    useFrame(() => {
        if (!mesh.current) return;
        const { run } = street;
        mesh.current.visible =
            run.onTape &&
            !!run.scene.seen('hoa', run.tape.time, run.game.placed);
    });
    return (
        <mesh
            ref={mesh}
            geometry={frame}
            material={material}
            position={[38.5, 0, -1.38]}
        />
    );
}

const LAN = {
    top: '#8fd0c8',
    collar: '#fff4e6',
    legs: '#4f7fc4',
    shoes: '#fffaf7',
    skin: '#f3c19d',
    hair: '#351d2d',
    plain: true,
} as const;
/** Lan at the gate, who came in at ten past eight. Glass only: chapter 3 has the real one. */
function Visitor({ street, material }: Glass) {
    const group = useRef<Group>(null);
    const [body] = useState(() => buildBody(LAN));
    useFrame(() => {
        if (!group.current) return;
        const { run } = street;
        const { time } = run.tape;
        group.current.visible =
            run.onTape &&
            time > 8.5 &&
            time < 20 &&
            run.game.placed.includes('tu') &&
            !!run.scene.seen('tu', time, run.game.placed);
    });
    return (
        <group
            ref={group}
            position={[60.55, 0, -0.5]}
            rotation-y={Math.PI - 0.45}
        >
            <mesh geometry={body.torso} material={material} />
            <mesh geometry={body.head} material={material} position-y={0.8} />
            {[-1, 1].map((side) => (
                <group key={side}>
                    <mesh
                        geometry={body.leg}
                        material={material}
                        position={[side * 0.08, 0.4, 0]}
                    />
                    <mesh
                        geometry={body.arm}
                        material={material}
                        position={[side * 0.2, 0.76, 0]}
                        rotation-z={side * 0.14}
                    />
                </group>
            ))}
        </group>
    );
}

/** The other half: the one who left the story, and went to Bu's door. */
function Truth({ street }: Props) {
    const { culprit } = street.run;
    const { glass, follow } = useGlass(street);
    const seen = useRef<Seen>(undefined);
    const parcel = useRef<Mesh>(null);
    const [box] = useState(() =>
        make((b) => {
            b.box(0.42, 0.34, 0.36, '#d9a066', 0, 0, 0);
            b.box(0.09, 0.35, 0.37, '#ff4f93', 0, 0, 0);
            b.box(0.43, 0.06, 0.37, '#f6d98f', 0, 0.15, 0);
        }),
    );
    useFrame((_, dt) => {
        const { run } = street;
        seen.current = run.onTape ? run.scene.truth() : undefined;
        follow(seen.current, dt, 1);
        if (!parcel.current) return;
        const at = run.onTape ? run.scene.parcel(run.tape.time) : undefined;
        parcel.current.visible = !!at;
        if (at) parcel.current.position.set(at.x, at.y, at.z);
    });
    const shown = { street, at: () => seen.current?.at, material: glass };
    return (
        <>
            {culprit === 'nam' ? (
                <Suspect {...shown} who="nam" mood={() => WORRIED.nam} />
            ) : culprit === 'hoa' ? (
                <Suspect {...shown} who="hoa" mood={() => WORRIED.hoa} />
            ) : (
                <Suspect {...shown} who="tu" mood={() => WORRIED.tu} />
            )}
            <mesh
                ref={parcel}
                geometry={box}
                material={street.materials.cloth}
            />
        </>
    );
}

/** A pale sheet of light over everything, with the lines of an old screen. */
function Screen({ street }: Props) {
    const mesh = useRef<Mesh>(null);
    const camera = useThree((state) => state.camera);
    const [shape] = useState(() => new PlaneGeometry(4, 3));
    useEffect(() => street.onDispose(() => shape.dispose()), [street, shape]);
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        mesh.current.visible = street.run.onTape;
        mesh.current.quaternion.copy(camera.quaternion);
        mesh.current.position
            .set(0, 0, -1)
            .applyQuaternion(camera.quaternion)
            .add(camera.position);
        const { uniforms } = mesh.current.material as unknown as {
            uniforms: { time: { value: number } };
        };
        uniforms.time.value = street.calm ? 0 : clock.elapsedTime;
    });
    return (
        <mesh
            ref={mesh}
            geometry={shape}
            layers={1}
            renderOrder={9}
            frustumCulled={false}
        >
            <shaderMaterial
                transparent
                depthTest={false}
                depthWrite={false}
                uniforms={{ time: { value: 0 } }}
                vertexShader={`
                    varying vec2 at;
                    void main() {
                        at = uv;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
                    }`}
                fragmentShader={`
                    varying vec2 at;
                    uniform float time;
                    void main() {
                        float rows = step(.5, fract(at.y * 260.)) * .05;
                        float band = smoothstep(.04, 0., abs(fract(at.y + time * .07) - .5)) * .09;
                        gl_FragColor = vec4(vec3(.82, 1., .93) * (rows > 0. ? 0. : 1.), rows + band);
                    }`}
            />
        </mesh>
    );
}

export function Shadows({ street }: Props) {
    return (
        <>
            {SUSPECTS.map((who) => (
                <Story key={who} street={street} who={who} />
            ))}
            <Truth street={street} />
            <Screen street={street} />
        </>
    );
}

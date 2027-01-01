/** The passengers, wherever the chapter says. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    Color,
    MathUtils,
    MeshBasicMaterial,
    type Group,
    type Material,
    type Mesh,
} from 'three';
import { Disc } from '@/features/town/components/disc';
import { HIP, SHOULDER } from '@/features/town/engine/body';
import type { Person } from '../../../../street/engine/person';
import type { StreetState } from '../../../../street/engine/state';
import { angle, away, wrap } from '../../../../street/logic/spot';
import {
    buildLantern,
    buildPot,
    buildRider,
    TALL,
    type Rider as Who,
} from '../engine/models';

export type RiderPose =
    /** Stands or walks. */
    | 'calm'
    | 'sits'
    | 'sleeps'
    /** The pot in both hands. */
    | 'carries'
    | 'slips'
    /** One hand up, at the clock or the handle. */
    | 'reaches'
    | 'shocked'
    | 'cheers'
    | 'hides';
export type Seen = {
    at: Person;
    pose?: RiderPose;
    face?: 'smile' | 'open' | 'flat';
    lantern?: boolean;
};

export const ghostly = () =>
    new MeshBasicMaterial({
        // Brighter than the paint below it
        color: new Color(1.5, 1.8, 2.3),
        vertexColors: true,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
    });
/** One material for as long as the component lives. */
export function useGhost() {
    const [material] = useState(ghostly);
    useEffect(() => () => material.dispose(), [material]);
    return material;
}

/** Radians of both arms: forward, and out to the side. */
const ARMS: Record<RiderPose, readonly [number, number, number, number]> = {
    calm: [0, 0.12, 0, 0.12],
    sits: [-0.55, 0.1, -0.55, 0.1],
    sleeps: [-0.35, 0.05, -0.35, 0.05],
    carries: [-1.15, -0.2, -1.15, -0.2],
    slips: [-2.3, 0.9, -2, 0.9],
    reaches: [-2.05, 0, 0, 0.14],
    shocked: [-0.4, 2.2, -0.4, 2.2],
    cheers: [0, 2.7, 0, 2.7],
    hides: [-0.9, 0, -0.9, 0],
};

export function Rider({
    street,
    who,
    see,
    ghost,
}: {
    street: StreetState;
    who: Who;
    /** Read in every frame. Nothing: not there. */
    see: () => Seen | undefined;
    /** Only a memory of them: it tells nobody where they are. */
    ghost?: Material;
}) {
    const [parts] = useState(() => buildRider(who));
    const [pot] = useState(() => (who === 'vy' ? buildPot() : undefined));
    const [lamp] = useState(() =>
        who === 'quang' ? buildLantern() : undefined,
    );
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Group | null)[]>([]);
    const mouths = useRef<Record<string, Mesh | null>>({});
    const potted = useRef<Mesh>(null);
    const lit = useRef<Mesh>(null);
    const tall = TALL[who];
    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        const seen = see();
        root.current.visible = !!seen;
        if (shadow.current) shadow.current.visible = !!seen && !ghost;
        if (!seen) {
            const last = street.heads.get(who);
            if (last && !ghost) street.setHead(who, { ...last, seen: false });
            return;
        }
        const { at, pose = 'calm' } = seen;
        const { x, y, z, face, stride, pace, run, air } = at;
        const time = street.calm || ghost ? 0 : clock.elapsedTime;
        const talks = !ghost && street.speaks(who);
        const sits = pose === 'sits' || pose === 'sleeps';
        root.current.position.set(x, y + 0.01 + air, z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.03, z);
        if (!ghost)
            street.setHead(who, {
                x,
                y: y + air + (SHOULDER + 0.24) * tall,
                z,
                seen: true,
            });
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * 0.05 * pace +
            (sits ? 0.5 / tall - HIP + 0.04 : pose === 'hides' ? -0.22 : 0);
        rig.current.rotation.x =
            pose === 'slips' ? -0.75 : run ? pace * 0.2 : 0;
        rig.current.scale.y = 1 + Math.sin(time * 2 + x) * 0.012;
        const swing = Math.sin(stride) * pace * (run ? 1.05 : 0.6);
        legs.current.forEach((leg, i) => {
            const side = i ? -swing : swing;
            if (!leg) return;
            leg.rotation.x = sits
                ? -1.35
                : pose === 'slips'
                  ? i
                      ? -1.15
                      : -0.5
                  : side;
        });
        const [lx, lz, rx, rz] = ARMS[pose];
        const wave = talks && pose !== 'carries' ? Math.sin(time * 8) : 0;
        arms.current.forEach((arm, i) => {
            if (!arm) return;
            const free = pose === 'calm';
            const forward =
                (i ? lx : rx) + (free ? (i ? swing : -swing) * 0.9 : 0);
            const out = (i ? lz : rz) + (pose === 'cheers' ? wave * 0.2 : 0);
            arm.rotation.set(
                forward - (i && talks && free ? 0.9 + wave * 0.25 : 0),
                0,
                i ? out : -out,
            );
        });
        if (potted.current)
            potted.current.visible = pose === 'carries' || pose === 'slips';
        if (lit.current) lit.current.visible = !!seen.lantern;
        const now = talks ? 'open' : (seen.face ?? 'smile');
        for (const [name, mesh] of Object.entries(mouths.current))
            // Talking opens and shuts it.
            if (mesh)
                mesh.visible =
                    name ===
                    (talks && Math.sin(time * 16) < -0.1 ? 'flat' : now);
        const { you } = street.run.walk;
        const looks = !ghost && pose !== 'sleeps' && away(you, at) < 4;
        const turn = wrap(angle(at, you) - face);
        head.current.rotation.set(
            pose === 'sleeps'
                ? 0.35 + Math.sin(time * 1.2) * 0.05
                : -0.3 + (talks ? Math.sin(time * 9) * 0.05 : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                looks ? MathUtils.clamp(turn, -0.9, 0.9) : 0,
                0.15,
            ),
            0,
        );
    });
    const cloth = ghost ?? street.materials.cloth;
    const layers = ghost ? 1 : 0;
    const Part = (props: React.ComponentProps<'mesh'>) => (
        <mesh material={cloth} layers={layers} {...props} />
    );
    return (
        <>
            <group ref={root} visible={false}>
                <group ref={rig} scale={tall}>
                    {Part({ geometry: parts.torso })}
                    {Part({ geometry: parts.coat })}
                    <group ref={head} position-y={SHOULDER}>
                        {Part({ geometry: parts.head })}
                        {Part({ geometry: parts.top })}
                        {Object.entries(parts.mouths).map(([name, shape]) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    mouths.current[name] = mesh;
                                }}
                                geometry={shape}
                                material={cloth}
                                layers={layers}
                                visible={name === 'smile'}
                            />
                        ))}
                    </group>
                    {[-1, 1].map((side, i) => (
                        <group
                            key={`arm ${side}`}
                            ref={(group) => {
                                arms.current[i] = group;
                            }}
                            position={[side * 0.2, SHOULDER - 0.04, 0]}
                        >
                            {Part({ geometry: parts.arm })}
                            {parts.glove && Part({ geometry: parts.glove })}
                            {lamp && i === 0 && (
                                <mesh
                                    ref={lit}
                                    geometry={lamp}
                                    material={cloth}
                                    layers={layers}
                                />
                            )}
                        </group>
                    ))}
                    {pot && (
                        <mesh
                            ref={potted}
                            geometry={pot}
                            material={cloth}
                            layers={layers}
                            position={[0, 0.52, 0.4]}
                        />
                    )}
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={`leg ${side}`}
                            ref={(mesh) => {
                                legs.current[i] = mesh;
                            }}
                            geometry={parts.leg}
                            material={cloth}
                            layers={layers}
                            position={[side * 0.09, HIP, 0]}
                        />
                    ))}
                </group>
            </group>
            {!ghost && <Disc ref={shadow} />}
        </>
    );
}

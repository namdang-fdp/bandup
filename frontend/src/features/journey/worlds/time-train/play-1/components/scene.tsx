import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { SphereGeometry, type Group, type Mesh } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { person } from '../../../../street/engine/person';
import { Camera, Glove } from '../../place/components/hands';
import { Rider, useGhost, type Seen } from '../../place/components/riders';
import { Train } from '../../place/components/train';
import { CLOCK } from '../../place/map';
import type { Witness } from '../data/talk';
import { MEMORIES, walkerAt, type TunnelRun } from '../engine/run';

type Props = { street: StreetState<TunnelRun> };

const ALL = ['quang', 'khoa', 'an', 'vy'] as const;
/** How everybody sits or stands right now. */
function seen({ people, gone, dark, shown, game }: TunnelRun, who: Witness) {
    const at = people[who];
    const pictured =
        shown?.kind === 'photo'
            ? shown.id
            : shown?.kind === 'review'
              ? 'all'
              : undefined;
    if (who === 'quang')
        return dark === undefined ? { at, lantern: true } : undefined;
    if (who === 'khoa')
        return {
            at,
            pose: gone || (dark ?? 0) > 1 ? 'sits' : 'sleeps',
            face: 'flat',
        } satisfies Seen;
    if (who === 'an') {
        const lost =
            gone ||
            pictured === 'box' ||
            pictured === 'all' ||
            (dark ?? 0) > 14;
        return {
            at,
            pose: 'sits',
            face: lost ? 'open' : 'smile',
        } satisfies Seen;
    }
    if (pictured)
        return {
            at: MEMORIES.vy.at,
            pose: 'slips',
            face: 'open',
        } satisfies Seen;
    if (dark !== undefined) return undefined;
    return {
        at,
        pose: gone || game.stage === 'done' ? 'calm' : 'carries',
        face: gone ? 'flat' : 'smile',
    } satisfies Seen;
}

/** Somebody with a small light, and nobody sees who. */
function Spark({ street }: Props) {
    const mesh = useRef<Mesh>(null);
    const [shape] = useState(() => new SphereGeometry(0.07, 10, 8));
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        const { dark, shown } = street.run;
        const x = dark === undefined || shown ? undefined : walkerAt(dark);
        mesh.current.visible = x !== undefined;
        if (x !== undefined)
            mesh.current.position.set(
                x,
                0.55 + Math.sin(clock.elapsedTime * 9) * 0.03,
                x === CLOCK.x ? -1.2 : 0,
            );
    });
    return (
        <mesh ref={mesh} geometry={shape} layers={1}>
            <meshBasicMaterial color="#ffd98a" />
        </mesh>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const ghost = useGhost();
    const glove = useRef<Group>(null);
    const [light] = useState(() =>
        person({ x: 14.6, z: -0.2, face: Math.PI / 2 }),
    );
    useFrame(() => {
        if (!glove.current) return;
        const { shown } = run;
        glove.current.visible =
            shown?.kind === 'review' ||
            (shown?.kind === 'photo' && shown.id === 'hand');
    });
    const memory = (who: Witness): Seen | undefined => {
        const { shown, ghosts } = run;
        const { at, pose } = MEMORIES[who];
        if (shown?.kind === 'memory' && shown.who === who) return { at, pose };
        // In the dark they show where it happens.
        if (ghosts && who === 'vy' && !run.game.photos.includes('slip'))
            return { at, pose };
    };
    return (
        <>
            <Train street={street} />
            {ALL.map((who) => (
                <Rider
                    key={who}
                    street={street}
                    who={who}
                    see={() => seen(run, who)}
                />
            ))}
            {(['vy', 'quang'] as const).map((who) => (
                <Rider
                    key={`ghost ${who}`}
                    street={street}
                    who={who}
                    see={() => memory(who)}
                    ghost={ghost}
                />
            ))}
            {/* Somebody, as Khoa remembers it: with a lantern, and no face */}
            <Somebody street={street} at={light} />
            <Glove
                street={street}
                place={(group) => {
                    glove.current = group;
                    group?.position.set(
                        CLOCK.x - 0.12,
                        CLOCK.y - 0.02,
                        CLOCK.z + 0.2,
                    );
                    group?.rotation.set(0, 0, 0.5);
                }}
            />
            <Spark street={street} />
        </>
    );
}

function Somebody({ street, at }: Props & { at: { x: number; z: number } }) {
    const root = useRef<Group>(null);
    const [body] = useState(() => new SphereGeometry(0.3, 16, 12));
    const [lamp] = useState(() => new SphereGeometry(0.1, 10, 8));
    useFrame((_, dt) => {
        if (!root.current) return;
        const { shown } = street.run;
        const on = shown?.kind === 'memory' && shown.who === 'khoa';
        if (on && !root.current.visible)
            root.current.position.set(at.x - 3.4, 0, at.z);
        root.current.visible = on;
        if (on) root.current.position.x += Math.min(dt, 0.05) * 1.1;
    });
    return (
        <group ref={root} visible={false}>
            <mesh
                geometry={body}
                position-y={0.75}
                scale={[0.8, 1.9, 0.7]}
                layers={1}
            >
                <meshBasicMaterial
                    color="#3a3070"
                    transparent
                    opacity={0.6}
                    depthWrite={false}
                />
            </mesh>
            <mesh geometry={lamp} position={[0.3, 0.55, 0.2]} layers={1}>
                <meshBasicMaterial color="#ffe3a0" />
            </mesh>
        </group>
    );
}

export function Held({ street }: Props) {
    return <Camera street={street} />;
}

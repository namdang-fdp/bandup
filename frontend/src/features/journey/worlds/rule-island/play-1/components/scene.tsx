import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import type { Gesture } from '../../place/people';
import { Islander, SheepAt, Villager } from '../../place/people';
import { BELL, BRIDGE, SPEAKERS } from '../../place/spots';
import { drawBell, drawUmbrella, useMade, Waves } from '../../place/things';
import { ANGLE } from '../logic/bridge';
import type { WalkRun } from '../engine/run';
import { BAO } from '../data/map';

type Props = { street: StreetState<WalkRun> };

/** One long leaf that goes up in the east. */
function Bridge({ street }: Props) {
    const leaf = useRef<Group>(null);
    const long = BRIDGE[1] - BRIDGE[0];
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 14; i++)
            b.box(
                long / 14 - 0.03,
                0.16,
                2.8,
                i % 2 ? '#c98f62' : '#d9a273',
                (i + 0.5) * (long / 14),
                -0.16,
                0,
            );
        for (const side of [-1, 1]) {
            b.box(long, 0.1, 0.12, '#8a5a3c', long / 2, 0.55, side * 1.45);
            for (let i = 0; i <= 5; i++)
                b.box(
                    0.12,
                    0.7,
                    0.12,
                    '#8a5a3c',
                    0.1 + (i * (long - 0.2)) / 5,
                    -0.1,
                    side * 1.45,
                );
        }
    });
    const posts = useMade(street, (b) => {
        for (const side of [-1, 1]) {
            b.box(0.5, 1.5, 0.5, '#e9d3c4', -0.35, -0.3, side * 1.85);
            b.blob(0.2, '#d9694f', -0.35, 1.35, side * 1.85, { facets: 1 });
        }
    });
    useFrame(() => {
        if (leaf.current)
            leaf.current.rotation.z = street.run.bridge.lift * ANGLE;
    });
    const { toon } = street.materials;
    return (
        <group position={[BRIDGE[0], 0, 0]}>
            <mesh geometry={posts} material={toon} />
            <group ref={leaf}>
                <mesh geometry={shape} material={toon} />
            </group>
        </group>
    );
}

function Bell({ street }: Props) {
    const bell = useRef<Group>(null);
    const shape = useMade(street, (b) => drawBell(b));
    useFrame(() => {
        if (!bell.current) return;
        const { ring } = street.run;
        // It begins to swing a moment before you hear it.
        const swings = ring > -0.7 && ring < 1.9;
        bell.current.rotation.z =
            swings && !street.calm ? Math.sin(ring * 9) * 0.55 : 0;
    });
    return (
        <>
            <group ref={bell} position={[BELL.x, 2.42, BELL.z]}>
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
            <Waves
                street={street}
                color="#fbd452"
                size={1.7}
                at={() => {
                    const { ring } = street.run;
                    return ring > 0 && ring < 1.9
                        ? { ...BELL, y: 1.9 }
                        : undefined;
                }}
            />
        </>
    );
}

/** What Bao drags along, until somebody tells him that he need not. */
function Umbrella({ street }: Props) {
    const all = useRef<Group>(null);
    const open = useMade(street, (b) => drawUmbrella(b, '#3f7fd0'));
    useFrame(() => {
        if (!all.current) return;
        const { baoHolds, bao } = street.run;
        const { position, rotation } = all.current;
        if (baoHolds === 'holds') {
            position.set(bao.x + 0.34, 0.95, bao.z + 0.1);
            rotation.set(0, 0, -0.12);
        } else if (baoHolds === 'thrown') {
            position.set(BAO.x + 1.9, 0.5, BAO.z - 0.4);
            rotation.set(0.5, 0, -1.9);
        } else {
            position.set(BAO.x + 0.95, 0.66, BAO.z - 0.35);
            rotation.set(0.3, 0.6, 2.1);
        }
    });
    return (
        <group ref={all}>
            <mesh geometry={open} material={street.materials.cloth} />
        </group>
    );
}

export function Held({ street }: Props) {
    const shape = useMade(street, (b) => drawUmbrella(b));
    return (
        <mesh
            geometry={shape}
            material={street.materials.cloth}
            position-y={-0.45}
            scale={0.62}
        />
    );
}

const LOOKS = [0, 1, 2, 3, 4];
export function Scene({ street }: Props) {
    const { run } = street;
    const { desk } = run;
    const kienDoes = (): Gesture | undefined => {
        if (run.hops !== undefined) return 'cheers';
        if (!run.watched) return undefined;
        return run.eyes.look === 'writes'
            ? 'writes'
            : run.eyes.look === 'warns'
              ? 'holds'
              : 'points';
    };
    return (
        <>
            <Bridge street={street} />
            <Bell street={street} />
            <Umbrella street={street} />
            <Islander
                street={street}
                who="kien"
                at={() => run.kien}
                mood={() => desk.mood('kien')}
                gesture={kienDoes}
            />
            <Islander
                street={street}
                who="bao"
                at={() => run.bao}
                mood={() => desk.mood('bao')}
                gesture={() => (run.baoHolds === 'holds' ? 'holds' : undefined)}
            />
            <Islander
                street={street}
                who="hanh"
                at={() => run.hanh}
                mood={() => desk.mood('hanh')}
            />
            {LOOKS.map((look) => (
                <Villager
                    key={look}
                    street={street}
                    look={look}
                    at={() => run.others[look].who}
                />
            ))}
            {Array.from({ length: 12 }, (_, i) => (
                <SheepAt key={i} street={street} at={() => run.sheep[i]} />
            ))}
            <Waves
                street={street}
                size={1.3}
                at={() => {
                    const { heard } = desk;
                    if (!heard || !desk.talking || run.game.stage !== 'yards')
                        return;
                    return { ...SPEAKERS[Math.min(run.game.yard, 4)], y: 2.1 };
                }}
            />
        </>
    );
}

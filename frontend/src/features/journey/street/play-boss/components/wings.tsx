/** The back door and what is behind it: two lamps that look for you, and dark places. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    CircleGeometry,
    DoubleSide,
    MeshBasicMaterial,
    PlaneGeometry,
    type Group,
} from 'three';
import { Door } from '../../components/door';
import { Picture } from '../../components/picture';
import type { StreetState } from '../../engine/state';
import { DOOR, ROWS, SECRET } from '../data/map';
import { buildParty } from '../engine/models';
import { picturesOf } from '../engine/pictures';
import type { BossRun } from '../engine/run';
import { LIGHT } from '../logic/lights';
import { Beam } from './beam';

type Props = { street: StreetState<BossRun> };

/** You are safe in here, and you can see that. */
function Hiding({ street }: Props) {
    const group = useRef<Group>(null);
    const [look] = useState(() => {
        const shape = new PlaneGeometry(1, 1);
        const material = new MeshBasicMaterial({
            color: '#120c2c',
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
        });
        street.onDispose(() => {
            shape.dispose();
            material.dispose();
        });
        return { shape, material };
    });
    useFrame(() => {
        if (group.current)
            group.current.visible = street.run.game.stage === 'sneak';
    });
    return (
        <group ref={group}>
            {ROWS.flat().map(({ id, area: [x0, x1, z0, z1] }) => (
                <mesh
                    key={id}
                    geometry={look.shape}
                    material={look.material}
                    layers={1}
                    position={[(x0 + x1) / 2, 0.05, (z0 + z1) / 2]}
                    rotation-x={-Math.PI / 2}
                    scale={[x1 - x0, z1 - z0, 1]}
                />
            ))}
        </group>
    );
}

function Lamps({ street }: Props) {
    const spots = useRef<(Group | null)[]>([]);
    const [look] = useState(() => {
        const shape = new CircleGeometry(LIGHT, 40);
        const light = (color: string) =>
            new MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.55,
                depthWrite: false,
                side: DoubleSide,
            });
        const all = { shape, calm: light('#ffe08a') };
        street.onDispose(() => Object.values(all).forEach((x) => x.dispose()));
        return all;
    });
    useFrame(() => {
        const { sneak, game } = street.run;
        sneak.lamps.forEach((lamp, i) => {
            const spot = spots.current[i];
            if (!spot) return;
            spot.visible = game.stage === 'sneak';
            spot.position.set(lamp.x, 0, lamp.z);
        });
    });
    return [0, 1].map((i) => (
        <group
            key={i}
            ref={(spot) => {
                spots.current[i] = spot;
            }}
            visible={false}
        >
            <mesh
                geometry={look.shape}
                material={look.calm}
                layers={1}
                position-y={0.06}
                rotation-x={-Math.PI / 2}
            />
            <Beam
                street={street}
                from={[i ? 2.2 : -2.2, 5.6, -2.4]}
                r={LIGHT}
                y={0.07}
                power={0.2}
            />
        </group>
    ));
}

export function Wings({ street }: Props) {
    const { run, materials } = street;
    const [secret] = useState(() => buildParty().secret);
    useEffect(() => street.onDispose(() => secret.dispose()), [street, secret]);
    const pictures = picturesOf(street);
    const papers = useRef<Group>(null);
    useFrame(() => {
        // They hang on the wall, and it sinks with them.
        if (papers.current) papers.current.visible = run.you.z > 4.9;
    });
    return (
        <>
            <Door
                street={street}
                x={DOOR.x - DOOR.w / 2}
                z={DOOR.z - 0.1}
                w={DOOR.w}
                color="#3f8f95"
                along="x"
                turn={1.9}
                open={() => run.doorOpen}
                sinks={() => run.you.z < 4.9}
            />
            <group ref={papers}>
                {[0, 1, 2].map((i) => (
                    <group
                        key={i}
                        position={[
                            DOOR.x + 1.62 + i * 0.5,
                            1.3 + (i % 2) * 0.16,
                            5.08,
                        ]}
                        rotation-z={[0.08, -0.05, 0.1][i]}
                    >
                        <Picture of={pictures.note} />
                    </group>
                ))}
            </group>
            <mesh
                geometry={secret}
                material={materials.toon}
                position={[SECRET.x, 0, SECRET.z]}
            />
            <Hiding street={street} />
            <Lamps street={street} />
        </>
    );
}

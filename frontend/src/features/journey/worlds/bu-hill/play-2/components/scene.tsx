import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { Fun } from '../../place/chime';
import { Folk } from '../../place/folks';
import { Kiki } from '../../place/kiki';
import { TANK } from '../../place/models';
import { At, Cat, Ring, Tank } from '../../place/things';
import { BIRDS, BUCKET, KIKI_AT, STRAW } from '../data/map';
import type { LineRun } from '../engine/run';
import { turnOf } from '../logic/game';
import { buildLabel, buildThings } from './models';

type Props = { street: StreetState<LineRun> };

/** Water everywhere: what the paw did. */
function Splash({ street, drop }: Props & { drop: Mesh['geometry'] }) {
    const group = useRef<Group>(null);
    const fish = useRef<Mesh>(null);
    useFrame(() => {
        const t = street.run.paw;
        if (!group.current || !fish.current) return;
        const wet = t !== undefined && t > 0.5 && t < 1.7;
        group.current.visible = wet;
        group.current.children.forEach((own, i) => {
            const k = (t ?? 0) - 0.5;
            const a = i * 2.4;
            own.position.set(
                Math.sin(a) * k * 0.9,
                0.4 + k * 2.2 - k * k * 3.2 + (i % 3) * 0.06,
                Math.cos(a) * k * 0.6,
            );
        });
        // One fish jumps into the bucket next to the tank
        const k = Math.min(1, Math.max(0, ((t ?? 0) - 0.6) / 0.9));
        fish.current.visible = t !== undefined && t > 0.6 && t < 3.2;
        fish.current.position.set(
            k * 0.85,
            0.35 + Math.sin(k * Math.PI) * 0.8 - k * 0.55,
            0,
        );
        fish.current.rotation.z = 0.8 - k * 2.4;
    });
    return (
        <At
            at={() => ({ x: BUCKET.x - 0.85, y: BUCKET.y + 0.45, z: BUCKET.z })}
        >
            <group ref={group}>
                {Array.from({ length: 16 }, (_, i) => (
                    <mesh
                        key={i}
                        geometry={drop}
                        material={street.materials.bright}
                        scale={1.6}
                    />
                ))}
            </group>
            <mesh
                ref={fish}
                geometry={drop}
                material={street.materials.glow}
                scale={[3, 2, 1.6]}
            />
        </At>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const { game } = run;
    const [things] = useState(buildThings);
    const [label] = useState(buildLabel);
    const { cloth, bright } = street.materials;
    const next = () => (game.part === 'line' ? turnOf(game)?.id : undefined);
    return (
        <>
            <Folk
                street={street as never}
                who="sau"
                hands={
                    <At
                        at={() =>
                            run.folks.sau?.act === 'stir'
                                ? { x: 0.2, y: 0.62, z: 0.34, tilt: 0.25 }
                                : undefined
                        }
                    >
                        <mesh geometry={things.mop} material={cloth} />
                    </At>
                }
            />
            <Folk
                street={street as never}
                who="minh"
                hands={[-0.24, 0.24].map((x, i) => (
                    <At
                        key={x}
                        at={() => {
                            const t = (run.walk.clock * 1.4 + i * 0.5) % 1;
                            return next() === 'eggs'
                                ? { x, y: 0.5 - t * 0.35, z: 0.26, size: 1.5 }
                                : undefined;
                        }}
                    >
                        <mesh geometry={things.drop} material={bright} />
                    </At>
                ))}
            />
            <Folk street={street as never} who="linh" />
            <Folk street={street as never} who="binh" />
            {(['mirror', 'eggs', 'egg', 'ball'] as const).map((id) => (
                <At key={id} at={() => run.itemAt(id)}>
                    <mesh geometry={things[id]} material={cloth} />
                </At>
            ))}
            <At at={() => run.itemAt('tank')}>
                <Tank
                    street={street}
                    level={() => game.level}
                    slosh={() => run.waves}
                />
                <mesh
                    geometry={label}
                    material={cloth}
                    position={[0.16, 0.13, TANK.d / 2 + 0.02]}
                />
                <mesh
                    geometry={label}
                    material={cloth}
                    position={[-0.16, 0.13, -TANK.d / 2 - 0.02]}
                    rotation-y={Math.PI}
                />
            </At>
            <At at={() => BUCKET}>
                <mesh geometry={things.bucket} material={cloth} />
            </At>
            <At at={() => run.thirsty}>
                <mesh geometry={things.bucket} material={cloth} />
            </At>
            <At at={() => STRAW}>
                <mesh geometry={things.straw} material={cloth} />
            </At>
            {[0, 0.3].map((dx) => (
                <At
                    key={dx}
                    at={() => ({
                        ...BIRDS,
                        x: BIRDS.x + dx,
                        y:
                            BIRDS.y +
                            Math.max(0, Math.sin(run.walk.clock * 3 + dx * 9)) *
                                0.03,
                        face: Math.PI + 0.4 - dx,
                    })}
                >
                    <mesh geometry={things.bird} material={cloth} />
                </At>
            ))}
            <Ring
                street={street}
                at={() =>
                    !!run.mark &&
                    run.walk.near?.kind !== 'table' &&
                    game.part === 'carry' && {
                        ...run.mark,
                        y: run.mark.y - 1.85,
                    }
                }
            />
            <Cat street={street} at={() => run.catNow()} />
            <Splash street={street} drop={things.drop} />
            <Kiki
                street={street}
                at={() => ({
                    ...KIKI_AT,
                    face: 0.5,
                    crest: 1,
                    tilt: Math.sin(run.walk.clock * 1.3) * 0.15,
                })}
            />
            <Fun street={street} cat={false} />
        </>
    );
}

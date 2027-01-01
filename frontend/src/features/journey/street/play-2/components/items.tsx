import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    BackSide,
    MeshBasicMaterial,
    SphereGeometry,
    Vector3,
    type Mesh,
} from 'three';
import { warp } from '@/features/town/engine/batch';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import { Picture } from '../../components/picture';
import { SHOP } from '../../data/street';
import { wallPictures } from '../../engine/pictures';
import { BOX, items, SLIP } from '../data/map';
import { picturesOf } from '../engine/pictures';
import type { ItemId } from '../data/mission';
import { buildItems } from '../engine/models';
import type { NamRun } from '../engine/run';
import * as rules from '../logic/mission';

type Props = { street: StreetState<NamRun> };

/** Just in front of the thing it belongs to. */
const FRONT = { clock: 0.039, map: 0.011, phone: 0.0145 };
const YELLOW = '#ffd23e';
/** The things that ask a question: they shine a little, and get a thick edge when you are near. */
export function Items({ street }: Props) {
    const [models] = useState(buildItems);
    const [edge] = useState(
        () => new MeshBasicMaterial({ color: YELLOW, side: BackSide }),
    );
    const edges = useRef<Partial<Record<ItemId, Mesh | null>>>({});
    const slip = useRef<Mesh>(null);
    const box = useRef<Mesh>(null);
    const shine = useRef<Mesh>(null);
    const [frames] = useState(() => ({
        // Where the bend of the wall has put them
        clockAt: warp(new Vector3(items.clock.x, 1.825, SHOP[2] + 0.11)),
        mapAt: warp(new Vector3(items.map.x, 1.54, SHOP[2] + 0.12)),
        clock: make((b) => {
            b.cyl(0.36, 0.36, 0.04, YELLOW, 0, -0.02, 0, {
                rot: [Math.PI / 2, 0, 0],
                sides: 24,
            });
        }),
        map: make((b) => {
            b.box(1.36, 1.04, 0.04, YELLOW, 0, -0.52, 0);
        }),
        box: make((b) => {
            const w = BOX.half * 2;
            b.box(w, BOX.h, w, '#d9a066', 0, 0, 0);
            b.box(0.1, BOX.h + 0.01, w + 0.01, '#f6d98f', 0, 0, 0);
            b.box(0.16, 0.1, 0.01, '#fffaf7', -0.14, 0.2, BOX.half + 0.004);
        }),
        shine: new SphereGeometry(0.36, 24, 16),
        slip: make((b) => {
            b.box(0.46, 0.01, 0.58, YELLOW, 0, 0, 0);
        }),
    }));
    useFrame(({ clock }) => {
        const { run, calm } = street;
        const beat = calm ? 0.5 : 0.5 + Math.sin(clock.elapsedTime * 4) * 0.5;
        const { mission, walk } = run;
        const { near } = walk;
        for (const id of Object.keys(items) as (keyof typeof items)[]) {
            const mesh = edges.current[id];
            if (!mesh) continue;
            const here =
                (near?.kind === 'item' || near?.kind === 'lure') &&
                near.id === id;
            // The bell again, when the bag cannot be reached without it
            const lure =
                id === 'bell' &&
                mission.segment === 'shop' &&
                rules.guards(mission) &&
                run.watch.phase === 'guard';
            mesh.visible =
                (rules.canAsk(mission, id) || lure) && (here || beat > 0.35);
            const thick = here ? 1.3 : 1.1 + beat * 0.06;
            mesh.scale.setScalar(
                id === 'clock' || id === 'map'
                    ? 0.93 + (thick - 1) * 0.4
                    : thick * 1.35,
            );
        }
        box.current?.position.set(run.box, 0.02, BOX.z);
        if (shine.current) shine.current.visible = run.searching === 'phone';
        if (slip.current) {
            slip.current.visible = !mission.slip;
            slip.current.scale.setScalar(0.95 + beat * 0.12);
        }
    });
    const { toon, bright } = street.materials;
    return (
        <>
            {(['bell', 'phone', 'tape'] as const).map((id) => (
                <group
                    key={id}
                    position={[
                        items[id].x,
                        items[id].y + (id === 'tape' ? -0.03 : 0.08),
                        items[id].z + (id === 'tape' ? 0 : 0.12),
                    ]}
                    rotation-x={{ bell: 0, phone: -1.1, tape: -1.35 }[id]}
                >
                    <mesh geometry={models[id]} material={toon} scale={1.35} />
                    {id === 'phone' && (
                        <group scale={1.35}>
                            <Picture
                                of={picturesOf(street).phone}
                                z={FRONT.phone}
                            />
                        </group>
                    )}
                    <mesh
                        ref={(mesh) => {
                            edges.current[id] = mesh;
                        }}
                        geometry={models[id]}
                        material={edge}
                        layers={1}
                    />
                </group>
            ))}
            <mesh
                ref={(mesh) => {
                    edges.current.clock = mesh;
                }}
                geometry={frames.clock}
                material={bright}
                layers={1}
                position={frames.clockAt}
            />
            <mesh
                ref={(mesh) => {
                    edges.current.map = mesh;
                }}
                geometry={frames.map}
                material={bright}
                layers={1}
                position={frames.mapAt}
            />
            <mesh ref={box} geometry={frames.box} material={toon} />
            <mesh
                ref={shine}
                geometry={frames.shine}
                layers={1}
                position={[items.phone.x, items.phone.y + 0.15, items.phone.z]}
                visible={false}
            >
                <meshBasicMaterial
                    color="#a9d8ff"
                    transparent
                    opacity={0.4}
                    depthWrite={false}
                />
            </mesh>
            <mesh
                ref={slip}
                geometry={frames.slip}
                material={bright}
                layers={1}
                position={[SLIP.x, 0.024, SLIP.z]}
                rotation-y={0.4}
            />
        </>
    );
}

/** In Bu's paws. */
export function Held({ street }: Props) {
    const { run, materials } = street;
    const [models] = useState(buildItems);
    const [id, setId] = useState(run.asking);
    useEffect(() => street.listen(() => setId(run.asking)), [street, run]);
    return (
        <mesh geometry={models[id ?? 'clock']} material={materials.fur}>
            {(id === 'clock' || id === 'map' || id === 'phone') && (
                <Picture
                    of={{ ...wallPictures(street), ...picturesOf(street) }[id]}
                    z={FRONT[id]}
                />
            )}
        </mesh>
    );
}

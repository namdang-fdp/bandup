import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Material, Mesh } from 'three';
import type { Materials } from '../engine/materials';
import type { TownState } from '../engine/town';
import { hiddenSides } from '../engine/walk';
import { signFamily } from '../fonts';
import { toZones, type Zone as ZoneGeometry } from '../kit/assemble';
import { alleyMap, seenFromCafe } from '../maps/alley';
import { cafeMap } from '../maps/cafe';

type ZoneProps = {
    zone: ZoneGeometry;
    materials: Materials;
    /** What windows and lamps are made of. */
    glow: Material;
};

/** The solid mesh comes first: `clear` counts on it. */
function Zone({ zone, materials, glow }: ZoneProps) {
    const { inked, ticks, pools, signs } = zone;
    return (
        <group>
            <mesh
                geometry={inked}
                material={materials.toon}
                castShadow
                receiveShadow
            />
            <mesh geometry={zone.glow} material={glow} />
            <mesh geometry={ticks} material={materials.flat} layers={1} />
            <mesh geometry={pools} material={materials.pool} layers={1} />
            {signs.map(({ geometry, map }) => (
                <mesh key={geometry.id} geometry={geometry} receiveShadow>
                    <meshToonMaterial map={map} gradientMap={materials.ramp} />
                </mesh>
            ))}
        </group>
    );
}

/** Takes a zone out of sight but leaves its shadow, or sunlight would change as you look around. */
function clear(
    zone: Mesh['parent'],
    away: boolean,
    { toon, ghost }: Materials,
) {
    const [solid, ...rest] = zone!.children as Mesh[];
    solid.material = away ? ghost : toon;
    // Layer 1 has no outlines.
    solid.layers.set(away ? 1 : 0);
    for (const mesh of rest) mesh.visible = !away;
}

/** Comes after the player: what is in the way depends on where the camera is in this very frame. */
export function Alley({ town }: { town: TownState }) {
    const { materials } = town;
    const [seen] = useState(() =>
        toZones(alleyMap.filter(seenFromCafe), signFamily),
    );
    const [unseen] = useState(() =>
        toZones(
            alleyMap.filter((placed) => !seenFromCafe(placed)),
            signFamily,
        ),
    );
    const front = useRef<Group>(null);
    const rest = useRef<Group>(null);
    useFrame(({ camera }) => {
        if (!front.current || !rest.current) return;
        const { room } = town.place;
        rest.current.visible = !room;
        const away = !!room && hiddenSides(room, camera.position).front;
        for (const zone of front.current.children) clear(zone, away, materials);
    });
    const draw = (zone: ZoneGeometry) => (
        <Zone
            key={zone.inked.id}
            zone={zone}
            materials={materials}
            glow={materials.glow}
        />
    );
    return (
        <group>
            <group ref={front}>{seen.map(draw)}</group>
            <group ref={rest}>{unseen.map(draw)}</group>
        </group>
    );
}

/** After the player too. */
export function Cafe({ town }: { town: TownState }) {
    const { materials } = town;
    const [zones] = useState(() => toZones(cafeMap, signFamily));
    const all = useRef<Group>(null);
    useFrame(({ camera }) => {
        if (!all.current) return;
        const { room } = town.place;
        all.current.visible = !!room;
        if (!room) return;
        const hidden = hiddenSides(room, camera.position);
        zones.forEach(({ side }, i) => {
            if (side) clear(all.current!.children[i], hidden[side], materials);
        });
    });
    return (
        <group ref={all}>
            {zones.map((zone) => (
                <Zone
                    key={zone.inked.id}
                    zone={zone}
                    materials={materials}
                    glow={materials.lamp}
                />
            ))}
        </group>
    );
}

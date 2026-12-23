import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { BoxGeometry, type Group, type Material, type Mesh } from 'three';
import { Batch, createRandom } from '../engine/batch';
import type { Materials } from '../engine/materials';
import { C } from '../engine/palette';
import type { TownState } from '../engine/town';
import { hiddenSides, OUT, tooClose, type Room } from '../engine/walk';
import { signFamily } from '../fonts';
import { toZones, type Zone as ZoneGeometry } from '../kit/assemble';
import { alleyMap, seenFromCafe } from '../maps/alley';
import { cafe, cafeMap } from '../maps/cafe';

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

/** Past the camera, and higher than it can see. */
const FAR = OUT + 0.2;
const HIGH = 24;

/**
 * Ink around a room, for when you look in through a wall. The window still shows the alley,
 * so one part goes with the front wall and another takes its place.
 */
function buildDark({ x0, x1, z0, z1, top }: Room) {
    const [x, w] = [(x0 + x1) / 2, x1 - x0 + FAR * 2];
    /** Boxes by their size and the middle of their lower side. Flat, so nothing needs cutting up. */
    const dark = (...boxes: number[][]) => {
        const batch = new Batch(createRandom(1), { bend: false });
        for (const [w, h, d, x, y, z] of boxes)
            batch.add(new BoxGeometry(w, h, d), C.ink, {
                pos: [x, y + h / 2, z],
            });
        return batch.build();
    };
    /** The ground, and a wall at both ends of it. */
    const sides = (from: number, to: number) => {
        const [z, d] = [(from + to) / 2, to - from];
        return [
            [w, 0.04, d, x, 0, z],
            [0.1, HIGH, d, x0 - FAR, 0, z],
            [0.1, HIGH, d, x1 + FAR, 0, z],
        ];
    };
    return {
        always: dark(...sides(z0 - FAR, z1), [w, HIGH, 0.1, x, 0, z0 - FAR]),
        withFront: dark(
            [FAR, HIGH, 0.1, x0 - FAR / 2, 0, z1 + 0.05],
            [FAR, HIGH, 0.1, x1 + FAR / 2, 0, z1 + 0.05],
            [w, HIGH, 0.1, x, top + 0.2, z1 + 0.05],
        ),
        withoutFront: dark(...sides(z1, z1 + FAR), [
            w,
            HIGH,
            0.1,
            x,
            0,
            z1 + FAR,
        ]),
    };
}

/** After the player too. */
export function Cafe({ town }: { town: TownState }) {
    const { materials } = town;
    const [zones] = useState(() => toZones(cafeMap, signFamily));
    const [dark] = useState(() => buildDark(cafe.room!));
    const all = useRef<Group>(null);
    const withFront = useRef<Mesh>(null);
    const withoutFront = useRef<Mesh>(null);
    useFrame(({ camera }) => {
        if (!all.current || !withFront.current || !withoutFront.current) return;
        const { room } = town.place;
        all.current.visible = !!room;
        if (!room) return;
        const hidden = hiddenSides(room, camera.position);
        zones.forEach(({ side, lamp }, i) => {
            const away = side
                ? hidden[side]
                : !!lamp && tooClose(lamp, camera.position);
            clear(all.current!.children[i], away, materials);
        });
        withFront.current.visible = !hidden.front;
        withoutFront.current.visible = hidden.front;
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
            <mesh geometry={dark.always} material={materials.dark} />
            <mesh
                ref={withFront}
                geometry={dark.withFront}
                material={materials.dark}
            />
            <mesh
                ref={withoutFront}
                geometry={dark.withoutFront}
                material={materials.dark}
            />
        </group>
    );
}

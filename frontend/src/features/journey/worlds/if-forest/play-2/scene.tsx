/** What moves in chapter 2: the people, Colonel, four dreams, and the three things. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { BufferGeometry, Group, Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { buildKey } from '../place/bodies';
import { Folk } from '../place/folk';
import { Forms } from '../place/forms';
import {
    BUCKET,
    GATEWAY,
    HIVE_ROW,
    ISLET,
    JAR,
    POND,
    ROOF_LAMP,
    BACK_GATE,
} from '../place/spots';
import * as things from '../place/things';
import { Water } from '../place/water';
import type { GardenRun } from './run';
import type { GiftId, WisherId } from './talk';

type Props = { street: StreetState<GardenRun> };

/** Hangs or lies there until you have it, and shines a little so you find it. */
function Thing({
    street,
    shape,
    at: [x, y, z],
    there,
    size = 1,
}: Props & {
    shape: BufferGeometry;
    at: readonly [number, number, number];
    there: () => boolean;
    size?: number;
}) {
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!group.current) return;
        group.current.visible = there();
        const time = street.calm ? 0 : clock.elapsedTime;
        group.current.rotation.y = Math.sin(time * 1.2 + x) * 0.35;
        group.current.position.y = y + Math.abs(Math.sin(time * 2 + z)) * 0.06;
    });
    return (
        <group ref={group} position={[x, y, z]} scale={size}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

const GIFT_SHAPES: Record<GiftId, () => BufferGeometry> = {
    torch: things.buildTorch,
    glasses: things.buildGlasses,
    fan: things.buildFan,
    map: things.buildMap,
};
const TAKEN: Record<GiftId, WisherId | undefined> = {
    torch: 'pip',
    glasses: 'bay',
    map: 'duy',
    fan: undefined,
};
function Gifts({ street }: Props) {
    const [shapes] = useState(() =>
        (Object.keys(GIFT_SHAPES) as GiftId[]).map(
            (id) => [id, GIFT_SHAPES[id]()] as const,
        ),
    );
    return shapes.map(([id, shape], i) => (
        <Thing
            key={id}
            street={street}
            shape={shape}
            at={[23.1 + i * 0.6, 0.72, -19.1]}
            there={() => {
                const who = TAKEN[id];
                return !who || !street.run.game.gifts.includes(who);
            }}
            size={1.25}
        />
    ));
}

/** A leaf of bamboo that turns when it may. */
function Gate({
    street,
    x,
    z,
    open,
}: Props & { x: number; z: number; open: () => boolean }) {
    const leaf = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            for (let i = 0; i < 7; i++)
                b.cyl(
                    0.06,
                    0.06,
                    1.35 + (i % 2) * 0.1,
                    i % 2 ? '#b9c46a' : '#a5b35a',
                    0.16 + i * 0.29,
                    0.05,
                    0,
                    { sides: 7 },
                );
            for (const y of [0.3, 1.05])
                b.box(2, 0.08, 0.1, '#8f9a48', 1.03, y, 0);
        }),
    );
    useFrame((_, dt) => {
        if (!leaf.current) return;
        const to = open() ? 1.9 : 0;
        leaf.current.rotation.y +=
            (to - leaf.current.rotation.y) * ease(street.calm ? 99 : 3, dt);
    });
    return (
        <group ref={leaf} position={[x - 1.05, 0, z]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

/** Angry ones come after you. */
function Bees({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const [shape] = useState(() =>
        make((b) => {
            b.add(ball(0.06, 10), '#fbd452', { scale: [1, 0.9, 1.4] });
            b.cyl(0.058, 0.058, 0.025, '#351d2d', 0, -0.012, 0, {
                rot: [Math.PI / 2, 0, 0],
            });
            for (const side of [-1, 1])
                b.add(ball(0.04, 8), '#eaf6ff', {
                    pos: [side * 0.05, 0.06, 0],
                    scale: [1.1, 0.3, 0.8],
                });
        }),
    );
    useFrame(({ clock }) => {
        const time = street.calm ? 1 : clock.elapsedTime;
        all.current.forEach((bee, i) => {
            const a = time * (1.1 + (i % 4) * 0.2) + i * 1.4;
            const x = HIVE_ROW.x0 + 0.8 + (i % 4) * 1.6;
            bee?.position.set(
                x + Math.sin(a) * 0.7,
                1.1 + Math.sin(a * 1.7) * 0.35,
                HIVE_ROW.z - 0.6 + Math.cos(a) * 1.3,
            );
            if (bee) bee.rotation.y = a + Math.PI / 2;
        });
    });
    return Array.from({ length: 10 }, (_, i) => (
        <mesh
            key={i}
            ref={(bee) => {
                all.current[i] = bee;
            }}
            geometry={shape}
            material={street.materials.cloth}
        />
    ));
}

/** Around his neck, until it is yours. */
function Key({ street }: Props) {
    const key = useRef<Group>(null);
    const [shape] = useState(buildKey);
    useFrame(() => {
        if (!key.current) return;
        const { colonel, game, you } = street.run;
        const { x, z, face } = colonel.body;
        if (game.key) {
            key.current.position.set(you.x, you.y + 1.45, you.z);
            key.current.visible = !game.end;
            return;
        }
        key.current.position.set(
            x + Math.sin(face) * 0.42,
            0.66,
            z + Math.cos(face) * 0.42,
        );
        key.current.rotation.y = face;
    });
    return (
        <group ref={key} scale={1.5}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

/** Where your place in line is. */
function Slot({ street }: Props) {
    const ring = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                b.box(
                    0.16,
                    0.012,
                    0.07,
                    '#fbd452',
                    Math.sin(a) * 0.46,
                    0,
                    Math.cos(a) * 0.46,
                    { rot: [0, a, 0] },
                );
            }
        }),
    );
    useFrame(({ clock }) => {
        if (!ring.current) return;
        const { dream, colonel } = street.run;
        ring.current.visible = dream?.id === 'key';
        const { x, z } = colonel.slot;
        ring.current.position.set(x, 0.05, z);
        ring.current.rotation.y = street.calm ? 0 : clock.elapsedTime;
    });
    return (
        <group ref={ring}>
            <mesh
                geometry={shape}
                material={street.materials.bright}
                layers={1}
            />
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const plain = street as never;
    const { people } = run;
    const [shapes] = useState(() => ({
        lantern: things.buildLantern(),
        rope: things.buildRope(),
        jar: things.buildJar(),
        bucket: things.buildBucket(),
    }));
    const has = (id: 'lantern' | 'rope' | 'honey') =>
        run.game.items.includes(id);
    return (
        <>
            <Folk
                street={plain}
                who="bay"
                at={() => people.bay}
                mood={() =>
                    run.ending
                        ? 'laugh'
                        : run.game.gifts.includes('bay')
                          ? 'confused'
                          : 'calm'
                }
            />
            <Folk
                street={plain}
                who="pip"
                at={() => people.pip}
                mood={() => (run.hand.note?.right === false ? 'sad' : 'smirk')}
            />
            <Folk
                street={plain}
                who="duy"
                at={() => (run.ending ? undefined : people.duy)}
                mood={() =>
                    run.game.gifts.includes('duy') ? 'happy' : 'tired'
                }
            />
            <Folk
                street={plain}
                who="colonel"
                at={() => run.colonel.body}
                looks={false}
                mood={() => {
                    const { phase } = run.colonel;
                    if (run.game.key) return 'shy';
                    return phase === 'warn' || phase === 'looks'
                        ? 'wary'
                        : 'proud';
                }}
            />
            <Key street={street} />
            <Slot street={street} />
            <Forms street={plain} now={() => run.form} />
            <Gifts street={street} />
            <Thing
                street={street}
                shape={shapes.lantern}
                at={[ROOF_LAMP.x, ROOF_LAMP.y, ROOF_LAMP.z]}
                there={() => !has('lantern')}
                size={1.3}
            />
            <Thing
                street={street}
                shape={shapes.rope}
                at={[ISLET.x, 0.04, ISLET.z]}
                there={() => !has('rope')}
                size={1.4}
            />
            <Thing
                street={street}
                shape={shapes.jar}
                at={[JAR.x, 0.04, JAR.z]}
                there={() => !has('honey')}
                size={1.4}
            />
            <Thing
                street={street}
                shape={shapes.bucket}
                at={[BUCKET.x, 0, BUCKET.z]}
                there={() => true}
                size={1.2}
            />
            <Gate
                street={street}
                x={24}
                z={GATEWAY[2] + 0.2}
                open={() => run.game.gifts.length === 3}
            />
            <Gate
                street={street}
                x={BACK_GATE.x}
                z={BACK_GATE.z - 0.3}
                open={() => run.ending}
            />
            <Bees street={street} />
            <Water street={plain} area={POND} level={() => -0.34} />
        </>
    );
}

/** What happens on the boards: signs, the lamp you push, what falls, and the curtain. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    CircleGeometry,
    MeshBasicMaterial,
    type BufferGeometry,
    type Group,
    type Mesh,
} from 'three';
import { ease } from '@/features/town/engine/player';
import { SUSPECTS } from '../../../data/types';
import { Picture } from '../../components/picture';
import type { StreetState } from '../../engine/state';
import {
    BEAM,
    LIT_Z,
    PEOPLE,
    PUPPETS,
    RAIL,
    ropeOf,
    SIGNS,
    STANDS,
    UP,
} from '../data/map';
import { PROOFS } from '../data/talk';
import { buildFox, buildStage } from '../engine/models';
import { picturesOf } from '../engine/pictures';
import type { BossRun } from '../engine/run';
import { height, SHADOW, SIZE, type Kind } from '../logic/falls';
import { Beam } from './beam';

type Props = { street: StreetState<BossRun> };
type Parts = ReturnType<typeof buildStage>;

const OVER = 4.6;
/** Five signs on ropes. One of them swings at him. */
function Signs({ street, parts }: Props & { parts: Parts }) {
    const { run, calm } = street;
    const signs = useRef<(Group | null)[]>([]);
    const ropes = useRef<(Group | null)[]>([]);
    const shake = useRef<number[]>([]);
    const known = useRef(0);
    useFrame(({ clock }, dt) => {
        const { duel, game } = run;
        if (game.pulled.length !== known.current) {
            known.current = game.pulled.length;
            const last = game.pulled.at(-1);
            if (last !== undefined) shake.current[last] = 0.8;
        }
        const first =
            game.stage === 'duel' &&
            ((game.round === 1 && duel.phase !== 'welcome') || !!duel.hit);
        SIGNS.forEach(({ x, y, z }, i) => {
            const sign = signs.current[i];
            const rope = ropes.current[i];
            if (!sign || !rope) return;
            const down = first && (duel.isDown(i) || duel.hit?.part === i);
            const to = down ? 0 : OVER;
            const k = calm ? 1 : ease(down ? 6 : 3, dt);
            const lift = sign.position.y - y + (to - (sign.position.y - y)) * k;
            const left = (shake.current[i] = Math.max(
                0,
                (shake.current[i] ?? 0) - dt,
            ));
            const reads = duel.part === i && !calm;
            sign.position.set(x, y + lift, z);
            sign.rotation.set(
                reads ? Math.sin(clock.elapsedTime * 8) * 0.03 : 0,
                0,
                calm ? 0 : Math.sin(left * 34) * left * 0.12,
            );
            if (duel.hit?.part === i) {
                // Once around, and right into him
                const at = Math.min(1, duel.hit.time / 0.75);
                const go = Math.max(0, (at - 0.45) / 0.55);
                sign.rotation.y = calm
                    ? 0
                    : Math.min(1, at / 0.45) * Math.PI * 2;
                sign.position.x += (BEAM.x - x) * go * go;
                sign.position.y = y + (BEAM.y + 0.5 - y) * go * go;
                sign.visible = duel.hit.time < 1.1;
            } else sign.visible = lift < OVER - 0.3;
            const { x: rx, y: ry, z: rz } = ropeOf(i);
            const pulled = game.pulled.includes(i);
            rope.visible = sign.visible && !pulled && !duel.hit;
            rope.position.set(rx, ry + lift, rz);
            rope.rotation.z = calm
                ? 0
                : Math.sin(clock.elapsedTime * 2 + i) * 0.06;
        });
    });
    return SIGNS.map(({ x, y, z }, i) => (
        <group key={x}>
            <group
                ref={(sign) => {
                    signs.current[i] = sign;
                }}
                position={[x, y + OVER, z]}
            >
                <mesh geometry={parts.sign} material={street.materials.cloth} />
            </group>
            <group
                ref={(rope) => {
                    ropes.current[i] = rope;
                }}
                visible={false}
            >
                <mesh geometry={parts.rope} material={street.materials.cloth} />
            </group>
        </group>
    ));
}

/** Who stands in the light, and what you throw in. */
function Proofs({ street, parts }: Props & { parts: Parts }) {
    const { run, calm } = street;
    const { cloth } = street.materials;
    const all = useRef<Group>(null);
    const lamp = useRef<Group>(null);
    const spot = useRef<Group>(null);
    const things = useRef<Partial<Record<string, Group | null>>>({});
    const pictures = picturesOf(street);
    const [disc] = useState(() => ({
        shape: new CircleGeometry(0.95, 36),
        paint: new MeshBasicMaterial({
            color: '#ffe08a',
            transparent: true,
            opacity: 0.6,
            depthWrite: false,
        }),
    }));
    useEffect(
        () =>
            street.onDispose(() => {
                disc.shape.dispose();
                disc.paint.dispose();
            }),
        [street, disc],
    );
    useFrame(({ clock }) => {
        const { duel, game, culprit } = run;
        const on = game.stage === 'duel' && game.round === 2;
        if (all.current) all.current.visible = on;
        if (!on) return;
        lamp.current?.position.set(duel.lamp, UP, RAIL.z);
        spot.current?.position.set(duel.lamp, UP, LIT_Z);
        const time = calm ? 0 : clock.elapsedTime;
        PROOFS.forEach((id, i) => {
            const thing = things.current[id];
            if (!thing) return;
            const shown = game.shown.indexOf(id);
            const { x, y, z } = STANDS[id];
            thing.visible = duel.holding !== id;
            // What is proved hangs next to the one who did it.
            if (shown >= 0)
                thing.position.set(
                    PEOPLE[culprit].x + (shown ? 0.62 : -0.62),
                    UP + 1.1,
                    PEOPLE[culprit].z + 0.2,
                );
            else
                thing.position.set(
                    x,
                    y + 0.1 + Math.sin(time * 2 + i) * 0.05,
                    z,
                );
        });
    });
    return (
        <group ref={all} visible={false}>
            <group ref={lamp} scale={1.25}>
                <mesh geometry={parts.lamp} material={cloth} />
            </group>
            <group ref={spot}>
                <mesh
                    geometry={disc.shape}
                    material={disc.paint}
                    layers={1}
                    position-y={0.03}
                    rotation-x={-Math.PI / 2}
                />
                <Beam
                    street={street}
                    from={[0, 1.08, RAIL.z - LIT_Z - 0.3]}
                    r={0.95}
                    y={0.04}
                    power={0.34}
                />
            </group>
            {PROOFS.map((id) => (
                <group key={id}>
                    <mesh
                        geometry={parts.stand}
                        material={cloth}
                        position={[STANDS[id].x, UP, STANDS[id].z]}
                    />
                    <group
                        ref={(thing) => {
                            things.current[id] = thing;
                        }}
                        rotation-x={-0.25}
                    >
                        <Picture of={pictures[id]} />
                    </group>
                </group>
            ))}
        </group>
    );
}

/** Enough for the worst of the storm. */
const MOST = 5;
const KINDS = ['bag', 'cloud', 'moon'] as const;
function Falls({ street, parts }: Props & { parts: Parts }) {
    const { run } = street;
    const slots = useRef<(Group | null)[]>([]);
    const shades = useRef<(Mesh | null)[]>([]);
    const [shade] = useState(() => ({
        shape: new CircleGeometry(1, 30),
        paint: new MeshBasicMaterial({
            color: '#1a0c26',
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
        }),
    }));
    useEffect(
        () =>
            street.onDispose(() => {
                shade.shape.dispose();
                shade.paint.dispose();
            }),
        [street, shade],
    );
    useFrame(() => {
        const list = run.game.stage === 'duel' ? run.duel.falls.list : [];
        for (let i = 0; i < MOST; i++) {
            const slot = slots.current[i];
            const disc = shades.current[i];
            const fall = list.find(({ n }) => n % MOST === i);
            if (slot) slot.visible = !!fall && fall.time > SHADOW;
            if (disc) disc.visible = !!fall;
            if (!fall || !slot || !disc) continue;
            const { x, z, time, kind } = fall;
            slot.position.set(x, UP + height(fall) * 9, z);
            for (const child of slot.children)
                child.visible = child.name === kind;
            disc.position.set(x, UP + 0.028, z);
            disc.scale.setScalar(
                SIZE[kind] * (0.35 + 0.65 * Math.min(1, time / SHADOW)),
            );
        }
    });
    const shapes: Record<Kind, BufferGeometry> = parts;
    return Array.from({ length: MOST }, (_, i) => (
        <group key={i}>
            <group
                ref={(slot) => {
                    slots.current[i] = slot;
                }}
                visible={false}
            >
                {KINDS.map((kind) => (
                    <mesh
                        key={kind}
                        name={kind}
                        geometry={shapes[kind]}
                        material={street.materials.cloth}
                    />
                ))}
            </group>
            <mesh
                ref={(disc) => {
                    shades.current[i] = disc;
                }}
                geometry={shade.shape}
                material={shade.paint}
                rotation-x={-Math.PI / 2}
                layers={1}
                visible={false}
            />
        </group>
    ));
}

/** Stars around your head. */
function Dizzy({ street, parts }: Props & { parts: Parts }) {
    const root = useRef<Group>(null);
    useFrame(({ clock }) => {
        const { duel, you, game } = street.run;
        if (!root.current) return;
        root.current.visible = game.stage === 'duel' && duel.falls.dizzy > 0;
        root.current.position.set(you.x, you.y + 1.25, you.z);
        root.current.rotation.y = street.calm ? 0 : clock.elapsedTime * 5;
    });
    return (
        <group ref={root} visible={false}>
            {[0, 1, 2, 3].map((i) => (
                <mesh
                    key={i}
                    geometry={parts.star}
                    material={street.materials.bright}
                    position={[
                        Math.sin((i * Math.PI) / 2) * 0.42,
                        (i % 2) * 0.08,
                        Math.cos((i * Math.PI) / 2) * 0.42,
                    ]}
                    rotation-y={(i * Math.PI) / 2}
                />
            ))}
        </group>
    );
}

/** His last trick in every blind alley. */
function Puppet({ street, parts }: Props & { parts: Parts }) {
    const [fox] = useState(buildFox);
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const coil = useRef<Mesh>(null);
    useFrame(() => {
        const { puppet } = street.run.chase;
        const at = puppet && PUPPETS[puppet.way];
        if (!root.current || !head.current || !coil.current) return;
        root.current.visible = !!at;
        if (!at || !puppet) return;
        root.current.position.set(at.x, 0, at.z);
        root.current.rotation.y = at.face;
        const { time } = puppet;
        const up = street.calm
            ? 1
            : 1 - Math.exp(-time * 3.2) * Math.cos(time * 13);
        coil.current.scale.y = Math.max(0.05, up);
        head.current.position.y = 0.55 + up * 0.72;
        head.current.rotation.z = street.calm
            ? 0
            : Math.sin(time * 9) * Math.exp(-time) * 0.5;
    });
    const { cloth } = street.materials;
    return (
        <group ref={root} visible={false}>
            <mesh geometry={parts.spring} material={cloth} />
            <mesh
                ref={coil}
                geometry={parts.coil}
                material={cloth}
                position-y={0.52}
            />
            <group ref={head}>
                <mesh geometry={fox.head} material={cloth} />
                <mesh geometry={fox.faces.laugh} material={cloth} />
            </group>
        </group>
    );
}

/** Two halves. Open, they hang in folds at the sides. */
const OPEN = 0.07;
function Curtain({ street, parts }: Props & { parts: Parts }) {
    const halves = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        const { duel, finale, game } = street.run;
        const shut =
            game.stage === 'duel'
                ? duel.curtain
                : game.stage === 'party'
                  ? finale.curtain
                  : 0;
        const k = shut * shut * (3 - 2 * shut);
        halves.current.forEach((half, i) => {
            if (half) half.scale.x = (i ? -1 : 1) * (OPEN + (1 - OPEN) * k);
        });
    });
    return [24.1, 39.9].map((x, i) => (
        <mesh
            key={x}
            ref={(half) => {
                halves.current[i] = half;
            }}
            geometry={parts.curtain}
            material={street.materials.toon}
            position={[x, UP, 4.15]}
        />
    ));
}

export function Stage({ street }: Props) {
    const [parts] = useState(buildStage);
    useEffect(
        () =>
            street.onDispose(() =>
                Object.values(parts).forEach((part) => part.dispose()),
            ),
        [street, parts],
    );
    const { run } = street;
    return (
        <>
            {SUSPECTS.map((who) => (
                <group key={who} position={[PEOPLE[who].x, 0, PEOPLE[who].z]}>
                    <Beam
                        street={street}
                        from={[0, 7.5, 1]}
                        r={0.85}
                        y={UP + 0.03}
                        power={0.24}
                        on={() =>
                            run.game.stage === 'duel' && run.game.round !== 2
                        }
                    />
                </group>
            ))}
            <group position={[BEAM.x, 0, BEAM.z]}>
                <Beam
                    street={street}
                    from={[0, 10.5, 2]}
                    r={1.15}
                    y={BEAM.y - 0.6}
                    color="#ffb0c8"
                    power={0.26}
                    on={() => run.game.stage === 'duel'}
                />
            </group>
            <Signs street={street} parts={parts} />
            <Proofs street={street} parts={parts} />
            <Falls street={street} parts={parts} />
            <Dizzy street={street} parts={parts} />
            <Puppet street={street} parts={parts} />
            <Curtain street={street} parts={parts} />
        </>
    );
}

/** What Bu holds up: a proof, or what there is to say. */
export function Held({ street }: Props) {
    const { run } = street;
    const pictures = picturesOf(street);
    const things = useRef<Partial<Record<string, Group | null>>>({});
    useFrame(() => {
        const { duel, asking, game } = run;
        const held =
            game.stage === 'duel' && duel.holding
                ? duel.holding
                : asking === 'clear'
                  ? 'note'
                  : asking === 'tell'
                    ? 'camera'
                    : undefined;
        for (const id of PROOFS) {
            const thing = things.current[id];
            if (thing) thing.visible = id === held;
        }
    });
    return PROOFS.map((id) => (
        <group
            key={id}
            ref={(thing) => {
                things.current[id] = thing;
            }}
            scale={0.7}
        >
            <Picture of={pictures[id]} />
        </group>
    ));
}

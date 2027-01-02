/** Ms. Ngan, Khang, Thu and Mr. Ba after their portraits, and everybody else in town. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState, type ReactNode } from 'react';
import {
    CapsuleGeometry,
    MathUtils,
    MeshToonMaterial,
    TorusGeometry,
    type Group,
    type Material,
    type Mesh,
} from 'three';
import { Disc } from '@/features/town/components/disc';
import type { Batch } from '@/features/town/engine/batch';
import {
    buildBody,
    HIP,
    SHOULDER,
    type Look,
} from '@/features/town/engine/body';
import { C } from '@/features/town/engine/palette';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';
import { angle, away, wrap } from '../../../street/logic/spot';

export type Friend = 'ngan' | 'khang' | 'thu' | 'ba';
export type Mood = 'calm' | 'happy' | 'worried' | 'surprised';
/** What the arms do. Legs follow the feet. */
export type Act =
    'stand' | 'talk' | 'wave' | 'carry' | 'hold' | 'push' | 'cheer' | 'sit';

const WINE = '#8c2f4b';
const SKIN = '#f3c19d';
const LOOKS: Record<Friend, Look> = {
    ngan: {
        top: WINE,
        collar: '#fff4e6',
        legs: '#4a3156',
        shoes: INK,
        skin: '#f5cba9',
        hair: '#3a2230',
        curls: true,
    },
    khang: {
        top: '#f4efe8',
        collar: '#d9c29a',
        legs: '#4a3156',
        shoes: '#fff4e6',
        skin: SKIN,
        hair: '#2b1c26',
        short: true,
    },
    thu: {
        top: '#f7e3a1',
        collar: '#fff4e6',
        legs: '#8c3f4b',
        shoes: '#fff4e6',
        skin: '#f5cba9',
        hair: '#3a2230',
        short: true,
    },
    ba: {
        top: '#8c2f3b',
        collar: '#fff4e6',
        legs: '#7a3040',
        shoes: INK,
        skin: '#eab48c',
        hair: '#5a4a52',
        short: true,
    },
};
const TALL: Record<Friend, number> = {
    ngan: 1.2,
    khang: 1.18,
    thu: 1.1,
    ba: 1.24,
};

type Extra = {
    head?: (b: Batch) => void;
    torso?: (b: Batch) => void;
    /** In the right hand, which hangs at y -0.3. */
    hand?: (b: Batch) => void;
};
const EXTRAS: Record<Friend, Extra> = {
    ngan: {
        torso(b) {
            b.add(new TorusGeometry(0.15, 0.028, 6, 18), INK, {
                pos: [0, 0.86, 0.02],
                rot: [Math.PI / 2 - 0.3, 0, 0],
            });
            for (const side of [-1, 1])
                b.cyl(0.07, 0.07, 0.06, C.pink, side * 0.13, 0.76, 0.12, {
                    rot: [Math.PI / 2, 0, 0],
                });
            b.box(0.1, 0.28, 0.02, '#fff4e6', 0, 0.5, 0.2, {
                rot: [-0.14, 0, 0],
            });
        },
        hand(b) {
            b.box(0.24, 0.3, 0.02, '#fffaf0', 0, -0.42, 0.1, {
                rot: [0.5, 0, 0],
            });
        },
    },
    khang: {
        head(b) {
            b.cyl(0.24, 0.29, 0.14, C.teal, 0, 0.33, -0.03);
            b.box(0.34, 0.03, 0.22, C.teal, 0, 0.33, 0.26);
        },
        torso(b) {
            for (const y of [0.5, 0.58, 0.66, 0.74])
                b.cyl(
                    0.188 - (y - 0.5) * 0.16,
                    0.196 - (y - 0.5) * 0.16,
                    0.03,
                    INK,
                    0,
                    y,
                    0,
                    { sides: 16 },
                );
            for (const side of [-1, 1])
                b.box(0.1, 0.4, 0.34, '#d9c29a', side * 0.15, 0.42, 0, {
                    rot: [0, 0, side * 0.12],
                });
            for (const r of [0.19, 0.24])
                b.add(new TorusGeometry(r, 0.035, 6, 20), '#f08a3c', {
                    pos: [0.14, 0.66, 0.02],
                    rot: [0.2, 1.2, 0],
                });
        },
    },
    thu: {
        head(b) {
            b.add(new CapsuleGeometry(0.08, 0.24, 4, 10), '#3a2230', {
                pos: [0, 0.24, -0.34],
                rot: [0.35, 0, 0],
            });
            b.add(ball(0.06, 10), C.pink, { pos: [0, 0.38, -0.28] });
            for (const [x, y, z, r] of [
                [-0.17, 0.33, 0.15, 0.09],
                [-0.03, 0.37, 0.19, 0.09],
                [0.12, 0.35, 0.17, 0.085],
                [0.23, 0.22, 0.06, 0.06],
                [-0.24, 0.2, 0.06, 0.06],
            ])
                b.blob(r, '#3a2230', x, y, z, { facets: 1 });
        },
        hand(b) {
            b.box(0.22, 0.05, 0.28, '#c8324a', 0, -0.36, 0.08);
            b.box(0.2, 0.03, 0.26, WHITE, 0.015, -0.345, 0.085);
        },
    },
    ba: {
        head(b) {
            b.cyl(0.25, 0.25, 0.16, WHITE, 0, 0.36, -0.03);
            for (const [x, z] of [
                [-0.13, 0],
                [0.13, 0],
                [0, 0.1],
                [0, -0.14],
            ])
                b.add(ball(0.17, 12), WHITE, { pos: [x, 0.6, z - 0.03] });
            for (const side of [-1, 1])
                b.add(new CapsuleGeometry(0.03, 0.08, 4, 8), '#4a3a42', {
                    pos: [side * 0.055, 0.115, 0.25],
                    rot: [0, 0, side * 1.25],
                });
        },
        torso(b) {
            b.box(0.3, 0.52, 0.03, WHITE, 0, 0.24, 0.2, { rot: [-0.14, 0, 0] });
            b.cyl(0.215, 0.225, 0.04, WHITE, 0, 0.44, 0, { sides: 16 });
        },
    },
};

/** Brows and a mouth over the plain face of the town. */
const buildMoods = (): Record<Mood, ReturnType<typeof make>> => {
    const face = (mood: Mood) =>
        make((b) => {
            const tilt = {
                calm: 0.05,
                happy: 0.15,
                worried: 0.5,
                surprised: 0,
            }[mood];
            for (const side of [-1, 1])
                b.box(
                    0.085,
                    0.02,
                    0.02,
                    '#3a2230',
                    side * 0.09,
                    mood === 'surprised' ? 0.285 : 0.262,
                    0.225,
                    { rot: [0, side * 0.35, side * -tilt] },
                );
            if (mood === 'happy' || mood === 'calm')
                b.add(
                    new TorusGeometry(
                        mood === 'happy' ? 0.05 : 0.034,
                        0.011,
                        5,
                        12,
                        Math.PI,
                    ),
                    INK,
                    { pos: [0, 0.1, 0.232], rot: [0.2, 0, Math.PI] },
                );
            if (mood === 'worried')
                b.add(new TorusGeometry(0.04, 0.011, 5, 12, Math.PI), INK, {
                    pos: [0, 0.06, 0.226],
                });
            if (mood === 'surprised')
                b.add(ball(0.034, 10), INK, {
                    pos: [0, 0.075, 0.226],
                    scale: [0.8, 1.25, 0.4],
                });
        });
    return {
        calm: face('calm'),
        happy: face('happy'),
        worried: face('worried'),
        surprised: face('surprised'),
    };
};

/** People who are not here yet: you see through them, and the ink holds them together. */
const ghosts = new WeakMap<object, MeshToonMaterial>();
export function ghostOf(street: StreetState): Material {
    const old = ghosts.get(street);
    if (old) return old;
    const made = new MeshToonMaterial({
        vertexColors: true,
        gradientMap: street.materials.ramp,
        emissive: '#bfe9ff',
        emissiveIntensity: 0.07,
        transparent: true,
        opacity: 0.62,
    });
    ghosts.set(street, made);
    street.onDispose(() => made.dispose());
    return made;
}

type FigureProps = {
    street: StreetState;
    look: Look;
    extra?: Extra;
    tall?: number;
    /** Tells the speech bubbles where the head is. */
    who?: Friend;
    /** Read in every frame. Nothing: they are not there. */
    at: () => Person | undefined;
    act?: () => Act;
    mood?: () => Mood;
    ghost?: boolean;
    /** Carried in front, or held up. */
    children?: ReactNode;
};
const ARMS: Record<Act, readonly [x: number, z: number]> = {
    stand: [0, 0.14],
    talk: [-0.7, 0.3],
    wave: [0, 2.6],
    carry: [-1.25, -0.1],
    hold: [-1.1, 0],
    push: [-1.35, 0.05],
    cheer: [0, 2.7],
    sit: [-0.5, 0.1],
};

export function Figure({
    street,
    look,
    extra,
    tall = 1.12,
    who,
    at,
    act = () => 'stand',
    mood = () => 'calm',
    ghost,
    children,
}: FigureProps) {
    const [parts] = useState(() => buildBody(look));
    const [more] = useState(() => ({
        head: extra?.head && make(extra.head),
        torso: extra?.torso && make(extra.torso),
        hand: extra?.hand && make(extra.hand),
    }));
    const [faces] = useState(buildMoods);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Group | null)[]>([]);
    const moods = useRef<Partial<Record<Mood, Mesh | null>>>({});
    useFrame(({ clock }, dt) => {
        if (!root.current || !rig.current || !head.current) return;
        const person = at();
        root.current.visible = !!person;
        if (shadow.current) shadow.current.visible = !!person && !ghost;
        if (!person) {
            const last = who && street.heads.get(who);
            if (who && last) street.setHead(who, { ...last, seen: false });
            return;
        }
        const { x, y, z, air, face, stride, pace, run } = person;
        const time = street.calm ? 0 : clock.elapsedTime;
        const does = act();
        const sits = does === 'sit';
        root.current.position.set(x, y + air + 0.01 - (sits ? 0.06 : 0), z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.035, z);
        if (who)
            street.setHead(who, {
                x,
                y: y + air + (SHOULDER + 0.22) * tall,
                z,
                seen: true,
            });
        rig.current.position.y = Math.abs(Math.cos(stride)) * 0.05 * pace;
        rig.current.rotation.x = run ? pace * 0.2 : 0;
        rig.current.scale.y = 1 + Math.sin(time * 2 + x) * 0.011;
        const swing = Math.sin(stride) * pace * (run ? 1 : 0.6);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(
                sits ? -1.45 : air ? 0.6 - i * 1.2 : i ? -swing : swing,
                0,
                0,
            ),
        );
        const talks = !ghost && !!who && street.speaks(who);
        const now = talks && does === 'stand' ? 'talk' : does;
        const [ax, az] = ARMS[now];
        arms.current.forEach((arm, i) => {
            if (!arm) return;
            const side = i ? 1 : -1;
            const free = now === 'stand' || (now === 'wave' && !i);
            const one = now === 'talk' && !i;
            const lively =
                now === 'wave' || now === 'cheer'
                    ? Math.sin(time * 9) * 0.3
                    : now === 'talk'
                      ? Math.sin(time * 5) * 0.18
                      : 0;
            const tx = free || one ? (i ? swing : -swing) * 0.9 : ax;
            const tz = free || one ? 0.14 : az + lively;
            const k = 1 - Math.exp(-12 * dt);
            arm.rotation.x = MathUtils.lerp(arm.rotation.x, tx, k);
            arm.rotation.z = MathUtils.lerp(arm.rotation.z, side * tz, k);
        });
        const feels = mood();
        for (const [name, mesh] of Object.entries(moods.current))
            if (mesh) mesh.visible = name === feels;
        const { you } = street.run.walk;
        const near = !ghost && away(you, person) < 4;
        const turn = wrap(angle(person, you) - face);
        head.current.rotation.set(
            -0.14 + (talks ? Math.sin(time * 9) * 0.05 : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                near ? MathUtils.clamp(turn, -0.9, 0.9) : 0,
                0.12,
            ),
            0,
        );
    });
    // Without light of their own, or dark hair would look grey.
    const cloth = ghost ? ghostOf(street) : street.materials.toon;
    return (
        <>
            <group ref={root} scale={tall} visible={false}>
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={side}
                        ref={(mesh) => {
                            legs.current[i] = mesh;
                        }}
                        geometry={parts.leg}
                        material={cloth}
                        position={[side * 0.09, HIP, 0]}
                    />
                ))}
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    {more.torso && (
                        <mesh geometry={more.torso} material={cloth} />
                    )}
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(group) => {
                                arms.current[i] = group;
                            }}
                            position={[side * 0.2, SHOULDER - 0.04, 0]}
                        >
                            <mesh geometry={parts.arm} material={cloth} />
                            {side > 0 && more.hand && (
                                <mesh geometry={more.hand} material={cloth} />
                            )}
                        </group>
                    ))}
                    <group ref={head} position-y={SHOULDER}>
                        <mesh geometry={parts.head} material={cloth} />
                        {more.head && (
                            <mesh geometry={more.head} material={cloth} />
                        )}
                        {(Object.keys(faces) as Mood[]).map((name) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    moods.current[name] = mesh;
                                }}
                                geometry={faces[name]}
                                material={cloth}
                            />
                        ))}
                    </group>
                    {children}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}

/** One of the four. Draw each of them once; as a ghost as often as you like. */
export const FriendFigure = ({
    who,
    ...rest
}: Omit<FigureProps, 'look' | 'extra' | 'tall' | 'who'> & { who: Friend }) => (
    <Figure
        {...rest}
        who={rest.ghost ? undefined : who}
        look={LOOKS[who]}
        extra={EXTRAS[who]}
        tall={TALL[who]}
    />
);

const UNIFORM = { top: WHITE, collar: C.pink, legs: C.blue, shoes: INK };
/** Children on the way to school, and people of the town. */
export const KIDS: readonly Look[] = [
    { ...UNIFORM, skin: SKIN, hair: '#2b1c26', bag: true, few: true },
    {
        ...UNIFORM,
        skin: '#f5cba9',
        hair: '#5b3a2e',
        bag: true,
        short: true,
        few: true,
    },
    {
        ...UNIFORM,
        skin: '#e0a67f',
        hair: '#3a2230',
        bag: true,
        short: true,
        few: true,
    },
];
export const TOWN: readonly Look[] = [
    {
        top: C.teal,
        collar: C.cream,
        legs: C.ink,
        shoes: C.paper,
        skin: SKIN,
        hair: C.wood,
        few: true,
    },
    {
        top: C.sun,
        collar: C.cream,
        legs: C.blue,
        shoes: C.pink,
        skin: '#e0a67f',
        hair: C.ink,
        short: true,
        few: true,
    },
    {
        top: C.leaf,
        collar: C.cream,
        legs: '#7a4a86',
        shoes: C.cream,
        skin: '#f5cba9',
        hair: C.ink,
        few: true,
    },
    {
        top: C.clay,
        collar: C.cream,
        legs: C.ink,
        shoes: C.paper,
        skin: SKIN,
        hair: '#e9e2ee',
        short: true,
        glasses: true,
        few: true,
    },
];

/** The square at noon, and tomorrow, which you see through. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { Bus, Hands, Thing } from '../../place/bits';
import {
    buildApple,
    buildCart,
    buildDial,
    buildEmblem,
    buildFlour,
    buildRope,
    buildTray,
} from '../../place/models';
import {
    Figure,
    FriendFigure,
    ghostOf,
    TOWN,
    type Act,
} from '../../place/people';
import { CLOCK } from '../../place/pieces';
import { AT, shops, signOf, type ShopId } from '../../place/town';
import { CART, FRONT, SHELF, SHOPS, TABLE, trayAt } from '../data/map';
import { TRAYS } from '../data/talk';
import type { SquareRun } from '../engine/run';
import { Next } from './tomorrow';
import { make } from '../../../../street/engine/models';
import { C } from '@/features/town/kit/draw';

type Props = { street: StreetState<SquareRun> };

/** Only the real ones, while you are in today. */
function People({ street }: Props) {
    const { run } = street;
    const { ba, thu, khang, guest } = run.people;
    const today = <T,>(who: T) => (run.tomorrow ? undefined : who);
    const baDoes = (): Act => {
        const { helped } = run.game;
        if (!helped.includes('apples'))
            return run.asking === 'apples' ? 'push' : 'stand';
        if (!helped.includes('box')) return 'carry';
        return run.game.stage === 'end' ? 'wave' : 'stand';
    };
    const [flour] = useState(buildFlour);
    return (
        <>
            <FriendFigure
                street={street}
                who="ba"
                at={() => today(ba)}
                act={baDoes}
                mood={() =>
                    run.game.stage === 'end'
                        ? 'happy'
                        : run.game.helped.includes('box')
                          ? 'calm'
                          : 'worried'
                }
            >
                <Thing
                    of={flour}
                    material={street.materials.cloth}
                    at={() =>
                        run.game.helped.includes('apples') &&
                        !run.game.helped.includes('box') && {
                            x: 0,
                            y: 0.42,
                            z: 0.44,
                        }
                    }
                />
            </FriendFigure>
            <FriendFigure
                street={street}
                who="thu"
                at={() => today(thu)}
                act={() => (run.hook ? 'stand' : 'hold')}
                mood={() =>
                    run.hook
                        ? 'surprised'
                        : run.game.helped.includes('thu')
                          ? 'calm'
                          : 'worried'
                }
            />
            <FriendFigure
                street={street}
                who="khang"
                at={() => today(khang)}
                mood={() => (run.game.met ? 'happy' : 'calm')}
            />
            <Figure
                street={street}
                look={TOWN[3]}
                at={() => today(guest)}
                act={() => (run.game.helped.includes('bus') ? 'stand' : 'hold')}
                mood={() =>
                    run.game.helped.includes('bus') ? 'happy' : 'calm'
                }
            />
        </>
    );
}

/** What each of them is ready for. */
const READY = [
    { look: TOWN[0], has: 'umbrella' },
    { look: TOWN[1], has: 'ring' },
    { look: TOWN[2], has: 'scarf' },
] as const;
function Others({ street }: Props) {
    const { run } = street;
    const [things] = useState(() => ({
        umbrella: make((b) => {
            b.cyl(0.03, 0.75, 0.32, C.pink, 0.2, 1.35, 0.1, { sides: 9 });
            b.cyl(0.015, 0.015, 1, C.ink, 0.2, 0.5, 0.1, { sides: 6 });
        }),
        ring: make((b) => {
            for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4;
                b.cyl(
                    0.1,
                    0.1,
                    0.27,
                    i % 2 ? C.red : C.paper,
                    Math.sin(a) * 0.3,
                    0.4,
                    Math.cos(a) * 0.3,
                    {
                        rot: [0, a, Math.PI / 2],
                        sides: 10,
                    },
                );
            }
        }),
        scarf: make((b) => {
            b.cyl(0.2, 0.22, 0.14, C.red, 0, 0.76, 0);
            b.box(0.12, 0.4, 0.06, C.red, 0.1, 0.42, 0.2);
            b.cyl(0.25, 0.29, 0.2, C.red, 0, 1.13, -0.03);
            b.blob(0.08, C.paper, 0, 1.38, -0.03, { facets: 1 });
        }),
    }));
    return READY.map(({ look, has }, i) => (
        <Figure
            key={has}
            street={street}
            look={look}
            at={() => (run.tomorrow ? undefined : run.people.others[i])}
            act={() => (has === 'umbrella' ? 'hold' : 'stand')}
        >
            <mesh geometry={things[has]} material={street.materials.cloth} />
        </Figure>
    ));
}

/** Tips over while nobody does anything about it. */
function Cart({ street }: Props) {
    const { run } = street;
    const [parts] = useState(buildCart);
    const [apple] = useState(buildApple);
    const root = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!root.current) return;
        const shakes = run.tip > 0.06 && !street.calm;
        root.current.rotation.z =
            -run.tip + (shakes ? Math.sin(clock.elapsedTime * 7) * 0.02 : 0);
    });
    const { cloth } = street.materials;
    return (
        <>
            <group position={[CART.x + 0.2, 0, CART.z]}>
                <group ref={root}>
                    <group position-x={-0.2}>
                        <mesh geometry={parts.body} material={cloth} />
                        <mesh geometry={parts.apples} material={cloth} />
                    </group>
                </group>
            </group>
            {[0, 1, 2, 3, 4, 5].map((i) => (
                <Thing
                    key={i}
                    of={apple}
                    material={cloth}
                    at={() =>
                        i < run.lost && {
                            x: CART.x + 1.15 + (i % 3) * 0.33,
                            y: 0.13,
                            z:
                                CART.z +
                                0.5 +
                                Math.floor(i / 3) * 0.4 +
                                i * 0.07,
                            roll: i,
                        }
                    }
                />
            ))}
        </>
    );
}

/** The signs move in the wind already. Each can be tied. */
function Sign({ street, id }: Props & { id: ShopId }) {
    const { run } = street;
    const [parts] = useState(() => ({
        sign: buildEmblem(shops[id].emblem),
        rope: buildRope(),
    }));
    const at = signOf(id);
    const { cloth } = street.materials;
    const isTied = () =>
        (run.game.set === id && !run.tomorrow) ||
        (run.tomorrow?.id === 'wind' && run.tomorrow.set === id) ||
        // What was right stays.
        (id === 'bakery' && run.game.solved.includes('wind'));
    return (
        <>
            <Thing
                of={parts.sign}
                material={cloth}
                at={(time) => {
                    const { tomorrow } = run;
                    const wind = tomorrow?.id === 'wind';
                    // It has gone with the wind: `Next` shows where.
                    if (wind && id === 'bakery' && !tomorrow.right) return;
                    const loose = isTied() ? 0.03 : wind ? 0.5 : 0.1;
                    return {
                        ...at,
                        roll: street.calm
                            ? 0
                            : Math.sin(time * (wind ? 7 : 1.9) + at.x) * loose,
                    };
                }}
            />
            <Thing of={parts.rope} material={cloth} at={() => isTied() && at} />
        </>
    );
}

function Table({ street }: Props) {
    const { run } = street;
    const [trays] = useState(() =>
        TRAYS.map((n) => ({ n, model: buildTray(n) })),
    );
    const [parts] = useState(() => ({
        table: make((b) => {
            b.box(TABLE.w, 0.08, 0.95, C.cream, 0, 0.7, 0);
            b.box(TABLE.w - 0.1, 0.34, 0.9, C.pink, 0, 0.38, 0);
            for (const x of [-1, 1])
                for (const z of [-1, 1])
                    b.cyl(
                        0.05,
                        0.05,
                        0.7,
                        C.wood,
                        x * (TABLE.w / 2 - 0.15),
                        0,
                        z * 0.35,
                    );
        }),
        front: make((b) => {
            b.box(1.5, 0.07, 0.9, C.wood, 0, 0.55, 0);
            for (const x of [-0.6, 0.6]) b.box(0.1, 0.55, 0.7, C.wood, x, 0, 0);
        }),
        shelf: make((b) => {
            for (const y of [0.35, 0.95])
                b.box(1.8, 0.07, 0.6, C.wood, 0, y, 0);
            for (const x of [-0.86, 0.86])
                b.box(0.08, 1.05, 0.6, C.wood, x, 0, 0);
            b.cyl(0.2, 0.24, 0.42, C.cream, -0.5, 0.42, 0);
            b.cyl(0.2, 0.24, 0.42, C.cream, 0.05, 0.42, 0.04);
        }),
    }));
    const [flour] = useState(buildFlour);
    const { cloth, toon } = street.materials;
    const front = { x: FRONT.x, y: 0.62, z: FRONT.z - 0.75 };
    return (
        <>
            <mesh
                geometry={parts.table}
                material={toon}
                position={[TABLE.x, 0, TABLE.z]}
            />
            <mesh
                geometry={parts.front}
                material={toon}
                position={[front.x, 0, front.z]}
            />
            <mesh
                geometry={parts.shelf}
                material={toon}
                position={[SHELF.x, 0, SHELF.z]}
            />
            <Thing
                of={flour}
                material={cloth}
                at={() => run.game.stored && { ...SHELF, y: 1.02 }}
            />
            {trays.map(({ n, model }) => (
                <Thing
                    key={n}
                    of={model}
                    material={cloth}
                    at={() => {
                        const { carries, game, tomorrow } = run;
                        if (carries === n || tomorrow?.id === 'bread') return;
                        const there =
                            game.set === n ||
                            (n === 20 && game.solved.includes('bread'));
                        return there ? front : { ...trayAt(n), y: 0.79 };
                    }}
                />
            ))}
        </>
    );
}

const NOON = 11 * 60 + 30;
function Clocks({ street }: Props) {
    const { run } = street;
    const [dial] = useState(buildDial);
    const { cloth } = street.materials;
    const seen = { wind: 10 * 60, bus: 7 * 60, bread: 6 * 60 };
    return (
        <>
            <Hands
                street={street}
                at={[AT.clock.x, CLOCK.y, AT.clock.z + CLOCK.deep]}
                r={CLOCK.r}
                minutes={() => {
                    const { tomorrow, pulled, game } = run;
                    if (tomorrow)
                        // It runs to the time the news is about.
                        return (
                            seen[tomorrow.id] -
                            Math.max(0, 1 - tomorrow.time / 1.4) * 300
                        );
                    return NOON + Math.min(29, game.time / 30) + pulled * 180;
                }}
            />
            <mesh
                geometry={dial}
                material={cloth}
                position={[AT.board.x, 0, AT.board.z]}
            />
            <Hands
                street={street}
                at={[AT.board.x, 1.6, AT.board.z + 0.12]}
                r={0.38}
                minutes={() => run.game.board}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <People street={street} />
            <Others street={street} />
            <Cart street={street} />
            <Table street={street} />
            <Clocks street={street} />
            {SHOPS.map((id) => (
                <Sign key={id} street={street} id={id} />
            ))}
            <Next street={street} />
            <Bus
                material={ghostOf(street)}
                at={() => {
                    const { tomorrow } = run;
                    if (tomorrow?.id !== 'bus') return;
                    return {
                        x: tomorrow.right
                            ? busRight(tomorrow.time)
                            : busWrong(tomorrow.time),
                        z: 7.9,
                    };
                }}
            />
        </>
    );
}
/** It waits for everybody, or goes away from them. */
const busRight = (time: number) => 36.5 + Math.max(0, time - 8.2) ** 2 * 1.1;
const busWrong = (time: number) => 34.5 + Math.max(0, time - 1.4) * 1.5;

/** What Bu carries. */
export function Held({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => ({
        flour: buildFlour(),
        trays: TRAYS.map((n) => ({ n, model: buildTray(n) })),
    }));
    const { cloth } = street.materials;
    return (
        <>
            <Thing
                of={parts.flour}
                material={cloth}
                at={() => run.carries === 'box' && { x: 0, y: -0.1, z: 0.12 }}
            />
            {parts.trays.map(({ n, model }) => (
                <Thing
                    key={n}
                    of={model}
                    material={cloth}
                    at={() =>
                        run.carries === n && { x: 0, y: 0, z: 0.18, size: 0.8 }
                    }
                />
            ))}
        </>
    );
}

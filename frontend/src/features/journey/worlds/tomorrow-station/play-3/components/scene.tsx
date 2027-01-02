/** The square this afternoon, and tomorrow morning, which you see through. */
import { useState } from 'react';
import { person, type Person } from '../../../../street/engine/person';
import type { StreetState } from '../../../../street/engine/state';
import type { Spot } from '../../../../street/logic/spot';
import { along, glide } from '../../kit/stage';
import { Bus, Hands, Thing } from '../../place/bits';
import {
    buildBike,
    buildCertificate,
    buildDial,
    buildGlasses,
    buildLadder,
    buildPipe,
    buildSheet,
    buildShirt,
    buildTray,
} from '../../place/models';
import { Figure, FriendFigure, ghostOf, KIDS, TOWN } from '../../place/people';
import { CLOCK } from '../../place/pieces';
import { Scribble } from '../../place/scribble';
import { AT } from '../../place/town';
import {
    BUS,
    PIPES,
    PLACES,
    RING,
    STOP,
    THIEF,
    TRUCK,
    WAITS,
} from '../data/map';
import type { AskId } from '../data/talk';
import type { MorningRun } from '../engine/run';
import {
    BIKES,
    BUS_AT,
    during,
    HOUR,
    MEETS,
    part,
    TRUCK_AT,
} from '../logic/morning';

type Props = { street: StreetState<MorningRun> };

/** One who only walks along a way, by the time: nothing to remember. */
function place(
    who: Person,
    way: readonly Spot[],
    done: number,
    {
        quick = false,
        face,
        y = 0,
    }: { quick?: boolean; face?: number; y?: number } = {},
) {
    const { x, z, face: looks } = along(way, done);
    const moves = done > 0 && done < 1;
    Object.assign(who, {
        x,
        z,
        y,
        face: moves || face === undefined ? looks : face,
        stride: (x + z * 1.3) * (quick ? 3 : 4.5),
        pace: moves ? 1 : 0,
        run: quick && moves,
    });
    return who;
}

function Today({ street }: Props) {
    const { run } = street;
    const today = <T,>(who: T) => (run.today ? who : undefined);
    return (
        <>
            <FriendFigure
                street={street}
                who="thu"
                at={() => today(run.people.thu)}
                act={() => (run.end ? 'cheer' : 'stand')}
                mood={() =>
                    run.end > 1 ? 'surprised' : run.end ? 'happy' : 'worried'
                }
            />
            <FriendFigure
                street={street}
                who="khang"
                at={() => today(run.people.khang)}
                mood={() => (run.end > 1 ? 'surprised' : 'calm')}
            />
            <FriendFigure
                street={street}
                who="ngan"
                at={() => today(run.people.ngan)}
                mood={() => (run.end ? 'worried' : 'calm')}
            />
            <FriendFigure
                street={street}
                who="ba"
                at={() => today(run.people.ba)}
            />
        </>
    );
}

/** At what time they come and go: a little before you can meet them, and a little after. */
const WAYS: Record<AskId, { come?: readonly Spot[]; go: readonly Spot[] }> = {
    khang: {
        go: [
            PLACES.khang.who,
            { x: 44, z: -5 },
            { x: 51, z: 1 },
            { x: 56, z: 3 },
        ],
    },
    ngan: {
        come: [{ x: 19.6, z: -19.6 }, { x: 13, z: -19.8 }, PLACES.ngan.who],
        go: [PLACES.ngan.who, { x: 12, z: -16.4 }, { x: 19.6, z: -16.6 }],
    },
    ba: {
        come: [{ x: AT.backDoor.x, z: AT.backDoor.z + 0.4 }, PLACES.ba.who],
        go: [PLACES.ba.who, { x: AT.backDoor.x, z: AT.backDoor.z + 0.4 }],
    },
};
function Friends({ street }: Props) {
    const { run } = street;
    const [ghosts] = useState(() => ({
        khang: person(PLACES.khang.who),
        ngan: person(PLACES.ngan.who),
        ba: person(PLACES.ba.who),
        thu: person(WAITS),
    }));
    const [tray] = useState(() => buildTray(12));
    const [ladder] = useState(buildLadder);
    const now = () =>
        run.game.stage === 'morning' ? run.game.clock : undefined;
    const at = (id: AskId) => () => {
        const time = now();
        if (time === undefined) return;
        const [from, to] = MEETS[id];
        const { come, go } = WAYS[id];
        const { face } = PLACES[id].who;
        if (time < from) {
            const done = part(time, from - 1.5, from);
            return come && done > 0 ? place(ghosts[id], come, done) : undefined;
        }
        if (time >= to) {
            const done = part(time, to, to + (id === 'ba' ? 0.5 : 2.5));
            return done < 1 ? place(ghosts[id], go, done) : undefined;
        }
        return place(ghosts[id], [PLACES[id].who, PLACES[id].who], 0, {
            face,
            y: id === 'khang' ? 0.85 : 0,
        });
    };
    const ghost = ghostOf(street);
    return (
        <>
            <FriendFigure
                street={street}
                who="khang"
                ghost
                at={at('khang')}
                act={() => (run.here('khang') ? 'wave' : 'stand')}
            />
            <Thing
                of={ladder}
                material={ghost}
                at={() =>
                    run.game.stage === 'morning' &&
                    run.here('khang') && {
                        x: PLACES.khang.who.x,
                        y: 0,
                        z: PLACES.khang.who.z + 0.1,
                        tilt: -0.12,
                    }
                }
            />
            <FriendFigure
                street={street}
                who="ngan"
                ghost
                at={at('ngan')}
                act={() => 'hold'}
                mood={() => 'happy'}
            />
            <FriendFigure
                street={street}
                who="ba"
                ghost
                at={at('ba')}
                act={() => 'carry'}
            >
                <Thing
                    of={tray}
                    material={ghost}
                    at={() => ({ x: 0, y: 0.5, z: 0.46, size: 0.6 })}
                />
            </FriendFigure>
            <FriendFigure
                street={street}
                who="thu"
                ghost
                at={() =>
                    (now() ?? 0) >= 40 && run.ride === undefined
                        ? ghosts.thu
                        : undefined
                }
                act={() => ((now() ?? 0) >= 50 ? 'wave' : 'stand')}
                mood={() => ((now() ?? 0) >= 50 ? 'worried' : 'calm')}
            />
        </>
    );
}

const MANY = Array.from({ length: 11 }, (_, i) => i);
/** Everybody in town has a bike, and they all ride now. */
function Bikes({ street }: Props) {
    const { run } = street;
    const [bike] = useState(buildBike);
    const [riders] = useState(() => MANY.map(() => person(RING[0] as never)));
    const spot = (i: number) => {
        const { stage, clock } = run.game;
        if (stage !== 'morning' || !during(clock, BIKES)) return;
        return along(RING, (clock * 0.85 + i / MANY.length) % 1);
    };
    const ghost = ghostOf(street);
    return MANY.map((i) => (
        <group key={i}>
            <Thing
                of={bike}
                material={ghost}
                at={() => {
                    const at = spot(i);
                    return at && { x: at.x, y: 0, z: at.z, turn: at.face };
                }}
            />
            <Figure
                street={street}
                look={i % 2 ? KIDS[i % 3] : TOWN[i % TOWN.length]}
                tall={0.95}
                ghost
                act={() => 'sit'}
                at={() => {
                    const at = spot(i);
                    return (
                        at &&
                        Object.assign(riders[i], {
                            x: at.x - Math.sin(at.face) * 0.22,
                            z: at.z - Math.cos(at.face) * 0.22,
                            face: at.face,
                            y: 0.34,
                        })
                    );
                }}
            />
        </group>
    ));
}

/** People with a way of their own, so the morning is not empty. */
const WALKS: readonly { way: readonly Spot[]; from: number; to: number }[] = [
    {
        way: [
            { x: 1, z: 3.4 },
            { x: 30, z: 3.2 },
            { x: 52, z: 3 },
        ],
        from: 0,
        to: 9,
    },
    {
        way: [
            { x: 48, z: -5 },
            { x: 33, z: -4.4 },
            { x: 2, z: -3.4 },
        ],
        from: 4,
        to: 15,
    },
    {
        way: [
            { x: 2, z: -2 },
            { x: 19, z: 4.6 },
            { x: 52, z: 4.6 },
        ],
        from: 14,
        to: 27,
    },
    {
        way: [
            { x: 52, z: -1 },
            { x: 30, z: 3 },
            { x: 0, z: 4 },
        ],
        from: 24,
        to: 38,
    },
    {
        way: [
            { x: 1, z: 2 },
            { x: 34, z: 2.4 },
            { x: 52, z: 3.4 },
        ],
        from: 37,
        to: 52,
    },
];
function Walkers({ street }: Props) {
    const { run } = street;
    const [who] = useState(() =>
        WALKS.map(() => person({ x: 0, z: 0, face: 0 })),
    );
    return WALKS.map(({ way, from, to }, i) => (
        <Figure
            key={from}
            street={street}
            look={TOWN[i % TOWN.length]}
            ghost
            at={() => {
                const done = part(run.game.clock, from, to);
                if (run.game.stage !== 'morning' || done <= 0 || done >= 1)
                    return;
                return place(who[i], way, done);
            }}
        />
    ));
}

function Cars({ street }: Props) {
    const { run } = street;
    const ghost = ghostOf(street);
    return (
        <>
            <Bus
                material={ghost}
                at={() => {
                    const { stage, clock } = run.game;
                    if (stage !== 'morning') return;
                    if (run.ride !== undefined)
                        return {
                            x: run.walk.you.x,
                            z: BUS.z,
                            turn: Math.PI,
                        };
                    const comes = glide(clock, BUS_AT[0] - 1.6, BUS_AT[0]);
                    if (comes <= 0) return;
                    return {
                        x: BUS.from + (STOP.x - BUS.from) * comes,
                        z: BUS.z,
                        turn: Math.PI,
                    };
                }}
            />
            <Bus
                truck
                material={ghost}
                at={() => {
                    const { stage, clock } = run.game;
                    if (stage !== 'morning') return;
                    const comes = part(clock, TRUCK_AT[0] - 1.6, TRUCK_AT[0]);
                    const goes = part(clock, TRUCK_AT[1], TRUCK_AT[1] + 2);
                    if (comes <= 0 || goes >= 1) return;
                    // From the road in the south to the front of the bakery, and away again.
                    const spot = along(
                        goes > 0
                            ? [TRUCK, { x: 36, z: 7.4 }, { x: 64, z: 7.4 }]
                            : [{ x: -14, z: 7.4 }, { x: 16, z: 7.4 }, TRUCK],
                        goes || comes,
                    );
                    const moves = goes > 0 || comes < 1;
                    return {
                        x: spot.x,
                        z: spot.z,
                        turn: moves ? spot.face - Math.PI / 2 : 0,
                    };
                }}
            />
        </>
    );
}

function Bits({ street }: Props) {
    const { run } = street;
    const [parts] = useState(() => ({
        dial: buildDial(),
        sheet: buildSheet(),
        pipe: buildPipe(),
        shirt: buildShirt(),
        certificate: buildCertificate(),
        glasses: buildGlasses(),
    }));
    const { cloth, bright } = street.materials;
    const time = () =>
        run.today ? 16 * 60 : 8 * 60 + Math.min(HOUR, run.game.clock);
    return (
        <>
            <Hands
                street={street}
                at={[AT.clock.x, CLOCK.y, AT.clock.z + CLOCK.deep]}
                r={CLOCK.r}
                minutes={() => time() + run.pulled * 120}
            />
            {/* At the bus stop it is the time of the bus. */}
            <Hands
                street={street}
                at={[AT.board.x, 1.6, AT.board.z + 0.12]}
                r={0.38}
                minutes={() => 8 * 60 + 55}
            />
            <Thing
                of={parts.dial}
                material={cloth}
                at={() => ({ x: AT.board.x, y: 0, z: AT.board.z })}
            />
            {PIPES.map(({ x, z }) => (
                <Thing
                    key={x}
                    of={parts.pipe}
                    material={cloth}
                    at={() => ({ x, y: 0, z })}
                />
            ))}
            {/* Nobody is here: only a sheet of paper, and the wind. */}
            <Thing
                of={parts.sheet}
                material={bright}
                at={() => {
                    if (!run.blown) return;
                    const { at, time: t } = run.blown;
                    return {
                        x: at.x + t * 0.9 + Math.sin(t * 5) * 0.25,
                        y: 0.5 + t * 0.7,
                        z: at.z + 0.3 + Math.cos(t * 4) * 0.2,
                        turn: t * 2,
                        tilt: Math.sin(t * 6) * 0.7,
                        roll: Math.cos(t * 5) * 0.6,
                    };
                }}
            />
            {/* What you have found goes with you. */}
            {(
                [
                    ['khang', parts.shirt, -0.42, 0.55],
                    ['ngan', parts.certificate, 0.45, 0.6],
                    ['ba', parts.glasses, 0, 1.35],
                ] as const
            ).map(([id, of, side, y]) => (
                <Thing
                    key={id}
                    of={of}
                    material={cloth}
                    at={(t) => {
                        if (
                            run.game.stage !== 'morning' ||
                            !run.game.got.includes(id)
                        )
                            return;
                        const { x, z, face, air } = run.walk.you;
                        return {
                            x: x + Math.cos(face) * side,
                            y: y + air + Math.sin(t * 3 + side) * 0.04,
                            z: z - Math.sin(face) * side,
                            turn: face,
                        };
                    }}
                />
            ))}
        </>
    );
}

/** At the table of the bakery, tomorrow at nine. */
function Talk({ street }: Props) {
    const { run } = street;
    const at = (who: Person) => () =>
        run.game.stage === 'talk' && !run.end ? who : undefined;
    return (
        <>
            <FriendFigure
                street={street}
                who="thu"
                ghost
                at={at(run.people.thu)}
                mood={() => (run.open ? 'worried' : 'calm')}
            />
            <FriendFigure
                street={street}
                who="ba"
                ghost
                at={at(run.people.ba)}
                mood={() => (run.open ? 'calm' : 'happy')}
            />
        </>
    );
}

function Thief({ street }: Props) {
    const { run } = street;
    const [sheets] = useState(() => buildSheet());
    const where = () => {
        if (run.end !== 3) return;
        const go = glide(run.endTime, 2, 4.4);
        return {
            x: THIEF.x + go * 5,
            z: THIEF.z,
            face: run.endTime < 1.7 ? -0.5 : 1.5,
            size: 0.95,
        };
    };
    return (
        <>
            <Scribble
                street={street}
                at={where}
                act={() => (run.endTime > 2 ? 'walk' : 'hug')}
            />
            {[0, 1, 2, 3, 4].map((i) => (
                <Thing
                    key={i}
                    of={sheets}
                    material={street.materials.bright}
                    at={() => {
                        const at = where();
                        if (!at) return;
                        return {
                            x: at.x + Math.sin(at.face) * 0.62,
                            y: 0.55 + i * 0.06,
                            z: at.z + Math.cos(at.face) * 0.62,
                            turn: at.face + (i % 3) * 0.25,
                            size: 1.7,
                        };
                    }}
                />
            ))}
        </>
    );
}

export function Scene({ street }: Props) {
    return (
        <>
            <Today street={street} />
            <Friends street={street} />
            <Bikes street={street} />
            <Walkers street={street} />
            <Cars street={street} />
            <Bits street={street} />
            <Talk street={street} />
            <Thief street={street} />
        </>
    );
}

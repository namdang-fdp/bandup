/** What the big clock shows: people who are not here yet. */
import { useState } from 'react';
import { make } from '../../../../street/engine/models';
import { person, type Person } from '../../../../street/engine/person';
import type { StreetState } from '../../../../street/engine/state';
import { along, glide } from '../../kit/stage';
import { Thing } from '../../place/bits';
import { buildEmblem, buildLoaf, buildTray } from '../../place/models';
import {
    Figure,
    FriendFigure,
    ghostOf,
    KIDS,
    type Act,
    type Mood,
} from '../../place/people';
import { signOf } from '../../place/town';
import { PEOPLE } from '../data/map';
import type { NewsId } from '../data/talk';
import type { SquareRun, Tomorrow } from '../engine/run';

type Props = { street: StreetState<SquareRun> };

/** One who only walks along a way, by the time: nothing to remember. */
function place(
    who: Person,
    way: readonly { x: number; z: number }[],
    part: number,
    run = false,
    face?: number,
) {
    const { x, z, face: looks } = along(way, part);
    const moves = part > 0 && part < 1;
    who.stride = (x + z * 1.3) * (run ? 3 : 4.5);
    who.x = x;
    who.z = z;
    who.face = moves || face === undefined ? looks : face;
    who.pace = moves ? 1 : 0;
    who.run = run && moves;
    return who;
}

/** Ten for the bus: in a queue when it waits, in a long line behind it when it goes. */
const TEN = Array.from({ length: 10 }, (_, i) => i);
function BusKids({ street }: Props) {
    const { run } = street;
    const [kids] = useState(() =>
        TEN.map(() => person({ x: 0, z: 0, face: 0 })),
    );
    return TEN.map((i) => (
        <Figure
            key={i}
            street={street}
            look={KIDS[i % 3]}
            tall={0.86}
            ghost
            at={() => {
                const { tomorrow } = run;
                if (tomorrow?.id !== 'bus') return;
                const { time, right } = tomorrow;
                if (right) {
                    // One after another to the door, and in
                    const starts = 0.6 + i * 0.6;
                    const part = (time - starts) / 1.9;
                    if (part >= 1) return;
                    const from = { x: 37.4 - i * 0.62, z: 6.3 };
                    return place(
                        kids[i],
                        [from, { x: 38.5, z: 6.3 }, { x: 38.5, z: 7 }],
                        part,
                        false,
                        Math.PI / 2,
                    );
                }
                const starts = 1.6 + i * 0.16;
                const from = { x: 31.5 - i * 0.75, z: 6.6 + (i % 3) * 0.5 };
                return place(
                    kids[i],
                    [from, { x: from.x + 14, z: 7.4 + (i % 3) * 0.45 }],
                    (time - starts) / 10.5,
                    true,
                    Math.PI / 2,
                );
            }}
            act={() => (run.tomorrow?.right ? 'stand' : 'cheer')}
            mood={() => (run.tomorrow?.right ? 'happy' : 'worried')}
        />
    ));
}

/** Twenty for breakfast, in two rows. */
const TWENTY = Array.from({ length: 20 }, (_, i) => i);
const seat = (i: number) => ({
    x: 23.4 + (i % 10) * 0.86,
    z: -2.9 + Math.floor(i / 10) * 1.15,
});
function Breakfast({ street }: Props) {
    const { run } = street;
    const [kids] = useState(() =>
        TWENTY.map(() => person({ x: 0, z: 0, face: 0 })),
    );
    const [loaf] = useState(buildLoaf);
    const [pile] = useState(() => buildTray(50));
    const ghost = ghostOf(street);
    const loaves = (now?: Tomorrow) =>
        now?.id === 'bread' ? Number(now.set) : 0;
    const has = (i: number, now?: Tomorrow) =>
        i < loaves(now) && (now?.time ?? 0) > 2.6 + i * 0.14;
    return (
        <>
            {TWENTY.map((i) => {
                const act = (): Act =>
                    has(i, run.tomorrow) ? 'hold' : 'stand';
                const mood = (): Mood => {
                    const { tomorrow } = run;
                    if (has(i, tomorrow)) return 'happy';
                    return (tomorrow?.time ?? 0) > 5.5 ? 'worried' : 'calm';
                };
                return (
                    <Figure
                        key={i}
                        street={street}
                        look={KIDS[i % 3]}
                        tall={0.86}
                        ghost
                        act={act}
                        mood={mood}
                        at={() => {
                            const { tomorrow } = run;
                            if (tomorrow?.id !== 'bread') return;
                            const to = seat(i);
                            // Those who got nothing look at Bu.
                            const { you } = run.walk;
                            const stares =
                                tomorrow.time > 5.5 && !has(i, tomorrow);
                            return place(
                                kids[i],
                                [{ x: to.x - 1, z: to.z + 6 }, to],
                                tomorrow.time / 2.2,
                                false,
                                stares
                                    ? Math.atan2(you.x - to.x, you.z - to.z)
                                    : Math.PI - 0.1,
                            );
                        }}
                    >
                        <Thing
                            of={loaf}
                            material={ghost}
                            at={() =>
                                has(i, run.tomorrow) && {
                                    x: 0,
                                    y: 0.72,
                                    z: 0.42,
                                }
                            }
                        />
                    </Figure>
                );
            })}
            {/* Thirty too many: they grow out of the door and over Mr. Ba */}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <Thing
                    key={i}
                    of={pile}
                    material={ghost}
                    at={() => {
                        const { tomorrow } = run;
                        if (loaves(tomorrow) !== 50) return;
                        const up = glide(
                            tomorrow!.time,
                            2.5 + i * 0.45,
                            3.6 + i * 0.45,
                        );
                        return {
                            x:
                                PEOPLE.baFront.x +
                                [0, -0.7, 0.75, 0.05, -0.45, 0.5, 0.1][i],
                            y:
                                2.6 -
                                up *
                                    (2.6 -
                                        [0, 0, 0, 0.32, 0.34, 0.33, 0.66][i]),
                            z:
                                PEOPLE.baFront.z +
                                [0.5, 0.15, 0.2, 0.3, 0, 0.1, 0.25][i],
                            turn: i * 0.5,
                            size: up && 1,
                        };
                    }}
                />
            ))}
        </>
    );
}

/** Long white strokes from the east. */
function Wind({ street }: Props) {
    const { run } = street;
    const [stroke] = useState(() =>
        make((b) => {
            b.box(2.4, 0.03, 0.03, '#ffffff', 0, 0, 0);
            b.box(0.9, 0.03, 0.03, '#ffffff', -1.7, 0.1, 0.05);
        }),
    );
    const [sign] = useState(() => buildEmblem('loaf'));
    const { bright, cloth } = street.materials;
    const wind = () => (run.tomorrow?.id === 'wind' ? run.tomorrow : undefined);
    return (
        <>
            {Array.from({ length: 16 }, (_, i) => (
                <Thing
                    key={i}
                    of={stroke}
                    paint
                    material={bright}
                    at={() => {
                        const now = wind();
                        if (!now) return;
                        const x = 36 - ((now.time * 15 + i * 4.3) % 27);
                        return {
                            x,
                            y: 0.8 + ((i * 0.77) % 3.4),
                            z: -7 + ((i * 2.9) % 10),
                        };
                    }}
                />
            ))}
            {/* The loaf lets go, sails over the square, and sits down on Bu */}
            <Thing
                of={sign}
                material={cloth}
                at={() => {
                    const now = wind();
                    if (!now || now.right) return;
                    const from = signOf('bakery');
                    const { you } = run.walk;
                    const k = glide(now.time, 2.2, 5);
                    return {
                        x: from.x + (you.x - from.x) * k,
                        y:
                            from.y +
                            (0.86 - from.y) * k +
                            Math.sin(k * Math.PI) * 2.6,
                        z: from.z + (you.z - from.z) * k,
                        roll:
                            k < 1
                                ? Math.sin(now.time * 7) * 0.4 + k * 12.57
                                : Math.sin(now.time * 3) * 0.06,
                        size: 1 - k * 0.25,
                    };
                }}
            />
        </>
    );
}

export function Next({ street }: Props) {
    const { run } = street;
    const [ba] = useState(() => person(PEOPLE.baFront));
    const [thu] = useState(() => person(PEOPLE.thu));
    const is = (id: NewsId) => run.tomorrow?.id === id;
    return (
        <>
            <BusKids street={street} />
            <Breakfast street={street} />
            <Wind street={street} />
            <FriendFigure
                street={street}
                who="ba"
                ghost
                at={() => (is('wind') || is('bread') ? ba : undefined)}
                act={() => (run.tomorrow?.right ? 'cheer' : 'wave')}
                mood={() => (run.tomorrow?.right ? 'happy' : 'surprised')}
            />
            <FriendFigure
                street={street}
                who="thu"
                ghost
                at={() => (is('wind') ? thu : undefined)}
            />
        </>
    );
}

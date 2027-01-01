/** Three under the lamps, along the chase, and under the roof. Then everybody you have met. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState, type ReactNode } from 'react';
import type { Group } from 'three';
import { buildBody, HIP, SHOULDER } from '@/features/town/engine/body';
import { SUSPECTS, type Suspect as Name } from '../../../data/types';
import { Person as Neighbour } from '../../components/neighbour';
import { Suspect } from '../../components/suspect';
import { person, type Person } from '../../engine/person';
import type { StreetState } from '../../engine/state';
// Lan looks the same in every chapter.
import { extraOf, LOOKS } from '../../play-3/engine/models';
import { CALLS, GUESTS, PEOPLE, UP } from '../data/map';
import type { GuestId } from '../data/talk';
import type { BossRun } from '../engine/run';

type Props = { street: StreetState<BossRun> };

/** Everybody jumps in the moment the lights go on. */
const jump = ({ run, calm }: StreetState<BossRun>, i: number, time: number) =>
    run.finale.cheer > 0 && !calm
        ? Math.abs(Math.sin(time * 6.5 + i * 1.7)) * 0.3
        : 0;
/** The party is on, or about to be: behind the curtain nobody sees them. */
const isParty = ({ game, finale }: BossRun) =>
    game.stage === 'done' || (game.stage === 'party' && finale.now !== 'why');

const MOODS = {
    nam: { calm: 'calm', found: 'nervous', happy: 'calm' },
    hoa: { calm: 'wary', found: 'surprised', happy: 'chatty' },
    tu: { calm: 'proud', found: 'shy', happy: 'proud' },
} as const;

function Three({ street }: Props) {
    const { run } = street;
    const [stands] = useState(() => ({
        duel: make(PEOPLE, UP),
        chase: make(
            Object.fromEntries(
                CALLS.map(({ who, at }) => [who, at]),
            ) as typeof PEOPLE,
            0,
        ),
        party: make(GUESTS, UP),
    }));
    const time = useRef(0);
    useFrame(({ clock }) => {
        time.current = clock.elapsedTime;
    });
    const where = (who: Name) => {
        const { game, finale } = run;
        if (game.stage === 'duel') return stands.duel[who];
        // They stay where they stood until he runs.
        if (game.stage === 'chase')
            return run.chase.shocked ? stands.duel[who] : stands.chase[who];
        if (game.stage === 'tell' || finale.now === 'why')
            return finale.crowd[who];
        if (!isParty(run)) return;
        const air = jump(street, SUSPECTS.indexOf(who), time.current);
        return { ...stands.party[who], air };
    };
    const mood = (who: Name) => {
        const { duel, game, culprit } = run;
        if (isParty(run)) return 'happy';
        const found =
            (game.stage === 'duel' && duel.lit === who) ||
            (who === culprit &&
                (game.shown.length > 0 ||
                    run.finale.now === 'why' ||
                    (game.stage === 'duel' && game.round === 3)));
        return found ? 'found' : 'calm';
    };
    return (
        <>
            <Suspect
                street={street}
                who="nam"
                at={() => where('nam')}
                mood={() => MOODS.nam[mood('nam')]}
            />
            <Suspect
                street={street}
                who="hoa"
                at={() => where('hoa')}
                mood={() => MOODS.hoa[mood('hoa')]}
            />
            <Suspect
                street={street}
                who="tu"
                at={() => where('tu')}
                mood={() => MOODS.tu[mood('tu')]}
            />
        </>
    );
}
type Spots = Record<Name, { x: number; z: number; face: number }>;
const make = (spots: Spots, y: number) =>
    Object.fromEntries(
        SUSPECTS.map((who) => [who, { ...person(spots[who]), y }]),
    ) as Record<Name, Person>;

/** Lan with the headphones. */
function Lan({ street }: Props) {
    const [parts] = useState(() => buildBody(LOOKS.lan));
    const [extra] = useState(() => extraOf('lan'));
    const { cloth } = street.materials;
    return (
        <group scale={1.12}>
            {[-1, 1].map((side) => (
                <group key={side}>
                    <mesh
                        geometry={parts.leg}
                        material={cloth}
                        position={[side * 0.09, HIP, 0]}
                    />
                    <mesh
                        geometry={parts.arm}
                        material={cloth}
                        position={[side * 0.2, SHOULDER - 0.04, 0]}
                        rotation-z={side * 0.3}
                    />
                </group>
            ))}
            <mesh geometry={parts.torso} material={cloth} />
            <group position-y={SHOULDER}>
                <mesh geometry={parts.head} material={cloth} />
                <mesh geometry={extra} material={cloth} />
            </group>
        </group>
    );
}

function Guest({
    street,
    who,
    n,
    children,
}: Props & { who: GuestId; n: number; children: ReactNode }) {
    const group = useRef<Group>(null);
    const { x, z, face } = GUESTS[who];
    useFrame(({ clock }) => {
        if (!group.current) return;
        const there = isParty(street.run);
        group.current.visible = there;
        if (!there) return;
        const air = jump(street, n, clock.elapsedTime);
        group.current.position.y = UP + air;
        street.setHead(who, { x, y: UP + air + 1.12, z, seen: true });
    });
    return (
        <group
            ref={group}
            position={[x, UP, z]}
            rotation-y={face}
            visible={false}
        >
            {children}
        </group>
    );
}

export function People({ street }: Props) {
    return (
        <>
            <Three street={street} />
            <Guest street={street} who="lan" n={3}>
                <Lan street={street} />
            </Guest>
            {(['vendor', 'auntie', 'uncle'] as const).map((who, i) => (
                <Guest key={who} street={street} who={who} n={4 + i}>
                    <Neighbour
                        street={street}
                        who={who}
                        hat={who === 'uncle' ? 'cone' : undefined}
                    />
                </Guest>
            ))}
        </>
    );
}

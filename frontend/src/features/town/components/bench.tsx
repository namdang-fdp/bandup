'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { useChat } from '../hooks/use-chat';
import { useNear } from '../hooks/use-near';
import { usePeople } from '../hooks/use-people';
import { useStroll, type StrollView } from '../hooks/use-stroll';
import type { AlleyVisit } from '../live/api';
import type { Saying } from '../live/sayings';
import type { Ears } from '../live/voice';
import { Board } from './board';
import { Bubble } from './bubble';
import { Messages, Write } from './chat';
import { Company } from './company';
import { GestureButtons } from './gestures';
import { Tag, usePersonDialogs } from './person';
import { button, plate } from './plate';
import { Voice } from './voice';

/** Who sits listens from there, with the well on the left. */
function sitting(seat: StrollView['seat']): Ears {
    const nowhere = { x: 0, z: 0, face: 0 };
    return {
        get player() {
            return seat() ?? nowhere;
        },
        controls: {
            look: {
                get yaw() {
                    // The body turns from +z, the camera from -z.
                    return (seat() ?? nowhere).face + Math.PI;
                },
            },
        },
        place: {},
        sound: { duck: () => {} },
    };
}

/** The alley without its scene: people, voices, words and gestures, from the bench by the well. */
export function Bench({ fallback }: { fallback: ReactNode }) {
    const t = useTranslations('town');
    const stroll = useStroll(undefined, true);
    const { state, visit } = stroll;
    // The alley is closed to them, so there is only the scene they cannot see.
    if (state === 'alone') return fallback;
    return (
        <div className="mx-auto flex h-full max-w-2xl flex-col gap-3 overflow-y-auto p-4 [body:has([data-queue-bar])_&]:pb-20">
            <header className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                <Link href="/" className={`${button} bg-[#fff4e6]`}>
                    {t('leave')}
                </Link>
                <h1 className="text-xl font-bold">{t('bench.title')}</h1>
            </header>
            <Company stroll={stroll} />
            {state === 'inside' && visit && (
                <Inside stroll={stroll} visit={visit} />
            )}
        </div>
    );
}

type InsideProps = { stroll: StrollView; visit: AlleyVisit };

function Inside({ stroll, visit }: InsideProps) {
    const t = useTranslations('town.bench');
    const chat = useChat(visit.id);
    const [ears] = useState(() => sitting(stroll.seat));
    const [speaking, setSpeaking] = useState<readonly string[]>([]);
    return (
        <>
            <p className="text-[15px] leading-normal font-medium">
                {t('text')}
            </p>
            <Board
                flat
                alleyId={visit.id}
                onCheer={() => stroll.show('CLAP')}
            />
            <People stroll={stroll} visit={visit} speaking={speaking} />
            <Messages
                alleyId={visit.id}
                me={visit.userId}
                chat={chat}
                className="min-h-24 flex-1"
            />
            <Write
                locked={visit.locked}
                onSend={(text) => chat.sending.send(text, null)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <GestureButtons onShow={stroll.show} />
                {visit.calls && (
                    <Voice
                        alleyId={visit.id}
                        town={ears}
                        crowd={stroll.crowd}
                        muted={false}
                        touch
                        onSpeaking={setSpeaking}
                    />
                )}
            </div>
        </>
    );
}

/** On the corner of a sign, so nothing moves when it comes and goes. */
const Shown = ({ gesture }: Required<Pick<Saying, 'gesture'>>) => (
    <span className="pointer-events-none absolute -top-3 -right-2 z-10">
        <Bubble said={{ gesture }} />
    </span>
);

type PeopleProps = InsideProps & { speaking: readonly string[] };

/** Those you can talk to first, then the rest of the alley. */
function People({ stroll, visit, speaking }: PeopleProps) {
    const t = useTranslations('town.bench');
    const { data = [] } = usePeople(visit.id);
    const { ask, dialogs } = usePersonDialogs(visit.id);
    const near = useNear(stroll.crowd, stroll.seat);
    const { sayings } = stroll;
    const said = useSyncExternalStore(
        sayings.subscribe,
        sayings.all,
        sayings.all,
    );
    const others = data.filter(
        ({ me, userId }) => !me && stroll.people.includes(userId),
    );
    const mine = said.get(visit.userId)?.gesture;
    const list = (close: boolean) =>
        others
            .filter(({ userId }) => near.includes(userId) === close)
            .map((person) => {
                const gesture = said.get(person.userId)?.gesture;
                return (
                    <li key={person.userId} className="relative max-w-full">
                        <Tag
                            alleyId={visit.id}
                            person={person}
                            speaks={speaking.includes(person.userId)}
                            onAsk={(type) => ask({ type, person })}
                        />
                        {gesture && <Shown gesture={gesture} />}
                    </li>
                );
            });
    const far = list(false);
    return (
        <section className="grid max-h-[40%] shrink-0 gap-2.5 overflow-y-auto p-0.5">
            <h2 className="text-[15px] font-bold">{t('near')}</h2>
            <ul className="flex flex-wrap items-center gap-2">
                <li className="relative">
                    <span
                        className={`${plate} bg-[#f2a3c0] px-2.5 pt-1.5 pb-1 text-[15px] leading-normal`}
                    >
                        {t('you')}
                    </span>
                    {mine && <Shown gesture={mine} />}
                </li>
                {list(true)}
            </ul>
            {!near.length && (
                <p className="text-[15px] font-medium">{t('nobody')}</p>
            )}
            {far.length > 0 && (
                <>
                    <h2 className="text-[15px] font-bold">{t('far')}</h2>
                    <ul className="flex flex-wrap items-center gap-2">{far}</ul>
                </>
            )}
            {dialogs}
        </section>
    );
}

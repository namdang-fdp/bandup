import { createStore } from 'zustand/vanilla';
import type { Call } from '@/features/room/api/call';
import { connectCloudflare } from '@/features/room/call/cloudflare';
import type { Connect } from '@/features/room/call/connection';
import { openDevice } from '@/features/room/call/devices';
import { callSession, CallSession } from '@/features/room/call/session';
import { outside } from '@/features/room/stores/call';
import { earshot, LOST } from '../engine/earshot';
import type { Point } from '../engine/neighbours';
import { hear, SILENT } from '../engine/hearing';
import { createTalkKey, type Talking } from '../engine/talk-key';
import type { Crowd } from './crowd';
import { createSpeakers, type Speakers } from './speakers';

/** Milliseconds between two looks at who stands where. */
const LOOK = 200;

/** Where you stand and look, and what gets quieter while people talk. */
export type Ears = {
    player: Point;
    controls: { look: { yaw: number } };
    place: { room?: unknown };
    sound: { duck: (on: boolean) => void };
};

export type Voice = {
    talking: Talking;
    /** Who can be heard right now, yourself too. */
    speaking: readonly string[];
};

/**
 * Voices in the alley: a call like those of study rooms, without pictures, where you get the
 * nearest people only and hear them from where they stand.
 */
export function createVoice(
    town: Ears,
    crowd: Crowd,
    onProblem: (error: unknown) => void,
    speakers: Speakers = createSpeakers(),
    connect: Connect = connectCloudflare,
    open: typeof openDevice = openDevice,
) {
    // Its own, because the tab may still have the call of a study room.
    const call = createStore(() => outside);
    const voice = createStore<Voice>(() => ({ talking: 'no', speaking: [] }));
    let people: Call['people'] = [];
    let near: ReadonlySet<string> = new Set();
    let clock: ReturnType<typeof setInterval> | undefined;

    // Not every provider says how loud a voice is, and these are played here anyway.
    const measured: Connect = (...call) =>
        Object.assign(connect(...call), { levels: speakers.levels });
    const session = new CallSession(call, measured, open, ({ people }) =>
        people
            .filter(({ me, userId }) => !me && near.has(userId))
            .flatMap(({ tracks }) => tracks)
            .filter(({ source }) => source === 'MIC')
            .map(({ id }) => ({ trackId: id, quality: 'HIGH' as const })),
    );

    const talk = createTalkKey((talking) => {
        voice.setState({ talking });
        void change(talking !== 'no').catch((error: unknown) => {
            talk.stop();
            onProblem(error);
        });
    });

    /** The first time the browser asks, and that may take longer than the key is held. */
    async function change(on: boolean) {
        const mic = call.getState().own.MIC;
        if (mic?.media) return session.mute(!on);
        if (!on || mic) return;
        await session.turnOn('MIC');
        if (voice.getState().talking === 'no') await session.mute(true);
    }

    const placeOf = () => (town.place.room ? 'cafe' : 'alley');
    const spotOf = (id: string) => {
        const spot = crowd.spot(id);
        return spot?.place === placeOf() ? spot : undefined;
    };

    function look() {
        const { player, controls } = town;
        const away = people
            .filter(({ me, tracks }) => !me && tracks.length)
            .map(({ userId }) => {
                const spot = spotOf(userId);
                return [
                    userId,
                    spot
                        ? Math.hypot(spot.x - player.x, spot.z - player.z)
                        : Infinity,
                ] as const;
            });
        const next = earshot(away, near);
        const same =
            next.size === near.size && [...next].every((id) => near.has(id));
        near = next;
        if (!same) session.arrange();

        const talking = new Set(call.getState().speaking);
        const speaking: string[] = [];
        for (const { userId, me, tracks } of people)
            for (const { id } of tracks) {
                if (talking.has(id)) speaking.push(userId);
                const spot = spotOf(userId);
                if (!me)
                    speakers.place(
                        id,
                        spot
                            ? hear(spot, LOST, player, controls.look.yaw)
                            : SILENT,
                    );
            }
        if (speaking.join() !== voice.getState().speaking.join())
            voice.setState({ speaking });
        town.sound.duck(speaking.some((id) => near.has(id)));
    }

    return {
        call,
        voice,
        session,
        talk,
        resume: speakers.resume,
        mute: speakers.mute,
        /** Who is in the call and what they send. */
        update(next: Call | undefined) {
            if (!next) return;
            people = next.people;
            session.update(next);
        },
        /** Takes a seat to listen. The microphone stays off. Returns the way out. */
        start(alleyId: string) {
            // One place at a time.
            callSession.leave();
            void session.enter(alleyId);
            clock = setInterval(look, LOOK);
            const stopMedia = call.subscribe(({ media, own }, before) => {
                if (media !== before.media) speakers.play(media);
                // Taken away by the server or by pulling the plug.
                if (before.own.MIC && !own.MIC) talk.stop();
            });
            return () => {
                clearInterval(clock);
                talk.stop();
                session.leave();
                stopMedia();
                speakers.stop();
                people = [];
                near = new Set();
                voice.setState({ talking: 'no', speaking: [] });
                town.sound.duck(false);
            };
        },
        /** After the seat was lost for good. */
        again: (alleyId: string) => void session.enter(alleyId),
    };
}

export type VoiceControl = ReturnType<typeof createVoice>;

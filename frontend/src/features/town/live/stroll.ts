import { ApiError } from '@/lib/api/errors';
import type { Frame } from '@/lib/live/live-socket';
import { live } from '@/lib/live/live';
import { enterAlley, leaveAlley, type AlleyVisit } from './api';
import type { Message } from '@/features/room/api/chat';
import type { PlaceName } from '../engine/walk';
import type { Gesture } from '../engine/gestures';
import { createSayings } from './sayings';
import { createCrowd, sameSpot, TICK, type Spot, type Walker } from './crowd';

export type StrollState =
    /** Nobody else, for good: signed out, or the alley is closed to them. */
    | 'alone'
    | 'entering'
    | 'inside'
    /** Another page of the same learner has the character now. */
    | 'elsewhere'
    /** An administrator showed them out. */
    | 'removed';

export type Stroll = {
    state: StrollState;
    visit?: AlleyVisit;
};

const toWalkerSpot = ({ place, ...rest }: Walker): Spot => ({
    ...rest,
    place: place.toLowerCase() as PlaceName,
});

const FIRST_WAIT = 2_000;
const LONGEST_WAIT = 60_000;
/** Milliseconds between two gestures. The server drops what comes sooner. */
export const GESTURE_WAIT = 1_100;

/**
 * Being in the alley with others, from entering to leaving. It enters again by itself after a
 * break that was too long, and gives way when another page enters.
 */
export function createStroll(
    /** Where you are now. Without it the server finds you a place by the well. */
    spot?: () => Spot,
) {
    const crowd = createCrowd();
    const sayings = createSayings();
    /** Where the server says you are. */
    let seat: Spot | undefined;
    let shown = -GESTURE_WAIT;
    const listeners = new Set<() => void>();
    let now: Stroll = { state: 'entering' };
    let sent: Spot | undefined;
    let wait = FIRST_WAIT;
    /** Counts the times it was started or asked again, so late answers find nobody. */
    let turn = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let clock: ReturnType<typeof setInterval> | undefined;
    let leaveTopic: (() => void) | undefined;
    let release: (() => void)[] = [];

    function set(next: Stroll) {
        now = next;
        for (const listener of listeners) listener();
    }

    /** Off the topic, and nobody is drawn any more. */
    function forget() {
        leaveTopic?.();
        leaveTopic = undefined;
        sent = undefined;
        seat = undefined;
        crowd.clear();
        sayings.clear();
    }

    function enterLater(delay: number) {
        clearTimeout(retry);
        retry = setTimeout(enter, delay);
    }

    async function enter() {
        const mine = ++turn;
        clearTimeout(retry);
        forget();
        set({ state: 'entering' });
        try {
            const visit = await enterAlley();
            if (mine !== turn) {
                // Somebody closed the page meanwhile. Whoever entered again has a newer visit.
                leaveAlley(visit).catch(() => {});
                return;
            }
            wait = FIRST_WAIT;
            set({ state: 'entering', visit });
            leaveTopic = live.join(`alley:${visit.id}`);
        } catch (error) {
            if (mine !== turn) return;
            if (error instanceof ApiError && [401, 403].includes(error.status!))
                return set({ state: 'alone' });
            enterLater(wait);
            wait = Math.min(LONGEST_WAIT, wait * 2);
        }
    }

    function heard(frame: Frame) {
        const { visit } = now;
        if (!visit) return;
        if (frame.type === 'alley-visit') {
            const { visitId } = frame.data as { visitId: string };
            if (visitId === visit.visitId) return;
            forget();
            return set({ state: 'elsewhere' });
        }
        if (frame.type === 'alley-locked') {
            const { locked } = frame.data as { locked: boolean };
            return set({ ...now, visit: { ...visit, locked } });
        }
        if (frame.topic !== `alley:${visit.id}`) return;
        switch (frame.type) {
            case 'joined':
                crowd.clear();
                sent = undefined;
                live.send({ type: 'look', topic: frame.topic });
                if (!spot)
                    live.send({
                        type: 'bench',
                        topic: frame.topic,
                        visitId: visit.visitId,
                    });
                return set({ state: 'inside', visit });
            case 'people': {
                const walkers = frame.data as Walker[];
                const me = walkers.find(({ id }) => id === visit.userId);
                if (me && !me.gone) seat = toWalkerSpot(me);
                return crowd.hear(walkers, visit.userId);
            }
            case 'message':
                return sayings.hear(frame.data as Message);
            case 'gesture': {
                const { id, gesture } = frame.data as {
                    id: string;
                    gesture: Gesture;
                };
                return sayings.see(id, gesture);
            }
            case 'removed':
                if (frame.reason === 'KICKED') {
                    forget();
                    return set({ state: 'removed' });
                }
            // The stay ended on the server: too long without a connection.
            case 'refused':
                forget();
                set({ state: 'entering' });
                enterLater(1_000);
        }
    }

    function tell() {
        if (!spot || now.state !== 'inside' || !now.visit) return;
        const next = spot();
        if (sent && sameSpot(sent, next)) return;
        sent = next;
        const { id, visitId } = now.visit;
        live.send({
            ...next,
            type: 'move',
            topic: `alley:${id}`,
            visitId,
            place: next.place.toUpperCase(),
        });
    }

    return {
        crowd,
        sayings,
        seat: () => seat,
        /** React asks for this one again and again, so it only changes when something did. */
        now: () => now,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
        /** Takes the character back from the other page, or comes back after being shown out. */
        enter: () => void enter(),
        /** The others see it, and so do you, once the server has passed it on. */
        show(gesture: Gesture) {
            const time = performance.now();
            if (now.state !== 'inside' || !now.visit) return;
            if (time - shown < GESTURE_WAIT) return;
            shown = time;
            const { id, visitId } = now.visit;
            live.send({
                type: 'gesture',
                topic: `alley:${id}`,
                visitId,
                gesture,
            });
        },
        /** Returns the way to leave. */
        start() {
            release = [live.listen(heard), live.hold()];
            clock = setInterval(tell, TICK);
            // React starts effects twice in development; only the second one enters.
            enterLater(0);
            return () => {
                turn++;
                clearTimeout(retry);
                clearInterval(clock);
                const { visit } = now;
                forget();
                release.forEach((undo) => undo());
                if (visit) leaveAlley(visit).catch(() => {});
                now = { state: 'entering' };
            };
        },
    };
}

export type StrollControl = ReturnType<typeof createStroll>;

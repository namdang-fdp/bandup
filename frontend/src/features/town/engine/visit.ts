import { wrap } from './neighbours';
import { ease } from './player';
import { repliesTo, tomSays, type Reply } from './script';
import {
    newStory,
    PARTS,
    tell,
    type Drink,
    type Story,
    type StoryEvent,
} from './story';
import { BODY, type Bar, type Place } from './walk';

/*
 * Tom in the café: when he comes, where he walks, and what you do for him.
 * `story.ts` says what happens, `script.ts` in which words; this one has the clock and the floor plan.
 */

/** Seconds. */
const COMES = 10;
const GIVES_UP = 180;
const QUIET = 20;
export const WAVE = 1.9;
export const SIP = 1.8;
const POINT = 3;
/** So long an answer cannot be chosen: nobody has read it yet. */
const UNREAD = 0.4;
/** How long a sentence stays when there is no answer to wait for. */
const reading = (line = '') => 1.5 + line.length * 0.06;

/** Metres, and metres a second. */
const PACE = 1.5;
/** He stops when you are this near, and this little to the side. */
const STOP = 0.7;
const SIDE = 0.45;
const TALK = 3;
const REACH = 0.9;
/** The counter is towards -z. */
const COUNTER = Math.PI;

export type Gesture = 'wave' | 'think' | 'point' | 'nod' | 'look' | 'sip';

export type Guest = {
    x: number;
    z: number;
    face: number;
    /** How far his head is turned to you. */
    turn: number;
    /** Like those of the player. */
    stride: number;
    pace: number;
    gesture?: Gesture;
    /** Seconds since that began. */
    since: number;
    glass?: Drink;
};

/** What the page shows. A new one whenever it changes, never the same one changed. */
export type Talk = {
    /** What Tom says, and what you said before that. */
    line?: string;
    yours?: string;
    /** What the number keys choose from. */
    replies?: readonly string[];
    brewing?: keyof Drink;
    /** What E does here, or where to go. */
    offer?: 'brew' | 'remake' | 'serve' | 'toBrew' | 'toServe';
    /** The number keys are for the two of you, not for the sky. */
    busy: boolean;
};

const between = (at: number, a: number, b: number) => at >= a && at <= b;
const away = (you: { x: number; z: number }, [x, z]: Bar['till']) =>
    Math.hypot(you.x - x, you.z - z);

function same(a: Talk, b: Talk) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every(
        (key) => a[key as keyof Talk] === b[key as keyof Talk],
    );
}

export function createVisit(
    bar: Bar,
    /** The first visit is always the same for the same seed. */
    seed: number,
    /** Less motion: he appears where he is needed. */
    calm = false,
) {
    let next = seed;
    let story: Story | undefined;
    /** Seconds since you first stood behind the counter. */
    let waited: number | undefined;
    let alone = 0;
    /** Seconds since the story moved on. */
    let since = 0;
    let line: string | undefined;
    let yours: string | undefined;
    let replies: { all: Reply[]; texts: string[] } = { all: [], texts: [] };
    /** Seconds since you could first see them. */
    let seen = 0;
    /** Not to be seen before he is through the door. */
    let here = false;
    let path: Bar['till'][] = [];
    let mixing: Partial<Drink> | undefined;
    let carried: Drink | undefined;
    let chosen: number | undefined;
    let talk: Talk = { busy: false };
    const tom = { x: 0, z: 0, face: 0, turn: 0, stride: 0, pace: 0 };

    const atWork = (you: { x: number; z: number }) =>
        between(you.x, bar.behind.x0, bar.behind.x1) &&
        between(you.z, bar.behind.z0, bar.behind.z1);

    function show(now: Story) {
        since = 0;
        line = tomSays(now);
        const all = repliesTo(now);
        replies = { all, texts: all.map(({ text }) => text) };
    }

    function on(event: StoryEvent, said?: string) {
        if (!story) return;
        const now = tell(story, event);
        if (now === story) return;
        const { step } = story;
        story = now;
        yours = said;
        show(now);
        if (now.step === step) return;
        mixing = carried = undefined;
        if (now.step === 'wait')
            path = away(tom, bar.pickup) < 0.1 ? [] : [bar.aisle, bar.pickup];
        else path = now.step === 'leave' ? [bar.entry, bar.door] : [];
    }

    function come() {
        story = newStory(next++);
        yours = undefined;
        show(story);
        [tom.x, tom.z] = bar.door;
        Object.assign(tom, { face: COUNTER, turn: 0, stride: 0, pace: 0 });
        path = [bar.entry, bar.till];
        here = false;
    }

    /** One step along `path`. Tells whether he is where he wants to be. */
    function walk(dt: number, you?: { x: number; z: number }) {
        const goal = path[0];
        if (!goal) return true;
        if (calm) {
            const end = path.at(-1)!;
            // Never where you are standing
            if (you && away(you, end) < STOP) return false;
            [tom.x, tom.z] = end;
            tom.face = COUNTER;
            path = [];
            return true;
        }
        const way = Math.atan2(goal[0] - tom.x, goal[1] - tom.z);
        tom.face = wrap(tom.face + wrap(way - tom.face) * ease(8, dt));
        const [dx, dz] = you ? [you.x - tom.x, you.z - tom.z] : [0, 0];
        const ahead = dx * Math.sin(way) + dz * Math.cos(way);
        const beside = Math.abs(dx * Math.cos(way) - dz * Math.sin(way));
        const blocked = ahead > 0 && Math.hypot(dx, dz) < STOP && beside < SIDE;
        // He turns first, then he goes.
        const want = blocked ? 0 : Math.max(0, Math.cos(way - tom.face));
        tom.pace += (want - tom.pace) * ease(blocked ? 40 : 9, dt);
        const left = away(tom, goal);
        const far = Math.min(left, tom.pace * PACE * dt);
        tom.x += Math.sin(way) * far;
        tom.z += Math.cos(way) * far;
        tom.stride += far * 6.2;
        if (left - far < 0.02) path = path.slice(1);
        return false;
    }

    /** What your keys do. */
    function work(
        you: { x: number; z: number; seated: boolean },
        use: boolean,
        key?: number,
    ) {
        if (story?.step !== 'wait') return;
        const brewing = !you.seated && away(you, bar.brew) < REACH;
        if (!brewing) mixing = undefined;
        if (use && brewing) {
            mixing = mixing ? undefined : {};
            carried = undefined;
        } else if (use && talk.offer === 'serve' && carried)
            on({ type: 'served', glass: carried });
        else if (mixing && key !== undefined) {
            const part = missing(mixing);
            const option = PARTS[part][key];
            if (option === undefined) return;
            const now = { ...mixing, [part]: option };
            if (Object.keys(now).length < 3) mixing = now;
            else {
                carried = now as Drink;
                mixing = undefined;
            }
        }
    }
    const missing = (drink: Partial<Drink>) =>
        (Object.keys(PARTS) as (keyof Drink)[]).find(
            (part) => !(part in drink),
        )!;

    function gesture(): Gesture | undefined {
        const { step, said, doubts } = story!;
        if (step === 'leave') return since < WAVE ? 'wave' : undefined;
        if (path.length) return undefined;
        if (step === 'ask') return !said && since < WAVE ? 'wave' : undefined;
        if (step === 'waver') {
            if (doubts[0] !== 'other') return 'think';
            return since < POINT ? 'point' : undefined;
        }
        if (step === 'order') return 'nod';
        if (step === 'wait') return talk.line ? undefined : 'look';
        return step === 'taste' && since < SIP ? 'sip' : undefined;
    }

    function look(you?: { x: number; z: number; seated: boolean }): Talk {
        if (!you || !story || story.step === 'gone' || !here)
            return { busy: false };
        const { step } = story;
        const tasting = step === 'taste' && since < SIP;
        /** Nothing to answer, so it goes away by itself. */
        const passing = step === 'wait' || step === 'leave';
        const over = passing && since > reading(line);
        const shown: Talk = {
            busy: atWork(you),
            line: tasting || over ? undefined : line,
            yours: tasting || over ? undefined : yours,
        };
        if (mixing) return { ...shown, brewing: missing(mixing), busy: true };
        if (
            replies.texts.length &&
            !tasting &&
            Math.hypot(you.x - tom.x, you.z - tom.z) < TALK
        ) {
            shown.replies = replies.texts;
            shown.busy = true;
        }
        if (step === 'wait' && !you.seated) {
            if (away(you, bar.brew) < REACH)
                shown.offer = carried ? 'remake' : 'brew';
            else if (!carried) shown.offer = 'toBrew';
            else
                shown.offer =
                    !path.length && away(you, bar.serve) < REACH
                        ? 'serve'
                        : 'toServe';
        }
        return shown;
    }

    return {
        /** Call it once a frame, without `you` while you are outdoors. `use` is a press of E. */
        step(
            elapsed: number,
            you: { x: number; z: number; seated: boolean } | undefined,
            use: boolean,
        ) {
            // Time stops while the page is hidden.
            const dt = Math.min(elapsed, 0.1);
            const key = chosen;
            chosen = undefined;
            if (!you) {
                mixing = carried = undefined;
                if (story?.step === 'gone') story = undefined;
                if (!story) waited = undefined;
            } else if (atWork(you)) waited ??= 0;

            if (!story && waited !== undefined) {
                waited += dt;
                if (waited >= COMES) come();
            }
            if (story && story.step !== 'gone') {
                since += dt;
                alone = you && atWork(you) ? 0 : alone + dt;
                if (you) {
                    const reply =
                        key !== undefined && talk.replies && seen >= UNREAD
                            ? replies.all[key]
                            : undefined;
                    if (reply) {
                        alone = 0;
                        const { text, ...what } = reply;
                        on({ type: 'said', ...what }, text);
                    } else work(you, use, key);
                }
                if (alone >= GIVES_UP) on({ type: 'away' });
                const { step } = story;
                if (step === 'order' && since >= reading(line))
                    on({ type: 'spoken' });
                if (step === 'taste' && since >= SIP + QUIET)
                    on({ type: 'silence' });

                // First he says goodbye, and without walking there is no time to read it later.
                const bye = calm ? reading(line) : WAVE;
                const stays = step === 'leave' && since < bye;
                const there = !stays && walk(dt, you);
                if (path.length === 0 || stays) {
                    tom.pace *= 1 - ease(12, dt);
                    if (calm || tom.pace < 0.01) tom.pace = 0;
                    if (!calm)
                        tom.face = wrap(
                            tom.face + wrap(COUNTER - tom.face) * ease(8, dt),
                        );
                }
                here ||= calm ? there : tom.z < bar.door[1] - 0.1;
                const near = you && Math.hypot(you.x - tom.x, you.z - tom.z);
                const turn =
                    calm || !you || near! > TALK * 1.5
                        ? 0
                        : wrap(
                              Math.atan2(you.x - tom.x, you.z - tom.z) -
                                  tom.face,
                          );
                const most = Math.max(-1.1, Math.min(1.1, turn));
                tom.turn = calm
                    ? 0
                    : tom.turn + (most - tom.turn) * ease(6, dt);
                if (there && step === 'arrive') on({ type: 'arrived' });
                if (there && step === 'leave') on({ type: 'out' });
            }

            const now = look(you);
            seen = now.replies === talk.replies ? seen + dt : 0;
            if (!same(now, talk)) talk = now;
        },
        /** An answer, or what goes into the glass, counted from 0. Takes effect in the next frame. */
        choose(index: number) {
            chosen = index;
        },
        get talk() {
            return talk;
        },
        get tom(): Guest | undefined {
            if (!story || !here || story.step === 'gone') return undefined;
            return { ...tom, gesture: gesture(), since, glass: story.glass };
        },
        /** The same place with Tom in it, so you walk around him. */
        around(place: Place): Place {
            if (!story || !here || !place.bar || story.step === 'gone')
                return place;
            const him = [tom.x, tom.z, BODY] as const;
            return { ...place, circles: [...place.circles, him] };
        },
        /** In your hand. */
        get carried() {
            return carried;
        },
        /** What he asked for. Not for the page: remembering it is your part. */
        get order() {
            return story?.order;
        },
    };
}

export type Visit = ReturnType<typeof createVisit>;

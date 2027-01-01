/** The power cut, frame by frame: knocks, buckets of water, and the radio. Draws nothing. */
import type { MoodLight } from '@/features/town/engine/sky';
import { ease, type Input } from '@/features/town/engine/player';
import type { Line } from '../../../data/types';
import type { Shot, Sky, StreetEvent, Target } from '../../chapter';
import { lookAt, person, stand, turnTo, walkTo } from '../../engine/person';
import type { Walker } from '../../engine/walker';
import { count, limitOf, sentence, type Limit } from '../../logic/sentence';
import { angle, away, wrap, type Spot } from '../../logic/spot';
import {
    BUCKET,
    callers,
    goals,
    greetings,
    hints,
    night as said,
    placeOf,
    places,
    RADIO,
    round,
    talks,
    tapes,
    type Place,
    type Seeks,
} from '../data/night';
import { greet, knockAt, pin, type Night } from '../logic/night';
import { createRadio, type Radio, type RadioEvent } from '../logic/radio';

/** Seconds from Bu's words to the first lightning, and from that to the noodle seller's. */
const CUT = { after: 3.4, calls: 1.5 };
/**
 * A wrong door: the neighbour is up, the bucket tips, the water lands, and all is over. Between the
 * first and the third there is a good second to get away.
 */
export const WATER = {
    up: 0.35,
    tips: 1.35,
    lands: 1.75,
    over: 3.4,
    wide: 1.05,
    /** Metres from the ground to the sill that they lean over. */
    window: 2.45,
};
/** Seconds Bu is wet and slow, and how slow. */
const WET = { lasts: 4.5, pace: 0.55, shakes: 0.9 };
/** Seconds until somebody has opened, and they stay after their last words. */
const OPENS = 0.9;
const STAYS = 6;
/** Seconds they look at the theatre. All three do. */
const GLANCE = 1.6;
/** Seconds from the third sentence to the lights. */
const LIGHTS = 0.4;
/** Seconds the camera stays near after your question, unless you walk. */
const NEAR = 16;
/** Seconds without a word before the tape starts. */
const QUIET = 0.5;
const EAST = Math.PI / 2;
/** How near you come to an umbrella, from a point a little behind it. */
const AROUND = { back: 0.35, r: 0.78 };

const DARK: MoodLight = {
    sky: '#0f0b26',
    ambient: '#6f66cf',
    ambientPower: 0.24,
    sun: '#8796ff',
    sunPower: 0.07,
    sunAt: [10, 16, 12],
    lamp: 0,
    stars: 0,
    paint: '#3a3474',
};
const FLASH: MoodLight = {
    ...DARK,
    sky: '#c3ccff',
    ambient: '#cfd6ff',
    ambientPower: 0.75,
    sun: '#ffffff',
    sunPower: 0.95,
    paint: '#e6e9ff',
};
/** The same object as long as nothing changes. */
const SKIES: Record<'dark' | 'flash', Sky> = {
    dark: { mood: DARK },
    flash: { mood: FLASH },
};
/** When a strike of lightning is bright: two flashes, far fewer than three in a second. */
const isBright = (since: number) =>
    since < 0.1 || (since > 0.24 && since < 0.42);

/** Between the lamp post and the wall. */
const DOOR_SHOT: Shot = {
    still: {
        from: { x: 36.7, y: 1.95, z: 2.1 },
        at: { x: 38.3, y: 0.92, z: -2 },
    },
};
const BOOTH_SHOT: Shot = {
    still: {
        from: { x: 60.1, y: 1.95, z: 3 },
        at: { x: 60.95, y: 0.98, z: -1.2 },
    },
};
const THEATRE_SHOT: Shot = {
    still: {
        from: { x: 57.4, y: 1.5, z: 1.7 },
        at: { x: 80, y: 5.2, z: -0.5 },
    },
};

export type NightEvent =
    | RadioEvent
    /** The lights go out, or come back. */
    | { type: 'power'; on: boolean }
    | { type: 'bolt' }
    /** Water came down. */
    | { type: 'water'; hit: boolean; at: Spot }
    | { type: 'greets'; who: Seeks }
    | { type: 'radio' }
    | { type: 'board' };
export type NightNear = Target &
    (
        | { kind: 'door'; id: string }
        /** Who told you the way tells it again. */
        | { kind: 'caller'; id: Seeks }
        | { kind: 'radio' }
    );

const STILL = { x: 0, z: 0, run: false, jump: false, use: false };

export function createNight({
    start,
    change,
    walk,
    emit,
    random,
}: {
    start: Night;
    /** Something that a reload must not undo. */
    change: (night: Night) => void;
    walk: Walker;
    emit: (event: NightEvent | StreetEvent) => void;
    random: () => number;
}) {
    const { you } = walk;
    let night = start;
    let on = false;
    /** Seconds since it began. */
    let time = 0;
    /** Bu has said whom to look for. */
    let bridged = false;
    let cutIn: number | undefined;
    let callIn: number | undefined;
    let dark = start.step !== 'hoa' && start.step !== 'end';
    let bolt = Infinity;
    let boltIn = 9;
    let calm = false;
    let timed = true;
    /** The wrong door you are at, for so many seconds. */
    let soak: { place: Place; since: number; hit?: boolean } | undefined;
    let wet = 0;
    /** Bu asks only once whether this is a bath. */
    let bathed = false;
    /** Somebody has opened, for so many seconds. */
    let open: { who: Seeks; since: number } | undefined;
    let leaveIn: number | undefined;
    let asking: Seeks | undefined;
    let limit: Limit | undefined;
    /** They have shut once because you were too slow. Nobody does that twice. */
    const shut = new Set<Seeks>();
    let glance: { who: Seeks; left: number } | undefined;
    let radio: Radio | undefined;
    /** Seconds until you may turn it on: first he tells you about his shoes. */
    let radioIn = 0;
    let near: { who: Seeks; left: number } | undefined;
    let speaks = false;
    let quiet = 0;
    /** Seconds since the third sentence. */
    let end: number | undefined;
    let theatre = false;
    let dripIn = 0;

    const hoa = {
        ...person({ ...talks.hoa.they, z: -2.3, face: 0 }),
        mood: 'chatty' as 'chatty' | 'wary' | 'surprised',
    };
    const tu = {
        ...person({ ...talks.tu.they, face: 0 }),
        mood: 'sleepy' as 'sleepy' | 'proud' | 'shy',
        /** From 0, asleep below the sill, to 1. */
        up: 0,
    };

    const update = (next: Night) => {
        if (next === night) return;
        night = next;
        change(night);
    };
    const say = (...lines: Line[]) => emit({ type: 'say', lines });
    /** From a door, over the heads. */
    const call = (line: Line, from: Spot & { y: number }) =>
        emit({ type: 'say', lines: [line], from });
    const noise = (name: string, at: Spot) =>
        emit({ type: 'effect', name, at });

    const seeks = () =>
        night.step === 'hoa' || night.step === 'tu' ? night.step : undefined;
    function tellWay(again = false) {
        const who = seeks();
        if (!who) return;
        const line = (again ? said.again : said.clue)[who];
        // She has not gone in yet, so the words come from her.
        if (who === 'tu' && open?.who === 'hoa') say(line);
        else call(line, callers[who]);
    }

    function strike() {
        bolt = 0;
        boltIn = 8 + random() * 6;
        emit({ type: 'bolt' });
    }

    function* targets(): Generator<NightNear> {
        if (!on || !dark || asking || radio || soak || end !== undefined)
            return;
        const who = seeks();
        if (who) {
            for (const place of places)
                if (place.for === who && open?.who !== who)
                    yield {
                        kind: 'door',
                        id: place.id,
                        x: place.x,
                        z: place.z,
                        y: who === 'hoa' ? 1.5 : 1.3,
                        word: 'knock',
                    };
            const { x, z, y } = callers[who];
            if (who === 'hoa' || open?.who !== 'hoa')
                yield {
                    kind: 'caller',
                    id: who,
                    x,
                    z: who === 'hoa' ? z : -1.7,
                    y: y - 0.4,
                    word: who === 'hoa' ? 'talk' : 'knock',
                    over: 0.55,
                };
        }
        if (night.step === 'radio' && radioIn <= 0)
            yield {
                kind: 'radio',
                ...RADIO,
                z: RADIO.z + 0.45,
                over: 0.5,
                word: { en: 'Turn on', vi: 'Bật đài' },
                tells: true,
            };
    }

    function act(near: NightNear) {
        if (near.kind === 'caller') {
            tellWay();
            return;
        }
        if (near.kind === 'radio') {
            emit({ type: 'radio' });
            radio = createRadio({
                tapes: tapes.filter(
                    ({ who }) => night.pinned[who] === undefined,
                ),
                emit: hear,
                random,
            });
            leaveIn = undefined;
            return;
        }
        const place = places.find(({ id }) => id === near.id)!;
        noise('knock', near);
        const { night: next, right } = knockAt(night, near.id);
        update(next);
        if (!right) {
            soak = { place, since: 0 };
            return;
        }
        const who = place.for;
        open = { who, since: 0 };
        leaveIn = undefined;
        noise(who === 'hoa' ? 'gate' : 'notice', near);
        if (who === 'hoa') {
            Object.assign(hoa, { x: place.x, z: -2.3, face: 0 });
            hoa.mood = 'surprised';
        } else tu.mood = 'sleepy';
        say(said.opens[who]);
    }

    /** What the tape does, before anybody else hears of it. */
    function hear(event: RadioEvent) {
        if (event.type === 'strike') strike();
        if (event.type === 'pinned') {
            update(pin(night, event.who, event.sentence));
            tu.mood = 'proud';
        }
        if (event.type === 'notThat') {
            tu.mood = 'shy';
            say(said.notThat[event.who]);
        }
        if (event.type === 'rewind') tu.mood = 'sleepy';
        emit(event);
        if (event.type === 'heardAll') end = 0;
    }

    function water(dt: number) {
        if (!soak) return;
        const { place, since } = soak;
        const now = (soak.since += dt);
        const passes = (at: number) => since < at && now >= at;
        const { wakes } = place;
        const head = { x: place.x, z: -1.8, y: WATER.window + 1.1 };
        if (passes(WATER.up)) call(said.time[wakes], head);
        if (passes(WATER.lands)) {
            const hit = away(you, place) < WATER.wide;
            soak.hit = hit;
            emit({ type: 'water', hit, at: place });
            emit({ type: 'splash', at: place });
            if (hit) {
                wet = WET.lasts;
                noise('rustle', you);
                if (!bathed) say(said.wet);
                bathed = true;
            } else call(said.missed[wakes], head);
        }
        if (now < WATER.over) return;
        soak = undefined;
        const who = seeks();
        if (who && night.knocks[who] % 2 === 0) tellWay(true);
    }

    /** Never against the wall, always out to the street. */
    function slide() {
        for (const { x, z } of round) {
            const from = { x, z: z - AROUND.back };
            const far = away(you, from);
            if (far >= AROUND.r || !far) continue;
            you.x = from.x + ((you.x - from.x) / far) * AROUND.r;
            you.z = from.z + ((you.z - from.z) / far) * AROUND.r;
        }
    }

    /** Somebody is at the door, or pops up in the booth. */
    function visit(dt: number) {
        if (glance) {
            glance.left -= dt;
            if (glance.left <= 0) glance = undefined;
        }
        tu.up +=
            (Number(
                open?.who === 'tu' ||
                    night.step === 'radio' ||
                    end !== undefined,
            ) -
                tu.up) *
            ease(9, dt);
        tu.y = (tu.up - 1) * 0.95;
        for (const [who, own] of [
            ['hoa', hoa],
            ['tu', tu],
        ] as const)
            if (glance?.who === who) {
                turnTo(own, EAST, 9, dt);
                stand(own, dt);
            } else if (who === 'tu') lookAt(tu, you, dt, 0.8);
        if (!open) return;
        const { who } = open;
        const since = (open.since += dt);
        const { they, you: spot } = talks[who];
        if (who === 'hoa' && glance?.who !== 'hoa') {
            const goes = leaveIn !== undefined && leaveIn < 0.9;
            const to = goes ? { x: placeOf('hoa').x, z: -2.45 } : they;
            if (walkTo(hoa, to, 1.5, dt) && !goes) lookAt(hoa, you, dt, 0.8);
        }
        if (asking || since < OPENS) {
            // Out of the way, and both faces in the picture
            const k = ease(7, dt);
            you.x += (spot.x - you.x) * k;
            you.z += (spot.z - you.z) * k;
            you.face += wrap(angle(you, they) - you.face) * k;
        }
        if (since >= OPENS && !asking && night.step === who && !leaveIn) {
            asking = who;
            limit = shut.has(who)
                ? undefined
                : limitOf(greetings[who], false, timed);
            emit({ type: 'greets', who });
        }
        if (leaveIn === undefined) return;
        leaveIn -= dt;
        if (leaveIn > 0) return;
        leaveIn = undefined;
        if (who === 'hoa') noise('slam', placeOf('hoa'));
        open = undefined;
    }
    /** Too slow: they go in again. */
    function hurry(dt: number) {
        if (!asking || speaks || (open && open.since < OPENS + 1)) return;
        const { limit: next, over } = count(limit, dt);
        limit = next;
        if (!over) return;
        shut.add(asking);
        say(said.shuts[asking]);
        asking = undefined;
        leaveIn = 1.9;
    }

    function weather(dt: number) {
        bolt += dt;
        if (!dark) return;
        boltIn -= dt;
        // The radio has lightning of its own.
        if (boltIn <= 0 && !radio && !asking) strike();
        dripIn -= dt;
        if (dripIn > 0 || night.step === 'hoa') return;
        dripIn = 0.62;
        const far = away(you, BUCKET);
        if (far < 11 && !radio) noise(far < 5 ? 'drip' : 'dripFar', BUCKET);
    }

    function begin(dt: number) {
        time += dt;
        if (night.step === 'hoa' && !dark && end === undefined) {
            if (!bridged && time > 0.3 && !cutIn) {
                say(said.bridge);
                bridged = true;
            }
            if (bridged) cutIn ??= CUT.after;
            if (cutIn === undefined) return;
            cutIn -= dt;
            if (cutIn > 0) return;
            dark = true;
            strike();
            emit({ type: 'power', on: false });
            callIn = walk.torch ? CUT.calls : CUT.calls + 2.6;
            if (!walk.torch) {
                say(said.dark);
                emit({ type: 'teach', key: 'F' });
            }
        }
        if (callIn === undefined) return;
        callIn -= dt;
        if (callIn > 0) return;
        callIn = undefined;
        tellWay();
    }

    function finish(dt: number) {
        if (end === undefined) return;
        const before = end;
        end += dt;
        if (before < LIGHTS && end >= LIGHTS) {
            dark = false;
            emit({ type: 'power', on: true });
            emit({ type: 'board' });
            glance = { who: 'tu', left: 30 };
            say(said.carried, said.cannot);
        }
    }

    return {
        hoa,
        tu,
        targets,
        act,
        get on() {
            return on;
        },
        get night() {
            return night;
        },
        get dark() {
            return dark;
        },
        get soak() {
            return soak;
        },
        get wet() {
            return wet;
        },
        get open() {
            return open?.who;
        },
        get asking() {
            return asking;
        },
        get limit() {
            return limit;
        },
        get radio() {
            return end === undefined ? radio : undefined;
        },
        /** All three are caught, and you see them side by side. */
        get board() {
            return end !== undefined && end >= LIGHTS;
        },
        /** No flashes, and Bu does not shake. */
        setCalm(value: boolean) {
            calm = value;
        },
        timed(value: boolean) {
            timed = value;
            if (!value) limit = undefined;
        },
        /** Nam is gone. `told` is true when Bu is saying what comes next already. */
        begin(told = false) {
            if (on || night.step === 'end') return;
            on = true;
            bridged = told;
            if (told) cutIn = CUT.after;
            // You came back in the middle of it.
            if (night.step === 'tu') callIn = 1;
            if (night.step === 'radio') tu.up = 1;
            if (dark && !walk.torch) walk.toggleTorch();
        },
        /** Somebody is speaking: your time waits, and so does the tape. */
        talks(value: boolean) {
            speaks = value;
        },
        /** Somebody starts to say this. */
        line(line: Line) {
            if (line === said.clue.tu && open?.who === 'hoa') leaveIn = STAYS;
            if (line === said.shoes.hoa) hoa.mood = 'wary';
            if (line === said.clue.tu) {
                hoa.mood = 'chatty';
                glance = { who: 'hoa', left: GLANCE };
            }
            if (line === said.shoes.tu) {
                tu.mood = 'shy';
                radioIn = 0;
            }
            if (line === said.noHelp) glance = { who: 'tu', left: GLANCE };
            if (line === said.radio) tu.mood = 'proud';
            if (line === said.cannot) theatre = true;
        },
        /** Bu says whom it looks for. Returns whether that was right. */
        ask(id: Seeks, pieces: readonly string[]) {
            const question = greetings[id];
            const result = greet(night, id, pieces);
            const { right, reply } = result;
            const bu: Line = {
                who: 'bu',
                en: sentence(question, pieces),
                vi: right ? question.meaning : '',
            };
            update(result.night);
            const lines = [bu, reply];
            if (right) {
                asking = undefined;
                limit = undefined;
                near = { who: id, left: NEAR };
                lines.push(said.yourShoes, said.shoes[id]);
                if (id === 'hoa') {
                    hoa.mood = 'chatty';
                    // Whatever happened to her words, she goes in.
                    leaveIn = 24;
                    lines.push(said.clue.tu);
                } else {
                    tu.mood = 'proud';
                    // Whatever happens to his words
                    radioIn = 13;
                    lines.push(said.noHelp, said.radio);
                }
            } else if (id === 'hoa') hoa.mood = 'surprised';
            else tu.mood = 'shy';
            emit({ type: 'say', lines });
            walk.look();
            return { ...result, missed: result.night.missed[id] ?? 0 };
        },
        /** What your keys do to Bu, and how quickly. */
        input(keys: Input): Input {
            const holds =
                asking ||
                radio ||
                end !== undefined ||
                (open && open.since < OPENS);
            return holds ? STILL : keys;
        },
        get pace() {
            return wet > 0 ? WET.pace : 1;
        },
        step(keys: Input, dt: number) {
            if (!on) return;
            begin(dt);
            slide();
            weather(dt);
            water(dt);
            visit(dt);
            hurry(dt);
            if (wet > 0) {
                wet = Math.max(0, wet - dt);
                const since = WET.lasts - wet;
                // Shakes the water out of its fur
                if (!calm && since < WET.shakes)
                    you.face += Math.sin(since * 46) * 0.35;
            }
            if (radio && end === undefined) {
                if (keys.use) radio.press();
                quiet = speaks ? 0 : quiet + dt;
                radio.step(keys.x, dt, quiet < QUIET);
            }
            radioIn -= dt;
            if (near) near.left -= dt;
            if (near && (near.left <= 0 || you.speed > 0.6)) near = undefined;
            finish(dt);
        },

        // What the street reads
        get goal() {
            const caught = Object.keys(night.pinned).length;
            const all = goals(caught);
            if (!on || end !== undefined) return;
            if (!dark) return all.bridge;
            if (asking) return all.say;
            if (radio) return all.tape;
            return all[night.step as Seeks | 'radio'];
        },
        get busy() {
            return !!asking || !!radio || end !== undefined;
        },
        get sky() {
            if (!on || !dark) return;
            return !calm && isBright(bolt) ? SKIES.flash : SKIES.dark;
        },
        get shot(): Shot {
            if (theatre) return THEATRE_SHOT;
            const who = asking ?? near?.who;
            if (radio || end !== undefined || who === 'tu') return BOOTH_SHOT;
            return who === 'hoa' ? DOOR_SHOT : { zoom: 0.92 };
        },
        nudge(): Line {
            if (!walk.torch) return hints.torch;
            return night.step === 'end' ? hints.radio : hints[night.step];
        },
        hidesMeaning(line: Line) {
            const who = seeks();
            return (
                !!who && (line === said.clue[who] || line === said.again[who])
            );
        },
        probe: () => ({
            night,
            dark,
            soak: soak && { id: soak.place.id, since: soak.since },
            wet,
            open: open?.who,
            greets: asking,
            greetLimit: limit,
            radio: radio && {
                who: radio.who,
                sentence: radio.sentence,
                phase: radio.phase,
                needle: radio.needle,
                voice: radio.voice,
                clear: radio.clear,
                catches: radio.catches(),
                written: radio.written,
            },
            end,
        }),
    };
}
export type NightRun = ReturnType<typeof createNight>;

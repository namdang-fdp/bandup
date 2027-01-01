// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LATER, map, shut } from '@/features/journey/street/play-2/data/map';
import {
    booths,
    doors,
    greetings,
    obstacles,
    placeOf,
    places,
    talks,
    tapes,
    type Seeks,
} from '@/features/journey/street/play-2/data/night';
import { WATER } from '@/features/journey/street/play-2/engine/night';
import {
    createRun,
    type Event,
} from '@/features/journey/street/play-2/engine/run';
import {
    fresh,
    isOver,
    load,
    store,
} from '@/features/journey/street/play-2/logic/mission';
import {
    greet,
    knockAt,
    nightfall,
    pin,
    type Night,
} from '@/features/journey/street/play-2/logic/night';
import {
    createRadio,
    TIMES,
    WRITTEN_AFTER,
    type RadioEvent,
} from '@/features/journey/street/play-2/logic/radio';
import type { StreetEvent } from '@/features/journey/street/chapter';
import { sentence } from '@/features/journey/street/logic/sentence';
import type { Suspect } from '@/features/journey/data/types';
import { collide } from '@/features/town/engine/walk';
import { away, explore, squeezes } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const DT = 1 / 60;
const still = { x: 0, z: 0, run: false, jump: false, use: false };
const at = (step: Night['step'], more: Partial<Night> = {}): Night => ({
    ...nightfall(),
    step,
    ...more,
});

describe('the rules', () => {
    it('opens one door and one booth, and calls again after two wrong ones', () => {
        expect(places.filter(({ right }) => right).map(({ id }) => id)).toEqual(
            ['hoa', 'tu'],
        );
        let night = nightfall();
        const agains = ['rose', 'shutter', 'sky', 'rose'].map((id) => {
            const result = knockAt(night, id);
            night = result.night;
            expect(result.right).toBe(false);
            return result.again;
        });
        expect(agains).toEqual([false, true, false, true]);
        expect(knockAt(night, 'hoa').right).toBe(true);
        // Nobody is at home for a question that is not asked yet.
        expect(knockAt(night, 'tu')).toEqual({
            night,
            right: false,
            again: false,
        });
        expect(knockAt(at('tu'), 'hoa').right).toBe(false);
    });

    it('has one door with both the umbrella and the cat', () => {
        expect(
            doors
                .filter(
                    ({ umbrella, cat }) => umbrella?.color === 'magenta' && cat,
                )
                .map(({ id }) => id),
        ).toEqual(['hoa']);
    });

    it.each(['hoa', 'tu'] as const)('takes one word from %s', (id) => {
        const { pieces, answer, wrong } = greetings[id];
        for (const piece of pieces) {
            const { right, reply, night } = greet(at(id), id, [piece]);
            expect(right, piece).toBe(piece === answer[0]);
            expect(night.step === id, piece).toBe(!right);
            if (!right)
                expect(reply, piece).toBe(
                    wrong.find(
                        (each) => 'piece' in each && each.piece === piece,
                    )?.line,
                );
        }
        // The notebook calls after two wrong tries.
        const wrongs = pieces.filter((piece) => piece !== answer[0]);
        const first = greet(at(id), id, [wrongs[0]]);
        expect(first.help).toBe(false);
        expect(greet(first.night, id, [wrongs[1]]).help).toBe(true);
    });

    it('asks in whole sentences', () => {
        expect(
            Object.values(greetings).map((each) => sentence(each, each.answer)),
        ).toEqual([
            'Are you the neighbour whose umbrella is magenta?',
            'Is this the booth where you work every night?',
        ]);
    });

    it('ends with the third sentence, in any order', () => {
        let night = at('radio');
        for (const who of ['tu', 'nam'] as const) night = pin(night, who, 0);
        expect(night.step).toBe('radio');
        expect(pin(night, 'tu', 4).step).toBe('radio');
        expect(pin(night, 'hoa', 0).step).toBe('end');
    });
});

describe('the radio', () => {
    /** Plays until `done`, with the needle on the voice. `press` says when to press E. */
    function listen(
        press: (radio: ReturnType<typeof createRadio>) => boolean,
        { only = tapes, spoken = true, seconds = 400 } = {},
    ) {
        const events: RadioEvent[] = [];
        const radio = createRadio({
            tapes: only,
            emit: (event) => {
                events.push(event);
                if (event.type === 'tape' && spoken) radio.spoke(event.n);
            },
            random: () => 0.5,
        });
        for (let time = 0; time < seconds && !radio.over; time += DT) {
            radio.step(Math.sign(radio.voice - radio.needle), DT);
            if (press(radio)) radio.press();
        }
        return { radio, events };
    }
    const pins = (events: RadioEvent[]) =>
        events.flatMap((each) =>
            each.type === 'pinned' ? [[each.who, each.sentence]] : [],
        );

    it('catches what tells where they were, and only that', () => {
        expect(tapes.map(({ who, keys }) => [who, keys])).toEqual([
            ['nam', [3, 5]],
            ['hoa', [0, 4]],
            ['tu', [0, 4]],
        ]);
        for (const tape of tapes)
            tape.lines.forEach((_, i) => {
                const { events } = listen(
                    (radio) =>
                        radio.phase === 'line' &&
                        radio.sentence === i &&
                        // Not the end of the one before
                        (tape.keys.includes(i) ||
                            radio.catches() === undefined),
                    { only: [tape], seconds: 90 },
                );
                const own = events.find(
                    ({ type }) => type === 'pinned' || type === 'notThat',
                );
                expect(own?.type, `${tape.who} ${i}`).toBe(
                    tape.keys.includes(i) ? 'pinned' : 'notThat',
                );
            });
    });

    it('takes a sentence until a moment after its end', () => {
        const { events } = listen(
            (radio) => radio.phase === 'line' && radio.sentence === 4,
            { only: [tapes[0]] },
        );
        expect(pins(events)[0]).toEqual(['nam', 3]);
        expect(TIMES.late).toBeGreaterThan(TIMES.gap);
    });

    it('hears all three, and nobody begins with the answer', () => {
        const { radio, events } = listen(
            (each) => each.catches() !== undefined,
        );
        expect(radio.over).toBe(true);
        expect(pins(events)).toEqual([
            ['nam', 3],
            ['hoa', 4],
            ['tu', 4],
        ]);
        expect(events.at(-1)).toEqual({ type: 'heardAll' });
    });

    it('takes no sentence that the tape has jumped over', () => {
        const { radio } = listen(() => false, {
            only: [tapes[1]],
            seconds: 0.1,
        });
        expect(radio.sentence).toBe(1);
        expect(radio.catches()).toBeUndefined();
    });

    it('runs back two sentences, and writes all down from the third time', () => {
        const starts: number[] = [];
        let wrongs = 0;
        const { radio } = listen(
            (each) => {
                if (each.phase !== 'line' || each.sentence !== 2) return false;
                if (wrongs >= WRITTEN_AFTER) return false;
                expect(each.written).toBe(false);
                wrongs++;
                starts.push(each.sentence);
                return true;
            },
            { only: [tapes[1]], seconds: 25 },
        );
        expect(starts).toHaveLength(WRITTEN_AFTER);
        expect(radio.written).toBe(true);
    });

    it('goes round by itself, and waits for a voice that has not ended', () => {
        const { events } = listen(() => false, { seconds: 120 });
        expect(
            events.filter(({ type }) => type === 'rewind').length,
        ).toBeGreaterThan(2);
        const silent = listen(() => false, { spoken: false, seconds: 60 });
        expect(
            silent.events.filter(({ type }) => type === 'tape'),
        ).toHaveLength(1);
    });
});

describe('the whole evening after Nam', () => {
    const OLD =
        '{"v":1,"segment":"done","slip":true,"solved":["clock","bell","map","phone","tape","ribbon"],"missed":{},"lost":0,"fork":3,"time":300}';
    type Any = Event | StreetEvent;
    function start(night?: Night) {
        localStorage.setItem('bandup.journey.street', OLD);
        if (night) store.save({ ...load(), night });
        const events: Any[] = [];
        const run = createRun(load(), (event) => {
            events.push(event as Any);
            const own = event as Any;
            if (own.type === 'say')
                for (const line of own.lines) run.night.line(line);
            if (own.type === 'tape') run.night.radio?.spoke(own.n);
        });
        const wait = (seconds: number, keys = still) => {
            for (let time = 0; time < seconds; time += DT) run.step(keys, DT);
        };
        const until = (done: () => unknown, most = 60) => {
            for (let time = 0; time < most; time += DT) {
                if (done()) return;
                run.step(still, DT);
            }
            throw new Error('It never happened');
        };
        /** Stands before a door and presses E. */
        const knock = (id: string) => {
            const { x, z } = places.find((place) => place.id === id)!;
            run.walk.put({ x, z: z + 0.2 }, Math.PI);
            until(() => run.walk.near?.id === id, 20);
            run.step({ ...still, use: true }, DT);
        };
        return { run, events, wait, until, knock };
    }

    it('begins after an old game, and ends with three sentences', () => {
        const { run, events, until, knock } = start();
        expect(isOver(run.mission)).toBe(false);
        expect(run.done).toBe(false);
        until(() => run.night.dark, 10);
        for (const who of ['hoa', 'tu'] as Seeks[]) {
            knock(placeOf(who).id);
            until(() => run.night.asking === who, 10);
            expect(run.night.ask(who, greetings[who].answer).right).toBe(true);
        }
        expect(run.mission.night.step).toBe('radio');
        run.walk.put(talks.tu.you, 0);
        until(() => run.walk.near?.kind === 'radio', 10);
        run.step({ ...still, use: true }, DT);
        for (let time = 0; time < 200 && !run.done; time += DT) {
            const { radio } = run.night;
            run.step(
                {
                    ...still,
                    x: radio ? Math.sign(radio.voice - radio.needle) : 0,
                    use: radio?.catches() !== undefined,
                },
                DT,
            );
        }
        expect(run.done).toBe(true);
        until(() => run.night.board, 10);
        expect(run.night.dark).toBe(false);
        // Saved as it is: it opens with the last card.
        run.save();
        expect(isOver(load())).toBe(true);
        expect(events.filter(({ type }) => type === 'pinned')).toHaveLength(3);
    });

    it.each(['rose', 'shutter', 'sky'])(
        'throws water from %s, and lets you get away to both sides',
        (id) => {
            for (const x of [0, -1, 1]) {
                const { run, events, until, wait, knock } = start();
                until(() => run.night.dark, 10);
                knock(id);
                expect(run.night.soak?.place.id).toBe(id);
                // You see them first, and then you run.
                wait(WATER.up + 0.35);
                wait(1.2, { ...still, x, run: true });
                const water = events.find((each) => each.type === 'water');
                expect(water && 'hit' in water && water.hit, `${x}`).toBe(!x);
                expect(run.night.pace < 1).toBe(!x);
                wait(8);
                expect(run.night.pace).toBe(1);
                expect(run.night.soak).toBeUndefined();
            }
        },
    );

    it('shuts the door once when you are slow, and never again', () => {
        const { run, until, knock, wait } = start();
        until(() => run.night.dark, 10);
        knock('hoa');
        until(() => run.night.limit, 10);
        until(() => !run.night.asking, 90);
        wait(3);
        expect(run.night.open).toBeUndefined();
        knock('hoa');
        until(() => run.night.asking === 'hoa', 10);
        wait(120);
        expect(run.night.asking).toBe('hoa');
        expect(run.mission.night.step).toBe('hoa');
    });

    it('stops the time of a question while somebody talks', () => {
        const { run, until, knock, wait } = start();
        until(() => run.night.dark, 10);
        knock('hoa');
        until(() => run.night.limit, 10);
        const { left } = run.night.limit!;
        run.talks(true);
        wait(30);
        expect(run.night.limit?.left).toBe(left);
        run.talks(false);
        wait(1);
        expect(run.night.limit?.left).toBeLessThan(left);
    });

    it('lets you look for the voice while Mr. Tu still talks', () => {
        const { run, events, until, wait } = start(at('radio'));
        run.walk.put(talks.tu.you, 0);
        until(() => run.walk.near?.kind === 'radio', 10);
        run.talks(true);
        run.step({ ...still, use: true }, DT);
        const needle = run.night.radio!.needle;
        wait(0.5, { ...still, x: 1 });
        expect(run.night.radio!.needle).toBeGreaterThan(needle);
        wait(5, { ...still, use: true });
        expect(events.some(({ type }) => type === 'tape')).toBe(false);
        run.talks(false);
        wait(1);
        expect(events.some(({ type }) => type === 'tape')).toBe(true);
        expect(events.some(({ type }) => type === 'notThat')).toBe(false);
    });

    it('has no limit when you want none', () => {
        const { run, until, knock, wait } = start();
        run.timed(false);
        until(() => run.night.dark, 10);
        knock('hoa');
        until(() => run.night.asking === 'hoa', 10);
        wait(120);
        expect(run.night.asking).toBe('hoa');
    });

    it.each([
        ['tu', {}],
        ['radio', {}],
        ['radio', { pinned: { nam: 3 } as Partial<Record<Suspect, number>> }],
    ] as const)('goes on after a reload at %s', (step, more) => {
        const { run, until, wait } = start(at(step, more));
        expect(run.night.dark).toBe(true);
        expect(run.walk.torch).toBe(true);
        wait(3);
        expect(run.done).toBe(false);
        if (step !== 'radio') return;
        run.walk.put(talks.tu.you, 0);
        until(() => run.walk.near?.kind === 'radio', 10);
        run.step({ ...still, use: true }, DT);
        wait(1);
        expect(run.night.radio?.who).toBe('pinned' in more ? 'hoa' : 'nam');
    });

    it('keeps the meaning of a clue for those who have found the place', () => {
        const { run, events, until, wait } = start();
        until(() => run.night.dark, 10);
        wait(5);
        const clue = events
            .flatMap((each) => (each.type === 'say' ? each.lines : []))
            .find(({ who }) => who === 'vendor')!;
        expect(run.hidesMeaning(clue)).toBe(true);
        expect(start(at('tu')).run.hidesMeaning(clue)).toBe(false);
    });
});

it('has room on the street in the dark', () => {
    const place = {
        ...map.place,
        boxes: [
            ...map.place.boxes,
            ...obstacles,
            shut.shop,
            shut.backDoor,
            shut.plaza,
        ],
    };
    const known = explore(place);
    expect(known.escape).toBeUndefined();
    expect(squeezes(place, known)).toEqual([]);
    for (const spot of [...doors, ...booths, talks.hoa.you, talks.tu.you])
        expect(
            known.spots.some((each) => away(spot, each) < 0.6),
            JSON.stringify(spot),
        ).toBe(true);
    // Free ground after a reload
    for (const { x, z } of Object.values(LATER))
        expect(collide(place, x, z)).toEqual([x, z]);
});

it('starts a new game with Nam', () => {
    expect(fresh().segment).toBe('trail');
    expect(fresh().night).toEqual(nightfall());
});

// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BLAMED } from '@/features/journey/data/cast';
import { CAMERA, DEDUCTIONS, papers } from '@/features/journey/data/culprit';
import { SUSPECTS, type Suspect } from '@/features/journey/data/types';
import { load as loadProgress } from '@/features/journey/logic/progress';
import { limitOf, sentence } from '@/features/journey/street/logic/sentence';
import { away } from '@/features/journey/street/logic/spot';
import { shut } from '@/features/journey/street/data/street';
import {
    CALL,
    KEYS,
    PAPER_AT,
    PARTS,
    QUESTIONS,
    questionOf,
    questions,
} from '@/features/journey/street/play-4/data/case';
import {
    AT_DOOR,
    BEGIN,
    map,
    NEXT_TO,
    resume,
    SCREEN_STAND,
    things,
} from '@/features/journey/street/play-4/data/map';
import {
    behind,
    DOOR,
    ENTRY,
    HIDES,
    STOPS,
    wayTo,
} from '@/features/journey/street/play-4/data/yard';
import * as listen from '@/features/journey/street/play-4/logic/call';
import * as rules from '@/features/journey/street/play-4/logic/case';
import { createNap, NAP } from '@/features/journey/street/play-4/logic/nap';
import {
    CAMERA_AT,
    inStory,
    minuteOf,
    TAPE,
    wind,
    wound,
    type Tape,
} from '@/features/journey/street/play-4/logic/tape';
import {
    blow,
    drift,
    hung,
    isHigh,
    PERCHES,
} from '@/features/journey/street/play-4/logic/wind';
import { collide } from '@/features/town/engine/walk';
import { explore, squeezes } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const DT = 1 / 60;
const all = (culprit: Suspect): rules.Case => ({
    ...rules.fresh(culprit),
    segment: 'past',
    papers: [...SUSPECTS],
});

describe.each(SUSPECTS)('when it was %s', (culprit) => {
    it('has every time that matters on the papers', () => {
        for (const { who, text } of papers(culprit))
            expect(text).toContain(`8:${PAPER_AT[who!](culprit)}`);
    });

    it('builds exactly the sentences of culprit.ts', () => {
        for (const [i, id] of (['one', 'two', 'three'] as const).entries()) {
            const question = questionOf(culprit, id);
            const said = sentence(question, question.answer);
            expect(DEDUCTIONS[culprit][i].en.startsWith(said)).toBe(true);
            expect(question.full).toBe(DEDUCTIONS[culprit][i]);
        }
        expect(questionOf(culprit, 'camera').answer).toEqual([
            CAMERA[culprit].thing,
        ]);
    });

    it("takes can't have and couldn't have, and nothing else", () => {
        for (const question of questions(culprit)) {
            const { id, answer, pieces } = question;
            const at = (piece: string, by: string) =>
                answer.map((each) => (each === piece ? by : each));
            const right = (say: readonly string[]) =>
                rules.answer(all(culprit), id, say).right;
            expect(new Set(pieces).size).toBe(pieces.length);
            for (const piece of answer) expect(pieces).toContain(piece);
            expect(right(answer)).toBe(true);
            expect(right(at("can't have", "couldn't have"))).toBe(true);
            expect(right([...answer].reverse())).toBe(answer.length === 1);
            // Every other piece in every place
            for (const piece of pieces)
                for (const old of answer) {
                    if (answer.includes(piece)) continue;
                    if (piece === "couldn't have" && old === "can't have")
                        continue;
                    expect(right(at(old, piece)), `${id} ${piece}`).toBe(false);
                }
        }
    });

    it('puts each paper on one person at one minute', () => {
        for (const paper of SUSPECTS)
            for (const who of SUSPECTS)
                for (let minute = TAPE.from; minute <= TAPE.to; minute++) {
                    const { game, result } = rules.place(
                        all(culprit),
                        paper,
                        who,
                        minute,
                    );
                    const right =
                        paper === who && minute === PAPER_AT[who](culprit);
                    expect(result).toBe(
                        !right ? 'wrong' : who === culprit ? 'breaks' : 'fits',
                    );
                    expect(game.placed).toEqual(right ? [paper] : []);
                    expect(game.lost).toBe(right ? 0 : 1);
                }
    });

    it('has every shadow in its place when its paper needs it', () => {
        const place = explore(map.place);
        for (const who of SUSPECTS) {
            const at = inStory(who, PAPER_AT[who](culprit))!;
            // Still, and near enough to press E
            expect(at.pace).toBe(0);
            const near = Math.min(
                ...place.spots.map(([x, z]) => away({ x, z }, at)),
            );
            expect(near, who).toBeLessThan(1.25);
        }
    });

    it('blames somebody whose paper fits', () => {
        const who = BLAMED[culprit];
        expect(
            rules.place(all(culprit), who, who, PAPER_AT[who](culprit)).result,
        ).toBe('fits');
    });

    it('goes from the papers to the end, with every sentence wrong first', () => {
        let game = rules.fresh(culprit);
        expect(rules.watchTape(game)).toBe(game);
        for (const who of SUSPECTS) game = rules.find(game, who);
        game = rules.watchTape(game);
        expect(rules.asked(game)).toBeUndefined();
        for (const who of SUSPECTS)
            ({ game } = rules.place(game, who, who, PAPER_AT[who](culprit)));
        const order: string[] = [];
        const solve = () => {
            for (let id = rules.asked(game); id; id = rules.asked(game)) {
                const question = questionOf(culprit, id);
                const wrong = question.pieces.find(
                    (piece) => !question.answer.includes(piece),
                )!;
                for (const help of [false, id !== 'camera']) {
                    const result = rules.answer(game, id, [wrong]);
                    expect(result).toMatchObject({ right: false, help });
                    expect(result.game.segment).toBe(game.segment);
                    game = result.game;
                }
                ({ game } = rules.answer(game, id, question.answer));
                order.push(id);
            }
        };
        solve();
        expect(game.segment).toBe('gate');
        game = rules.goBehind(game);
        PARTS.forEach((lines, part) => {
            expect(game.part).toBe(part);
            // Without the words that matter he says it again.
            if (rules.misses(game, part))
                expect(rules.nextPart(game)).toBe(game);
            for (const line of lines)
                rules.wordsOf(line).forEach((_, word) => {
                    game = rules.hear(game, line, word);
                });
            game = rules.nextPart(game);
        });
        expect(game.segment).toBe('fill');
        solve();
        expect(game.segment).toBe('done');
        expect(order).toEqual(QUESTIONS);
    });
});

it('only tells who it was after the tape', () => {
    // What is asked about the call is the same in every game.
    const [nam, ...others] = SUSPECTS.map((who) => questions(who).slice(4));
    for (const other of others) expect(other).toEqual(nam);
});

describe('the saved game', () => {
    it('keeps the one it chose when there was none', () => {
        const { culprit } = rules.load();
        expect(loadProgress().culprit).toBe(culprit);
        for (let i = 0; i < 5; i++) expect(rules.load().culprit).toBe(culprit);
    });

    it('goes on, unless somebody else did it', () => {
        const { culprit } = loadProgress();
        const game = rules.find(rules.fresh(culprit), 'hoa');
        rules.store.save(game);
        expect(rules.load()).toEqual(game);
        const other = SUSPECTS.find((who) => who !== culprit)!;
        rules.store.save({ ...game, culprit: other });
        expect(rules.load()).toEqual(rules.fresh(culprit));
        rules.restart();
        expect(rules.store.load()).toEqual(rules.fresh(culprit));
    });
});

describe('the tape', () => {
    const hold = (tape: Tape, way: -1 | 1, seconds: number) => {
        for (let t = 0; t < seconds; t += DT) tape = wind(tape, way, DT);
        return tape;
    };
    const release = (tape: Tape) => {
        for (let t = 0; t < 1; t += DT) tape = wind(tape, 0, DT);
        return tape;
    };
    it('runs both ways, stops at its ends and rests on a full minute', () => {
        expect(hold(wound(), 1, 60).time).toBe(TAPE.to);
        expect(hold(wound(20), -1, 60).time).toBe(TAPE.from);
        const tape = release(hold(wound(), 1, 1.3));
        expect(tape.time).toBe(minuteOf(tape));
    });
    it('can be stopped at every minute with short holds', () => {
        let tape = wound();
        for (let minute = 1; minute <= TAPE.to; minute++) {
            tape = release(hold(tape, 1, 0.45));
            expect(tape.time).toBe(minute);
        }
    });
    it('takes less than eight seconds from end to end', () => {
        expect(hold(wound(), 1, 8).time).toBe(TAPE.to);
    });
    it('moves everybody without a jump', () => {
        for (const who of SUSPECTS) {
            let last = inStory(who, 0);
            for (let time = 0; time <= TAPE.to; time += 0.01) {
                const now = inStory(who, time);
                if (last && now) expect(away(last, now)).toBeLessThan(0.3);
                last = now;
            }
        }
    });
});

describe('the bill in the wind', () => {
    it('hangs still, then flies three times when you come near', () => {
        const far = { x: 0, z: 0, air: 0 };
        expect(drift(hung(), { ...PERCHES[0], air: 0 }, DT).result).toBe(
            undefined,
        );
        let bill = blow(hung());
        const fly = () => {
            for (let t = 0; t < 2; t += DT) bill = drift(bill, far, DT).bill;
        };
        for (let n = 1; n < PERCHES.length - 1; n++) {
            fly();
            expect(bill.n).toBe(n);
            const near = { ...PERCHES[n], x: PERCHES[n].x - 1, air: 0 };
            const { bill: next, result } = drift(bill, near, DT);
            expect(result).toBe('blown');
            bill = next;
        }
        fly();
        expect(isHigh(bill)).toBe(true);
        const under = { ...PERCHES.at(-1)!, air: 0 };
        expect(drift(bill, under, DT).result).toBeUndefined();
        expect(drift(bill, { ...under, air: 0.3 }, DT).result).toBe('caught');
    });
    it('can be caught wherever it goes', () => {
        const { spots } = explore(map.place);
        for (const perch of PERCHES)
            expect(
                Math.min(...spots.map(([x, z]) => away({ x, z }, perch))),
            ).toBeLessThan(0.8);
    });
});

describe('the book under his nose', () => {
    const turn = (nap: ReturnType<typeof createNap>, careful: boolean) => {
        const seen: string[] = [];
        for (let t = 0; t < 40; t += DT) {
            const { result } = nap.step(!careful || nap.phase === 'nap', DT);
            if (result && result !== 'page') seen.push(result);
            if (result === 'done') return { seen, t };
        }
        return { seen, t: Infinity };
    };
    it('is read in two naps by somebody who lets go', () => {
        const { seen, t } = turn(
            createNap(() => 0),
            true,
        );
        expect(seen).toEqual(['done']);
        expect(t).toBeLessThan(12);
    });
    it('is never read by somebody who does not', () => {
        const { seen, t } = turn(
            createNap(() => 0),
            false,
        );
        expect(t).toBe(Infinity);
        expect(new Set(seen)).toEqual(new Set(['caught']));
    });
    it('needs more than one nap', () => {
        expect(NAP.book).toBeGreaterThan(NAP.nap[0] + NAP.stir / 2);
    });
});

describe('the call', () => {
    const still = (spot: { x: number; z: number }) => ({ ...spot, speed: 0 });
    const back = -Math.PI / 2;
    it.each(PARTS.map((_, part) => part))(
        'hides you behind the scenery of part %i, where you hear every word',
        (part) => {
            const you = behind(part);
            const stop = STOPS[part];
            expect(away(you, stop)).toBeLessThan(listen.HEAR);
            for (let face = back - 0.4; face <= back + 0.4; face += 0.1)
                expect(
                    listen.sees('look', { ...stop, face }, still(you), HIDES),
                ).toBe(false);
            // Not while you move, and not next to it
            const looks = { ...stop, face: back };
            expect(
                listen.sees('look', looks, { ...you, speed: 2 }, HIDES),
            ).toBe(true);
            expect(
                listen.sees(
                    'look',
                    looks,
                    still({ x: stop.x - 3, z: 0.6 }),
                    HIDES,
                ),
            ).toBe(true);
            // He talks with his back to you.
            expect(
                listen.sees(
                    'talk',
                    stop,
                    still({ x: stop.x - 3, z: 0.6 }),
                    HIDES,
                ),
            ).toBe(false);
        },
    );
    it('hears you run and splash, but not in the thunder', () => {
        const caller = STOPS[0];
        const you = { x: caller.x - 4, z: 0 };
        const hears = (run: boolean, wet: boolean, thunder = false) =>
            listen.hearsYou(caller, you, { run, wet }, thunder);
        expect(hears(false, false)).toBe(false);
        expect(hears(true, false)).toBe(true);
        expect(hears(false, true)).toBe(true);
        expect(hears(true, true, true)).toBe(false);
    });
    it('says both lines of a part, and looks back after each', () => {
        for (const part of [0, 1, 2, 3]) {
            let caller = listen.arrives();
            const events: string[] = [];
            for (let t = 0; t < 40; t += DT) {
                const next = listen.tick(caller, part, true, DT);
                caller = next.caller;
                if (next.event) events.push(next.event);
                if (next.event === 'part') break;
            }
            const look = ['stir', 'look'];
            const looks = part > 1 ? [...look, ...look] : look;
            expect(events).toEqual([
                ...(part ? look : []),
                'line',
                ...looks,
                'line',
                ...looks,
                'part',
            ]);
        }
    });
    it('says a line again that was cut off, and walks on if he was walking', () => {
        const talk = { ...listen.arrives(), phase: 'talk', said: 1 } as const;
        let caller = listen.startle(talk);
        expect(caller.phase).toBe('stir');
        while (caller.phase !== 'talk')
            ({ caller } = listen.tick(caller, 0, true, DT));
        expect(caller).toMatchObject({ line: 0, said: 0 });
        caller = listen.startle(listen.arrives());
        while (caller.phase !== 'walk')
            ({ caller } = listen.tick(caller, 1, false, DT));
    });
    it('finds the words that matter in the lines', () => {
        for (const key of KEYS) {
            const words = rules.wordsOf(key.line);
            const found = rules.keyWords(key).map((i) => words[i]);
            expect(found.join(' ').replace(/[^\w' ]/g, '')).toBe(key.words);
        }
        expect(PARTS.flat()).toEqual(CALL.map((_, i) => i));
    });
});

describe('the map', () => {
    const closed = {
        ...map.place,
        boxes: [...map.place.boxes, shut.backDoor, shut.plaza],
    };
    const yard = { ...closed, spawn: { ...closed.spawn, ...ENTRY } };
    const known = { street: explore(closed), yard: explore(yard) };
    it('has no way out and no gap to get stuck in, here and there', () => {
        for (const [name, place] of [
            ['street', closed],
            ['yard', yard],
        ] as const) {
            expect(known[name].escape, name).toBeUndefined();
            expect(squeezes(place, known[name]), name).toEqual([]);
        }
    });
    it('lets you reach everything that E works on', () => {
        for (const [name, spot] of Object.entries(things))
            expect(
                Math.min(
                    ...known.street.spots.map(([x, z]) => away({ x, z }, spot)),
                ),
                name,
            ).toBeLessThan(1.1);
    });
    it('puts you on free ground', () => {
        for (const spot of [
            BEGIN,
            SCREEN_STAND,
            AT_DOOR,
            ENTRY,
            ...Object.values(NEXT_TO),
            ...PARTS.map((_, part) => behind(part)),
            ...PARTS.map((_, part) => resume('call', part)),
        ])
            expect(collide(closed, spot.x, spot.z)).toEqual([spot.x, spot.z]);
    });
    it('leads the caller around the scenery to every place', () => {
        for (const [part, stop] of STOPS.entries()) {
            const at = { ...(STOPS[part - 1] ?? stop) };
            for (let n = 0; n < 2000 && away(at, stop) > 0.05; n++) {
                const to = wayTo(part, at);
                const far = away(at, to);
                at.x += ((to.x - at.x) / far) * Math.min(far, 0.04);
                at.z += ((to.z - at.z) / far) * Math.min(far, 0.04);
                for (const [x0, x1, z0, z1] of HIDES)
                    expect(
                        at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1,
                    ).toBe(false);
            }
            expect(away(at, stop)).toBeLessThan(0.06);
        }
        const last = STOPS.at(-1)!;
        expect(HIDES.every(([x0]) => x0 < last.x && last.x < DOOR.x)).toBe(
            true,
        );
    });
});

it('gives no limit to the first sentence', () => {
    expect(limitOf(questionOf('nam', 'one'), false, true)).toBeDefined();
    expect(CAMERA_AT).toBe(12);
});

// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import { BLAMED, NAMES } from '@/features/journey/data/cast';
import { DEDUCTIONS, FOX_READS } from '@/features/journey/data/culprit';
import {
    save as saveProgress,
    fresh as newGame,
} from '@/features/journey/logic/progress';
import { SUSPECTS } from '@/features/journey/data/types';
import { judge, sentence } from '@/features/journey/street/logic/sentence';
import { within } from '@/features/journey/street/logic/spot';
import {
    BOARDS,
    CALLS,
    OPEN,
    PUPPETS,
    ROWS,
    TEASES,
    WAYS,
    behind,
} from '@/features/journey/street/play-boss/data/map';
import {
    forks,
    PROOFS,
    QUESTIONS,
    questionOf,
} from '@/features/journey/street/play-boss/data/talk';
import { map } from '@/features/journey/street/play-boss/data/theatre';
import * as rules from '@/features/journey/street/play-boss/logic/boss';
import * as falls from '@/features/journey/street/play-boss/logic/falls';
import {
    hiddenIn,
    isLit,
    LIGHT,
    quiet,
    search,
    sweep,
    TIMES,
} from '@/features/journey/street/play-boss/logic/lights';
import {
    begin,
    lengthOf,
    partAt,
    readOn,
} from '@/features/journey/street/play-boss/logic/reading';
import { explore } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const at = (stage: rules.Stage, more: Partial<rules.Boss> = {}) => ({
    ...rules.fresh('nam'),
    stage,
    ...more,
});

describe('shields', () => {
    it('only wrong English costs one, and a sign costs it once', () => {
        const game = at('duel');
        const { answer } = FOX_READS.nam;
        const first = rules.pull(game, 0);
        expect(first).toMatchObject({
            result: 'true',
            game: { shields: 2, round: 1, pulled: [0] },
        });
        expect(rules.pull(first.game, 0)).toEqual({ game: first.game });
        expect(rules.pull(first.game, answer)).toMatchObject({
            result: 'right',
            game: { shields: 3, round: 2, pulled: [] },
        });
    });

    it('without any the same round begins again, and what is won stays won', () => {
        let game = at('duel', { round: 2, shown: ['camera'], shields: 1 });
        game = rules.show(game, 'nam', 'note').game;
        expect(rules.isLost(game)).toBe(true);
        // Nothing works behind the curtain.
        expect(rules.show(game, 'nam', 'paper')).toEqual({ game });
        expect(rules.again(game)).toMatchObject({
            stage: 'duel',
            round: 2,
            shields: 3,
            shown: [],
            lost: 1,
        });
    });

    it('begins again with full shields when the page was closed meanwhile', () => {
        saveProgress(newGame('hoa'));
        rules.store.save({
            ...at('duel', { round: 3, shields: 0 }),
            culprit: 'hoa',
        });
        expect(rules.load()).toMatchObject({ round: 3, shields: 3 });
    });
});

describe.each(SUSPECTS)('when it was %s', (culprit) => {
    const game = (more: Partial<rules.Boss>) => ({
        ...at('duel', more),
        culprit,
    });

    it('takes only the sign that was changed', () => {
        const { parts, answer } = FOX_READS[culprit];
        expect(parts.map((_, i) => rules.pull(game({}), i).result)).toEqual(
            parts.map((_, i) => (i === answer ? 'right' : 'true')),
        );
    });

    it('wants the right one in the light, with the paper and the camera', () => {
        for (const who of SUSPECTS)
            for (const proof of PROOFS) {
                const { result, game: to } = rules.show(
                    game({ round: 2 }),
                    who,
                    proof,
                );
                const proves = proof === 'paper' || proof === 'camera';
                expect(result).toBe(
                    who !== culprit ? 'person' : proves ? 'one' : proof,
                );
                expect(to.shields).toBe(result === 'one' ? 3 : 2);
            }
        const one = rules.show(game({ round: 2 }), culprit, 'camera').game;
        expect(rules.show(one, culprit, 'camera')).toEqual({ game: one });
        expect(rules.show(one, culprit, 'paper')).toMatchObject({
            result: 'both',
            game: { round: 3, shields: 3 },
        });
        // And what the innocent hold up does fit.
        for (const who of SUSPECTS)
            expect(rules.paperOf(culprit, who).text).toBe(
                rules.paperOf(who === culprit ? culprit : BLAMED[who], who)
                    .text,
            );
    });

    it('takes the right sentences, and says why not to the others', () => {
        const clear = questionOf(culprit, 'clear');
        const name = NAMES[BLAMED[culprit]];
        expect(clear.full).toBe(DEDUCTIONS[culprit][2]);
        expect(clear.full!.en).toContain(sentence(clear, clear.answer));
        const say = (verb: string) =>
            judge(clear, [name, verb, 'at the door at 8:12']);
        expect(say("can't have been").right).toBe(true);
        expect(say('must have been').reply.en).toMatch(/agree with me/);
        expect(say("can't be").reply.en).toMatch(/I said 8:12/);

        const tell = questionOf(culprit, 'tell');
        expect(sentence(tell, tell.answer)).toBe(
            `${NAMES[culprit]} must have taken the parcel.`,
        );
        for (const who of SUSPECTS) {
            const pieces = [NAMES[who], 'must have', 'taken', 'the parcel'];
            expect(judge(tell, pieces).right).toBe(who === culprit);
        }
        for (const wrong of [
            [NAMES[culprit], "can't have", 'taken', 'the parcel'],
            [NAMES[culprit], 'must have', 'take', 'the parcel'],
            ['must have', NAMES[culprit], 'taken', 'the parcel'],
        ])
            expect(judge(tell, wrong)).toMatchObject({
                right: false,
                reply: { who: 'fox' },
            });
    });

    it('has every piece it needs', () => {
        for (const id of QUESTIONS) {
            const { pieces, answer, also = [], page } = questionOf(culprit, id);
            expect(new Set(pieces).size).toBe(pieces.length);
            for (const right of [answer, ...also])
                expect(right.every((piece) => pieces.includes(piece))).toBe(
                    true,
                );
            expect(page).toBeLessThan(3);
        }
    });
});

it('takes had to and has to at the door', () => {
    const door = questionOf('tu', 'door');
    expect(sentence(door, ['had to'])).toBe(
        'The caller said that everything had to be ready by nine.',
    );
    expect(
        ['had to', 'has to', 'have to', 'must to'].map(
            (piece) => judge(door, [piece]).right,
        ),
    ).toEqual([true, true, false, false]);
});

it('goes on only through the right way of each corner', () => {
    let game = at('chase');
    for (const [i, { right, wrong }] of forks.entries()) {
        for (const way of wrong) {
            expect(PUPPETS[way]).toBeDefined();
            expect(rules.turn(game, way)).toMatchObject({
                fork: i,
                detours: game.detours + 1,
            });
        }
        game = rules.turn(game, right);
        expect(game.fork).toBe(i + 1);
    }
    expect(forks).toHaveLength(CALLS.length);
    expect(forks).toHaveLength(TEASES.length);
    expect(rules.corner(at('chase'))).toMatchObject({ stage: 'chase' });
    expect(rules.corner(game)).toMatchObject({ stage: 'tell' });
});

describe('the lamps', () => {
    it('never shine on a place to hide on their rounds', () => {
        for (let time = 0; time < 80; time += 0.1)
            for (const open of OPEN) {
                const lamp = sweep(open, time);
                for (const row of ROWS)
                    for (const hide of row)
                        expect(
                            isLit(
                                behind(hide),
                                lamp,
                                hiddenIn(row, behind(hide)) !== undefined,
                            ),
                        ).toBe(false);
            }
    });

    it('leave you time to run across', () => {
        // Straight through at the speed of a run, whenever it is a good moment
        for (const open of OPEN) {
            let good = 0;
            for (let start = 0; start < 60; start += 0.25) {
                let seen = false;
                for (let t = 0; t < 1.3; t += 0.05) {
                    const lamp = sweep(open, start + t);
                    const x = open.x - 3 + t * 4.8;
                    seen ||= Math.hypot(x - lamp.x, -2 - lamp.z) < LIGHT;
                }
                good += Number(!seen);
            }
            expect(good / 240).toBeGreaterThan(0.25);
        }
    });

    it('go where he said, first to you and then to the other side', () => {
        let now = quiet(1);
        const named: number[] = [];
        for (let t = 0; t < 2 * 7.5; t += 0.05) {
            const { search: next, event } = search(now, 0, 0.05, () => 0.9);
            now = next;
            if (event === 'warn') named.push(now.at);
        }
        expect(named.slice(0, 2)).toEqual([0, 1]);
        // Long enough to run from one to the other
        const [a, b] = ROWS[1].map(behind);
        expect((Math.abs(a.z - b.z) + 1) / 4.8).toBeLessThan(TIMES.warn);
    });
});

describe('what falls', () => {
    const you = { x: 32, z: 0, face: 0, speed: 0 };
    it('shows its shadow for a second before it lands', () => {
        expect(falls.SHADOW).toBeGreaterThanOrEqual(1);
        let now = falls.clear(0);
        let time = 0;
        for (; ; time += 0.02) {
            const next = falls.fall(now, 99, you, BOARDS, 0.02, () => 0.5);
            now = next.falls;
            if (next.hit) break;
            expect(time).toBeLessThan(3);
        }
        expect(time).toBeGreaterThan(falls.SHADOW);
        expect(now.dizzy).toBe(falls.DIZZY);
    });

    it('never hits twice in a row, and stops when you have to think', () => {
        const random = createRandom(5);
        let now = falls.clear(0);
        const hits: number[] = [];
        for (let time = 0; time < 30; time += 0.02) {
            const next = falls.fall(now, 0.5, you, BOARDS, 0.02, random);
            now = next.falls;
            if (next.hit) hits.push(time);
        }
        expect(hits.length).toBeGreaterThan(3);
        for (const [i, hit] of hits.slice(1).entries())
            expect(hit - hits[i]).toBeGreaterThan(falls.DIZZY + 1);
        now = falls.noMore(now);
        for (let time = 0; time < 2; time += 0.02)
            now = falls.fall(now, undefined, you, BOARDS, 0.02, random).falls;
        expect(now.list).toEqual([]);
    });

    it('stays on the stage', () => {
        const edge = { x: 39.5, z: 3.2, face: 1, speed: 4.8 };
        const { falls: now } = falls.fall(
            falls.clear(0),
            1,
            edge,
            BOARDS,
            0.02,
            () => 0.99,
        );
        expect(within(BOARDS, now.list[0])).toBe(true);
    });
});

it('reads one part after the other, and again when nobody answers', () => {
    const { parts } = FOX_READS.hoa;
    let now = begin();
    const heard: number[] = [];
    for (let time = 0; time < 60; time += 0.05) {
        const { reading, begins } = readOn(parts, now, 0.05);
        now = reading;
        if (begins) break;
        const part = partAt(parts, now);
        if (heard.at(-1) !== part) heard.push(part);
    }
    expect(heard).toEqual([0, 1, 2, 3, 4, 5]);
    expect(now).toEqual({ time: 0, slow: true });
    expect(partAt(parts, { time: lengthOf(parts[0]) + 0.1, slow: true })).toBe(
        0,
    );
});

it('can be walked from the back door to under the roof', () => {
    const { spots, escape } = explore(map.place);
    expect(escape).toBeUndefined();
    const places = [
        ...ROWS.flat().map(({ area }) => area),
        ...Object.values(WAYS),
    ];
    for (const area of places)
        expect(spots.some(([x, z]) => within(area, { x, z }))).toBe(true);
});

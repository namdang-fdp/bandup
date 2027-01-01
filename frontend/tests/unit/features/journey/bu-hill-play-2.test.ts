// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { sentence } from '@/features/journey/street/logic/sentence';
import { verdict } from '@/features/journey/worlds/bu-hill/place/ask';
import {
    AT_TABLE,
    CAT_STEPS,
    people,
    TABLE,
} from '@/features/journey/worlds/bu-hill/play-2/data/map';
import {
    answers,
    said,
    turns,
} from '@/features/journey/worlds/bu-hill/play-2/data/talk';
import {
    createRun,
    type Event,
    type LineRun,
} from '@/features/journey/worlds/bu-hill/play-2/engine/run';
import {
    FULL,
    fresh,
    LOW,
    spill,
    store,
    wavesAt,
    type Saved,
} from '@/features/journey/worlds/bu-hill/play-2/logic/game';
import { player } from './bu-hill-tools';

beforeEach(() => localStorage.clear());
const ids = turns.map(({ id }) => id);
const start = (part: Partial<Saved> = {}) =>
    player<Event, LineRun>((emit) => createRun({ ...fresh(), ...part }, emit));
type Player = ReturnType<typeof start>;
/** Waits until the next one can be told something, and goes there. */
const open = (p: Player, n: number) => {
    const { whom, id } = turns[n];
    for (let i = 0; i < 60 && !p.run.mark; i++) p.wait(0.5);
    expect(p.run.mark).toBeDefined();
    p.reach('tell', whom, people[whom]);
    p.use();
    expect(p.run.asker.now?.id).toBe(id);
};
/** The pieces of a sentence, as somebody would lay them. */
const piecesOf = (n: number, says: string) => {
    const list: string[] = [];
    let rest = says.slice(0, -1).toLowerCase();
    while (rest) {
        const next = turns[n].pieces
            .filter((piece) => `${rest} `.startsWith(`${piece.toLowerCase()} `))
            .sort((a, b) => b.length - a.length)[0];
        expect(next, `${says}: ${rest}`).toBeTruthy();
        list.push(next);
        rest = rest.slice(next.length + 1);
    }
    return list;
};

describe('the orders of chapter 2', () => {
    it('take every right sentence, and nothing else', () => {
        for (const turn of turns) {
            for (const answer of [turn.answer, ...(turn.also ?? [])])
                expect(verdict(turn, answer).right).toBe(true);
            expect(verdict(turn, [turn.pieces[0]])).toMatchObject({
                right: false,
                line: turn.otherwise.line,
            });
        }
        expect(sentence(turns[0], turns[0].also![0])).toBe(
            'Give the mirror to Minh.',
        );
    });
    it.each(
        turns.flatMap((turn, n) =>
            turn.near!.map((near) => [near.says, n, near] as const),
        ),
    )('do what “%s” says, word for word', (says, n, near) => {
        const p = start({ done: ids.slice(0, n) });
        open(p, n);
        const result = p.run.answer(piecesOf(n, says));
        expect(result).toMatchObject({ right: false, line: near.line });
        expect(p.last()).toBe(near.line.en);
        expect(p.run.notes.now?.kind).toBe('near');
        // A rare sentence is not counted as a mistake.
        expect(p.run.game.missed[turns[n].id] ?? 0).toBe(
            near.line.en === 'Pass who what?' ? 0 : 1,
        );
        p.wait(4);
        expect(p.run.game.done).toHaveLength(n);
        expect(p.run.asker.now?.id).toBe(turns[n].id);
        expect(p.run.answer(turns[n].answer).right).toBe(true);
        expect(p.run.game.done).toHaveLength(n + 1);
    });
});

describe('the cat', () => {
    it('comes nearer every twelve seconds, but not before the first order', () => {
        const early = start();
        early.wait(40);
        expect(early.run.game.cat).toBe(0);
        const p = start({ done: ids.slice(0, 1) });
        p.wait(30);
        expect(p.run.game.cat).toBeGreaterThan(0);
        expect(p.run.game.cat).toBeLessThan(4);
    });
    it('only splashes, and the same order is open again', () => {
        const p = start({ done: ids.slice(0, 2), cat: CAT_STEPS - 1 });
        open(p, 2);
        p.run.answer(['pass']);
        expect(p.run.paw).toBeDefined();
        expect(p.run.asker.now).toBeUndefined();
        p.wait(4);
        expect(p.run.paw).toBeUndefined();
        expect(p.run.game).toMatchObject({ cat: 0, done: ids.slice(0, 2) });
        open(p, 2);
    });
    it('waits for somebody who plays without a limit', () => {
        const p = start({ done: ids.slice(0, 1) });
        p.run.timed(false);
        p.wait(60);
        expect(p.run.game.cat).toBe(0);
    });
});

describe('the water', () => {
    it('stays in when you walk, and spills when you run', () => {
        expect(spill(FULL, wavesAt(2.56 * 0.7), 20)).toBe(FULL);
        const after = spill(FULL, wavesAt(4.86 * 0.7), 1);
        expect(after).toBeLessThan(FULL);
        expect(spill(FULL, 1, 99)).toBeGreaterThan(0);
    });
    it('has to be filled again before you go on', () => {
        const p = start({ done: ids, part: 'carry', level: LOW - 0.1 });
        const { x } = p.run.walk.you;
        p.wait(1, { x: 1 });
        expect(p.run.walk.you.x).toBeCloseTo(x);
        expect(p.run.walk.near?.kind).toBe('water');
        p.wait(2.2, { hold: true });
        expect(p.run.game.level).toBeGreaterThan(LOW);
        p.wait(1, { x: 1 });
        expect(p.run.walk.you.x).toBeGreaterThan(x);
    });
});

describe('chapter 2', () => {
    it('hides who is meant until you have found out', () => {
        const p = start();
        expect(p.run.hidesMeaning(said.free)).toBe(true);
        open(p, 0);
        p.run.answer(turns[0].answer);
        expect(p.run.hidesMeaning(said.free)).toBe(false);
        expect(p.run.hidesMeaning(said.wet)).toBe(true);
    });

    it('can be finished, also with a reload after every step', () => {
        let p = start();
        const reload = () => {
            p.run.save();
            const saved = store.load();
            expect(saved).toEqual(p.run.game);
            p = player<Event, LineRun>((emit) => createRun(saved, emit));
        };
        for (const n of turns.keys()) {
            reload();
            open(p, n);
            p.run.answer(turns[n].answer);
        }
        reload();
        expect(p.run.game.part).toBe('carry');
        p.wait(1);
        p.run.walk.put(AT_TABLE, Math.PI);
        p.wait(0.2);
        reload();
        p.run.walk.put(AT_TABLE, Math.PI);
        p.reach('table', 'table', { ...TABLE, z: TABLE.z + 0.3 });
        p.use();
        expect(p.run.game.part).toBe('whose');
        reload();
        p.wait(7);
        expect(p.run.choosing).toBe(true);
        for (const { id, reply } of answers.filter((each) => each.reply)) {
            p.run.choose(id);
            expect(p.last()).toBe(reply!.en);
            expect(p.run.game.part).toBe('whose');
        }
        p.run.choose('yours');
        reload();
        p.wait(5);
        p.run.choose('yours');
        p.wait(40);
        expect(p.last()).toBe(said.same.en);
        expect(p.run.done).toBe(true);
    });
});

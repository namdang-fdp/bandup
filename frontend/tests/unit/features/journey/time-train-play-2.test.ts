// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sentence } from '@/features/journey/street/logic/sentence';
import { answerTo } from '@/features/journey/worlds/time-train/place/logic/ask';
import {
    BREAD,
    CUPS,
    KHOA,
    LIST,
    LOCKER,
    PICTURE,
    POT,
    RACK,
    SPOON,
    VY,
    WINDOW,
} from '@/features/journey/worlds/time-train/place/map';
import { HIDES } from '@/features/journey/worlds/time-train/play-2/data/map';
import {
    asks,
    CHANGES,
    meeting,
    rounds,
    said,
    same,
    thoughts,
    type Change,
} from '@/features/journey/worlds/time-train/play-2/data/talk';
import {
    createRun,
    type Event,
} from '@/features/journey/worlds/time-train/play-2/engine/run';
import {
    find,
    fresh,
    isTaken,
    sees,
    store,
    type Differences,
} from '@/features/journey/worlds/time-train/play-2/logic/game';
import { playerOf } from './time-train-player';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const play = (from?: Partial<Differences>) => {
    if (from) store.save({ ...fresh(), stage: 'find', ...from });
    return playerOf((emit) =>
        createRun(store.load(), emit as (e: Event) => void),
    );
};
type Player = ReturnType<typeof play>;

const SPOTS: Record<Change, number> = {
    suitcase: RACK.x,
    window: WINDOW.x,
    picture: PICTURE.x,
    bread: BREAD.x,
};
function touch(p: Player, id: Change) {
    p.go({ x: SPOTS[id], z: -0.75 });
    p.press();
    expect(p.run.asking.ask?.id).toBe(id);
}
function say(p: Player, id: keyof typeof asks) {
    expect(p.run.asking.answer(asks[id].answer)?.right).toBe(true);
}
function readList(p: Player) {
    p.go({ x: LIST.x, z: -0.75 });
    p.press();
    expect(p.run.reads).toBe(true);
    p.run.close();
}

describe('what has changed, in words', () => {
    it('takes every right way to say it, and no other', () => {
        for (const ask of Object.values(asks)) {
            for (const pieces of [ask.answer, ...(ask.also ?? [])])
                expect(answerTo(ask, pieces).right).toBe(true);
            for (const { pieces = [[ask.pieces[0]]], line, note } of ask.slips)
                for (const wrong of pieces)
                    expect(answerTo(ask, wrong)).toMatchObject({
                        right: false,
                        replies: [line],
                        note,
                    });
        }
        expect(sentence(asks.ticket, asks.ticket.answer)).toBe(
            "I haven't found my ticket yet.",
        );
    });
    it('only needs pieces that are there', () => {
        for (const { pieces, answer, also = [], slips } of Object.values(asks))
            for (const used of [
                answer,
                ...also,
                ...slips.flatMap(({ pieces: own = [] }) => own),
            ])
                for (const piece of used) expect(pieces).toContain(piece);
    });
    it('has one right answer for Khoa, and a reason for each', () => {
        expect(
            meeting.options.filter(({ right }) => right).map(({ en }) => en),
        ).toEqual(['Yes, we have.']);
        for (const { note } of meeting.options) expect(note.vi).not.toBe('');
    });
});

describe('the rules', () => {
    it('ends the search with the fourth thing', () => {
        const game = { ...fresh(), stage: 'find' as const };
        const all = CHANGES.reduce(find, game as Differences);
        expect(all.stage).toBe('vy');
        expect(find(find(game, 'bread'), 'bread').found).toEqual(['bread']);
        expect(find(fresh(), 'bread').found).toEqual([]);
    });
    it('lets him see what is before him in his own carriage', () => {
        const quang = { x: 15, z: 0, face: Math.PI / 2 };
        expect(sees(quang, { x: 18, z: 0.5 })).toBe(true);
        expect(sees(quang, { x: 12, z: 0 })).toBe(false);
        expect(sees(quang, { x: 14.2, z: 0 })).toBe(true);
        expect(sees(quang, { x: 21, z: 0 })).toBe(false);
    });
    it('takes you away every third time', () => {
        const taken = [0, 1, 2, 3, 4, 6].map((caught) =>
            isTaken({ ...fresh(), caught }),
        );
        expect(taken).toEqual([false, false, false, true, false, true]);
    });
});

describe('the chapter', () => {
    it('can be played from start to end, with a reload everywhere', () => {
        const p = play();
        expect(p.run.game.stage).toBe('compare');
        p.go({ x: 13.5, z: 0 });
        p.run.compare(true);
        expect(p.run.train).toMatchObject({ suitcase: 'aisle', sea: true });
        p.wait(1);
        p.run.compare(false);
        expect(p.run.game.stage).toBe('find');
        expect(p.run.train.suitcase).toBe('rack');

        p.reload();
        touch(p, 'suitcase');
        const wrong = ['somebody', 'have', 'moved', 'the suitcase'];
        expect(p.run.asking.answer(wrong)).toMatchObject({ right: false });
        // The photo comes up once more.
        expect(p.run.old).toBe(true);
        say(p, 'suitcase');
        expect(p.until(() => p.said(said.suitcase.en))).toBe(true);
        expect(
            p.until(() => p.run.asking.reason?.text === thoughts.hide, 20),
        ).toBe(true);
        expect(p.until(() => p.said(rounds[0].line.en), 20)).toBe(true);

        // Into the cart, until he is in the dining car
        p.go({ x: HIDES[2].x, z: 0.95 });
        p.press();
        expect(p.run.hidden).toBe(true);
        expect(p.until(() => p.run.quang.x > 22, 60)).toBe(true);
        expect(p.run.game.caught).toBe(0);
        p.press();
        expect(p.run.hidden).toBe(false);

        p.reload();
        expect(p.run.game.found).toEqual(['suitcase']);
        touch(p, 'window');
        say(p, 'window');
        p.until(() => p.run.asking.reason?.text === thoughts.window);
        store.save(p.run.game);
        p.reload();
        p.go({ x: KHOA.x, z: 0.3 });
        expect(p.until(() => p.run.asking.pick, 30)).toBeTruthy();
        expect(p.run.asking.say(1)).toMatchObject({ right: false });
        expect(p.run.game.met).toBe(false);
        p.run.asking.say(0);
        expect(p.run.game.met).toBe(true);

        // The rest without him
        store.save({ ...p.run.game, found: ['suitcase', 'window'] });
        p.reload();
        answerAll(p, 'picture');
        readList(p);
        answerAll(p, 'bread');
        expect(p.until(() => p.run.game.stage === 'vy', 20)).toBe(true);
        expect(p.until(() => p.said(said.helps.en), 30)).toBe(true);

        p.reload();
        p.go({ x: VY.x, z: 0.2 });
        p.press();
        say(p, 'vy');
        expect(p.until(() => p.run.game.stage === 'locker', 20)).toBe(true);
        p.reload();
        p.go({ x: LOCKER.x, z: -0.8 });
        p.press();
        expect(p.run.train.locker).toBe(true);
        expect(p.until(() => p.run.done, 40)).toBe(true);
        expect(p.said(said.lines.en)).toBe(true);
        expect(p.count('over')).toBe(1);
        expect(p.reload().done).toBe(true);
    });

    /** Goes there, and answers him on the way if he asks. */
    function answerAll(p: Player, id: Change) {
        for (let n = 0; n < 12 && !p.run.game.found.includes(id); n++) {
            if (p.run.asking.ask?.id === 'ticket') {
                say(p, 'ticket');
                p.until(() => p.run.mercy > 0, 20);
            }
            p.go({ x: SPOTS[id], z: -0.75 });
            p.press();
            if (p.run.asking.ask?.id === id) say(p, id);
            else p.until(() => p.run.asking.on, 6);
        }
        expect(p.run.game.found).toContain(id);
        p.wait(8);
    }

    it('wants the list read before the bread, and says why the rest is right', () => {
        const p = play({ found: [] });
        p.go({ x: BREAD.x, z: -0.75 });
        p.press();
        expect(p.run.asking.on).toBe(false);
        expect(p.run.asking.reason?.text).toBe(thoughts.noList);
        readList(p);
        p.reload();
        for (const [id, at] of [
            ['cups', CUPS],
            ['spoon', SPOON],
            ['soup', { x: POT.x + 0.35 }],
        ] as const) {
            p.go({ x: at.x, z: -0.75 });
            p.press();
            expect(p.run.asking.reason).toMatchObject({
                text: same[id].note,
                right: false,
            });
        }
        expect(p.said(said.list.en)).toBe(true);
        touch(p, 'bread');
        say(p, 'bread');
        expect(p.run.game.found).toEqual(['bread']);
    });

    it('asks for the ticket, and leaves you alone once you have answered', () => {
        const p = play({ found: ['suitcase'] });
        p.go({ x: 15, z: 0 });
        expect(p.until(() => p.run.asking.ask?.id === 'ticket', 60)).toBe(true);
        expect(p.said(said.caught.en)).toBe(true);
        const slip = ['I', "haven't", 'find', 'my ticket', 'yet'];
        expect(p.run.asking.answer(slip)?.right).toBe(false);
        say(p, 'ticket');
        expect(p.until(() => p.run.mercy > 80, 20)).toBe(true);
        expect(p.run.game).toMatchObject({ caught: 1, found: ['suitcase'] });
        // He stands right there and does not ask again.
        p.wait(20);
        expect(p.run.asking.on).toBe(false);
    });

    it('takes you to the first carriage the third time, and nothing is lost', () => {
        const p = play({ found: ['suitcase', 'window'], met: true, caught: 2 });
        p.go({ x: 15, z: 0 });
        p.until(() => p.run.asking.ask?.id === 'ticket', 60);
        say(p, 'ticket');
        expect(p.until(() => p.count('cut') === 1, 20)).toBe(true);
        expect(p.run.you.x).toBeLessThan(10);
        expect(p.run.game.found).toEqual(['suitcase', 'window']);
        p.go({ x: 9, z: 0 });
        expect(p.run.you.x).toBeGreaterThan(8);
    });

    it('goes where he says, and only then tells what it meant', () => {
        const p = play({ found: ['suitcase'] });
        p.go({ x: 45, z: 0 });
        const went: number[] = [];
        for (let n = 0; n < 5; n++) {
            const now = p.events.length;
            p.until(
                () => p.events.slice(now).some((e) => e.type === 'there'),
                60,
            );
            went.push(Math.floor(p.run.quang.x / 10) + 1);
            expect(p.run.hidesMeaning(rounds[n % 4].line)).toBe(false);
        }
        expect(went).toEqual([2, 3, 4, 1, 2]);
    });
});

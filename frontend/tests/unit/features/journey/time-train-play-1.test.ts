// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerTo } from '@/features/journey/worlds/time-train/place/logic/ask';
import { CORDS, KHOA } from '@/features/journey/worlds/time-train/place/map';
import {
    asks,
    misses,
    PHOTOS,
    said,
    told,
    WITNESSES,
    type PhotoId,
    type Witness,
} from '@/features/journey/worlds/time-train/play-1/data/talk';
import {
    createRun,
    walkerAt,
    type Event,
} from '@/features/journey/worlds/time-train/play-1/engine/run';
import {
    flash,
    fresh,
    keep,
    MOMENTS,
    store,
} from '@/features/journey/worlds/time-train/play-1/logic/game';
import { playerOf } from './time-train-player';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const play = () =>
    playerOf((emit) => createRun(store.load(), emit as (e: Event) => void));
type Player = ReturnType<typeof play>;

/** To the clock, through the tunnel and back. */
function tour(p: Player) {
    expect(p.go({ x: 27.2, z: -0.9 })).toBe(true);
    p.press();
    expect(p.until(() => p.run.dark !== undefined)).toBe(true);
    expect(p.until(() => p.run.game.stage === 'ask', 60)).toBe(true);
}
function ask(p: Player, who: Witness) {
    const { x, z } = p.run.people[who];
    p.go({ x, z: z + 1 });
    p.press();
    expect(p.run.asking.ask?.id).toBe(who);
}
function askAll(p: Player) {
    for (const who of WITNESSES) {
        ask(p, who);
        p.run.asking.answer(asks[who].answer);
        expect(p.until(() => p.run.game.asked.includes(who))).toBe(true);
    }
}
function borrow(p: Player) {
    p.go({ x: KHOA.x, z: -0.6 });
    p.press();
    expect(p.run.game.camera).toBe(true);
    const cord = CORDS[1];
    p.go({ x: cord.x, z: -0.9 });
    p.press();
    expect(p.until(() => p.run.game.stage === 'photos')).toBe(true);
}
/** All three, where and when they said. */
function shoot(p: Player, ids: readonly PhotoId[] = PHOTOS) {
    for (const id of ids) {
        // Out of the aisle
        const { x } = MOMENTS[id].spot;
        if (p.run.you.x > 21) p.straight({ x: p.run.you.x, z: 0.85 });
        if (id === 'box') {
            p.until(() => (p.run.dark ?? 0) > 11, 40);
            p.go({ x, z: 0.85 });
        } else {
            p.straight({ x: Math.max(21, p.run.you.x), z: 0 });
            p.straight({ x, z: 0.85 });
        }
        p.until(() => (p.run.dark ?? -1) >= MOMENTS[id].from + 0.3, 40);
        p.press();
        expect(p.run.game.photos).toContain(id);
    }
}

describe('the questions', () => {
    it('take every right way to ask, and no other', () => {
        for (const who of WITNESSES) {
            const { answer, also = [], slips } = asks[who];
            for (const pieces of [answer, ...also])
                expect(answerTo(asks[who], pieces)).toMatchObject({
                    right: true,
                    replies: [told[who]],
                });
            for (const { pieces = [['did']], line, note } of slips)
                for (const wrong of pieces)
                    expect(answerTo(asks[who], wrong)).toMatchObject({
                        right: false,
                        replies: [line],
                        note,
                    });
        }
    });
    it('only need pieces that are there', () => {
        for (const { pieces, answer, also = [], slips } of Object.values(asks))
            for (const used of [
                answer,
                ...also,
                ...slips.flatMap(({ pieces: own = [] }) => own),
            ])
                for (const piece of used) expect(pieces).toContain(piece);
    });
});

describe('a flash', () => {
    const game = { ...fresh(), stage: 'photos' as const };
    it('needs the right place at the right moment', () => {
        for (const id of PHOTOS) {
            const { spot, from, to } = MOMENTS[id];
            const before = PHOTOS.slice(0, PHOTOS.indexOf(id)).reduce(
                keep,
                fresh(),
            );
            expect(flash(before, spot, (from + to) / 2)).toEqual({
                kind: 'photo',
                id,
            });
            expect(flash(before, spot, from - 1).kind).toBe('early');
            expect(flash(before, { x: 5, z: 0 }, from + 1).kind).toBe('place');
        }
        expect(flash(game, MOMENTS.hand.spot, 7).kind).toBe('late');
    });
    it('keeps a photo once', () => {
        const one = keep(keep(game, 'slip'), 'hand');
        expect(one.photos).toEqual(['hand', 'slip']);
        expect(keep(one, 'slip')).toBe(one);
    });
});

describe('the chapter', () => {
    it('can be played from start to end, with a reload everywhere', () => {
        const p = play();
        tour(p);
        for (const line of [said.tunnel, said.hands, said.where, said.again])
            expect(p.said(line.en)).toBe(true);
        expect(p.run.you.x).toBeLessThan(3);

        p.reload();
        ask(p, 'an');
        const wrong = p.run.asking.answer(['what', 'were', 'you', 'doing']);
        expect(wrong).toMatchObject({ right: false, page: undefined });
        expect(p.run.asking.answer(['did'])).toMatchObject({ page: 1 });
        expect(p.run.game.missed.an).toBe(2);
        p.run.asking.answer(asks.an.answer);
        p.until(() => p.run.game.asked.includes('an'));

        p.reload();
        expect(p.run.game.asked).toEqual(['an']);
        for (const who of ['khoa', 'vy', 'quang'] as const) {
            ask(p, who);
            p.run.asking.answer(asks[who].answer);
            p.until(() => p.run.game.asked.includes(who));
        }
        expect(p.run.game.stage).toBe('borrow');
        p.reload();
        borrow(p);

        shoot(p, ['hand']);
        p.reload();
        expect(p.run.game.photos).toEqual(['hand']);
        shoot(p, ['slip', 'box']);
        expect(p.until(() => p.run.game.stage === 'review')).toBe(true);
        p.reload();
        expect(p.until(() => p.run.done)).toBe(true);
        expect(p.said(said.hook.en)).toBe(true);
        expect(p.count('over')).toBe(1);
        expect(p.reload().done).toBe(true);
    });

    it('takes all three photos in one tunnel, and hides what the words mean until then', () => {
        const p = play();
        tour(p);
        askAll(p);
        borrow(p);
        expect(p.run.hidesMeaning(told.an)).toBe(true);
        shoot(p);
        expect(p.run.hidesMeaning(told.an)).toBe(false);
        expect(p.run.hidesMeaning(told.vy)).toBe(false);
        expect(p.run.flashes).toBe(0);
    });

    it('loses a flash in the aisle, and never the game', () => {
        store.save({
            ...fresh(),
            stage: 'photos',
            asked: WITNESSES,
            camera: true,
        });
        const p = play();
        p.until(() => p.run.dark !== undefined, 20);
        p.go({ x: 20, z: 0 });
        expect(p.until(() => p.run.flashes === 2, 20)).toBe(true);
        expect(p.run.asking.reason?.text).toBe(misses.bumped);
        // Two at nothing
        p.press();
        p.until(() => p.run.sky.mood !== undefined && p.run.dark! > 12);
        p.press();
        expect(p.run.flashes).toBe(0);
        expect(p.until(() => p.run.gone, 20)).toBe(true);
        expect(p.run.game.failed).toBe(1);

        for (let n = 2; n < 4; n++) {
            p.go({ x: CORDS[1].x, z: -0.9 });
            p.press();
            p.until(() => !p.run.backwards && !p.run.gone, 10);
            expect(p.run.flashes).toBe(3);
            p.go({ x: 21, z: 1 });
            p.until(() => p.run.dark !== undefined, 20);
            expect(p.run.ghosts).toBe(n > 2);
            p.until(() => p.run.gone, 40);
            expect(p.run.game.failed).toBe(n);
        }
    });

    it('lets somebody walk from the seats to the clock and back', () => {
        expect(walkerAt(0)).toBe(12);
        expect(walkerAt(4)).toBeCloseTo(27.2);
        expect(walkerAt(10)).toBeLessThan(20);
        expect(walkerAt(17)).toBeUndefined();
    });
});

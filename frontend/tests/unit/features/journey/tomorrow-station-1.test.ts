// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sentence } from '@/features/journey/street/logic/sentence';
import { judge } from '@/features/journey/worlds/tomorrow-station/kit/words';
import {
    BOARD,
    FRONT,
    HAND,
    helpAt,
    ropeAt,
    SHELF,
    SHOPS,
    SPEAKER,
    TABLE,
    trayAt,
} from '@/features/journey/worlds/tomorrow-station/play-1/data/map';
import {
    HELPS,
    news,
    puzzles,
    RIGHT,
    said,
    TIMES,
    TRAYS,
    type NewsId,
} from '@/features/journey/worlds/tomorrow-station/play-1/data/talk';
import {
    createRun,
    LASTS,
} from '@/features/journey/worlds/tomorrow-station/play-1/engine/run';
import {
    fresh,
    store,
    TIME,
    type Game,
} from '@/features/journey/worlds/tomorrow-station/play-1/logic/game';
import { createPlayer, isRight, orders } from './tomorrow-station-tools';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (from: Partial<Game> = {}) =>
    createPlayer((emit) => createRun({ ...fresh(), ...from }, emit));
const NEWS: Partial<Game> = {
    stage: 'news',
    helped: [...HELPS],
    stored: true,
    met: true,
};
type Player = ReturnType<typeof begin>;
/** Does what you think the news is about, and looks at tomorrow. */
function act(player: Player, id: NewsId, set: string | number) {
    const { run, press, step } = player;
    if (id === 'wind') press(ropeAt(set as 'cafe'), 'rope', `${set}`);
    if (id === 'bus') {
        press({ x: BOARD.x, z: BOARD.z + 0.9 }, 'board');
        for (let i = 0; i < 9; i++) run.turn(-1);
        for (const time of TIMES) if (time < Number(set)) run.turn(1);
        run.setBoard();
    }
    if (id === 'bread') {
        press({ ...trayAt(set as 12), z: TABLE.z + 0.9 }, 'tray', `${set}`);
        press(FRONT, 'put');
    }
    expect(run.game.set).toBe(set);
    run.walk.put({ x: HAND.x, z: HAND.z + 0.5 });
    step();
    player.until(() => run.tomorrow, 5, { hold: true });
}
const listen = ({ press }: Player) =>
    press({ x: SPEAKER.x, z: SPEAKER.z + 0.9 }, 'speaker');

describe('the sentences', () => {
    it.each(HELPS)('takes every right order of %s and no other', (id) => {
        const puzzle = puzzles[id];
        for (const pieces of orders(puzzle.pieces)) {
            const { right, why, reply } = judge(puzzle, pieces);
            expect(right, pieces.join(' ')).toBe(isRight(puzzle, pieces));
            expect(why.vi).not.toBe('');
            expect(!!reply).toBe(!right);
        }
        expect(puzzle.pieces).toEqual(
            expect.arrayContaining([...puzzle.answer]),
        );
    });
    it('reads like the script', () => {
        expect(
            HELPS.map((id) => sentence(puzzles[id], puzzles[id].answer)),
        ).toEqual([
            'Those apples are going to fall!',
            "I'll carry that box for you.",
            'What are you doing tomorrow?',
            'The bus leaves at seven tomorrow.',
        ]);
    });
});

describe('the square', () => {
    it('can be played from the first apple to the card in the end', () => {
        const player = begin();
        const { run, press, until } = player;
        for (const id of HELPS) {
            press({ x: helpAt[id].x - 0.5, z: helpAt[id].z + 0.8 }, 'help', id);
            expect(run.asking).toBe(id);
            run.answer(puzzles[id].answer);
            expect(run.reason?.right).toBe(true);
            until(() => run.game.helped.includes(id));
            if (id === 'box') {
                expect(run.carries).toBe('box');
                press({ x: SHELF.x, z: SHELF.z + 0.9 }, 'shelf');
                expect(run.carries).toBeUndefined();
            }
        }
        until(
            () =>
                run.walk.near?.kind === 'khang' ||
                (run.walk.put({ x: 16.5, z: 0.4 }), false),
        );
        player.step({ use: true });
        until(() => run.game.stage === 'news');
        for (const id of ['wind', 'bus', 'bread'] as const) {
            listen(player);
            expect(run.card).toBe(id);
            act(player, id, RIGHT[id]);
            expect(run.tomorrow?.right).toBe(true);
            until(() => !run.tomorrow, LASTS + 1);
            expect(run.game.solved).toContain(id);
            expect(run.reason?.line).toBe(news[id].line);
        }
        expect(run.game.stage).toBe('end');
        press({ x: run.people.ba.x, z: run.people.ba.z + 0.9 }, 'ba');
        until(() => run.done);
        expect(player.said()).toEqual(
            expect.arrayContaining(
                [said.safe, said.hook, said.late, said.three].map(
                    ({ en }) => en,
                ),
            ),
        );
        expect(player.count('over')).toBe(1);
        expect(player.count('built')).toBe(4);
    });

    it('answers a wrong sentence, and lets you try again at once', () => {
        const { run, press, said: heard, events } = begin();
        press({ x: helpAt.apples.x - 0.5, z: helpAt.apples.z + 0.8 }, 'help');
        run.answer(['those apples', 'are', 'falling to']);
        expect(run.ready).toBe(true);
        expect(run.lost).toBe(2);
        expect(heard()).toContain('The apples are what?');
        run.answer(['are', 'those apples']);
        expect(events).toContainEqual({ type: 'help', page: 0 });
        run.answer(puzzles.apples.answer);
        expect(run.ready).toBe(false);
        expect(run.game.missed.apples).toBe(2);
    });
});

describe('the news', () => {
    const wrong = {
        wind: SHOPS.filter((id) => id !== 'bakery'),
        bus: TIMES.filter((time) => time !== 420),
        bread: TRAYS.filter((n) => n !== 20),
    };
    const before = { wind: [], bus: ['wind'], bread: ['wind', 'bus'] } as const;
    it.each(
        Object.entries(wrong).flatMap(([id, all]) =>
            all.map((set) => [id as NewsId, set] as const),
        ),
    )('shows what goes wrong: %s %s', (id, set) => {
        const player = begin({ ...NEWS, solved: [...before[id]] });
        const { run } = player;
        listen(player);
        act(player, id, set);
        expect(run.tomorrow?.right).toBe(false);
        player.wait(2.1);
        player.step({ use: true });
        expect(run.tomorrow).toBeUndefined();
        expect(run.reason).toMatchObject({ right: false });
        expect(run.game.solved).toEqual(before[id]);
        // Right after that the same one again
        act(player, id, RIGHT[id]);
        player.until(() => run.game.solved.includes(id), LASTS + 1);
    });

    it('is only in English until you have acted on it', () => {
        const { run } = begin(NEWS);
        expect(run.hidesMeaning(news.wind.line)).toBe(true);
        run.game.solved.push('wind');
        expect(run.hidesMeaning(news.wind.line)).toBe(false);
    });

    it('rings at noon, gives two more minutes, and keeps what is right', () => {
        const player = begin({ ...NEWS, solved: ['wind'], left: 1 });
        const { run } = player;
        listen(player);
        player.wait(2);
        expect(player.said()).toContain(said.bell.en);
        expect(run.game.left).toBeGreaterThan(TIME.more - 3);
        expect(run.game.solved).toEqual(['wind']);
        expect(run.goal).toBe(news.bus.goal);
    });
    it('does not count in the first round, in tomorrow, or without a limit', () => {
        const first = begin(NEWS);
        first.wait(3);
        expect(first.run.left).toBeUndefined();
        const player = begin({ ...NEWS, solved: ['wind'] });
        const { run } = player;
        run.timed(false);
        player.wait(3);
        expect(run.game.left).toBe(TIME.first);
        run.timed(true);
        listen(player);
        act(player, 'bus', 450);
        const { left } = run.game;
        player.wait(3);
        expect(run.game.left).toBe(left);
    });
});

it('goes on after a reload, wherever you were', () => {
    const player = begin({ ...NEWS, solved: ['wind'] });
    listen(player);
    player.press(ropeAt('books'));
    player.run.save();
    const again = createPlayer((emit) => createRun(store.load(), emit));
    expect(again.run.card).toBe('bus');
    expect(again.run.isNew).toBe(false);
    const carrying = begin({ helped: ['apples', 'box'] });
    expect(carrying.run.carries).toBe('box');
    const late = begin({
        ...NEWS,
        stage: 'end',
        solved: ['wind', 'bus', 'bread'],
    });
    late.press(
        { x: late.run.people.ba.x, z: late.run.people.ba.z + 0.9 },
        'ba',
    );
    late.until(() => late.run.done);
});

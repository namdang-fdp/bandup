/** The boss, frame by frame: the top of the tower, the way down, the pier, and a boat. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Text } from '../../../../data/types';
import type { Point, Run } from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    walkTo,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, type Spot } from '../../../../street/logic/spot';
import { count, createDesk, type DeskEvent } from '../../place/desk';
import type { Sheep } from '../../place/people';
import { MACHINE, TOP_Y, UP } from '../../place/tower';
import {
    BOARD,
    CIRCLE,
    COMPANION,
    DECK,
    HIS_END,
    map,
    SHIP,
    SPLASH,
    START,
    stay,
    WINDOWS,
} from '../data/map';
import {
    asks,
    calls,
    kind,
    nudges,
    pairs,
    rules,
    said,
    why,
    words,
    type AskId,
    type Rules,
} from '../data/talk';
import { PLUGS, store, type Game } from '../logic/game';
import { createArena, type Near } from './arena';
import { createChase } from './chase';

type Keys = Input & { hold?: boolean };
export type BossRun = ReturnType<typeof createRun>;

const EVENING: MoodLight = {
    sky: '#4a4379',
    ambient: '#a59ade',
    ambientPower: 0.6,
    sun: '#ffb98a',
    sunPower: 0.3,
    sunAt: [-12, 9, 8],
    lamp: 1,
    stars: 0,
    paint: '#b3aee0',
};
const evening = { mood: EVENING };
const HIM = {
    from: { x: 74, y: TOP_Y + 4.4, z: 8.6 },
    at: { x: 74, y: TOP_Y + 2.2, z: -5 },
};
const AWAY = {
    from: { x: SHIP.x + 4.4, y: 3.4, z: SHIP.z + 10.5 },
    at: { x: SHIP.x + 1.6, y: 1.9, z: SHIP.z - 4 },
};
const OVER_BOARD = {
    from: { x: SPLASH.x + 3, y: 5.2, z: 14 },
    at: { x: SPLASH.x + 1.4, y: 0.2, z: 3 },
};

export function createRun(
    start: Game,
    emit: (event: DeskEvent) => void,
    random: () => number = Math.random,
) {
    let game = start;
    const save = () => emit({ type: 'mission' });
    const desk = createDesk({
        emit,
        missed(id) {
            game = { ...game, missed: count(game.missed, id) };
            save();
            return game.missed[id];
        },
        hears: () =>
            game.stage === 'words' || game.stage === 'pairs'
                ? arena.hears()
                : true,
    });
    const change = (to: Partial<Game>) => {
        game = { ...game, ...to };
        save();
    };
    const effect = (name: string, at: Spot) =>
        emit({ type: 'effect', name, at });

    let telling = false;
    let greeted = false;
    /** What to do in this round is shown, and nothing happens before you have read it. */
    let card: Rules | undefined;
    /** Seconds since the horn flew into the water. */
    let sunk = game.stage === 'end' || game.stage === 'done' ? 99 : -1;
    /** What is written on the board. */
    let written: readonly string[] = [];
    let ticket = false;
    let ship = game.stage === 'done';
    let splash = false;

    const noise = person({ x: MACHINE.x, z: MACHINE.z + 0.55, face: 0 });
    const friends = {
        hanh: person({ ...WINDOWS.hanh, face: 0.5 }),
        kien: person({ ...WINDOWS.kien, face: 0.5 }),
        bao: person({ ...WINDOWS.bao, face: 0.5 }),
        yen: person({ ...CIRCLE.yen, face: -1 }),
    };
    const companion: Sheep = {
        ...COMPANION,
        y: 3 * UP,
        face: -1.3,
        stride: 0,
        pace: 0,
        eats: true,
    };

    const first = (): Spot => {
        const { stage } = game;
        if (stage === 'words' || stage === 'pairs') return START;
        if (stage === 'chase')
            return [
                { x: 69, z: 1 },
                { x: 56.9, z: 0 },
                { x: 41.4, z: 0 },
                { x: 33, z: 0 },
            ][game.passed.length];
        return stage === 'done' ? DECK : { x: -13.6, z: 0.4 };
    };
    const onTop = () => game.stage === 'words' || game.stage === 'pairs';
    const solids = (): Box[] => [
        ...(onTop() && arena.phase !== 'practice' ? [stay] : []),
        ...arena.solids(),
    ];
    const walk = createWalker<Near>(map, emit, {
        at: first(),
        solids,
        targets,
        act,
    });
    const { you } = walk;
    you.face = onTop() ? Math.PI : -Math.PI / 2;

    const arena = createArena({
        game: () => game,
        change,
        desk,
        walk,
        emit,
        random,
        won() {
            if (game.stage === 'words') {
                change({ stage: 'pairs', pair: 0, plugs: PLUGS });
                card = rules.pairs;
            } else {
                change({ stage: 'chase', passed: [] });
                card = rules.chase;
                emit({ type: 'tune' });
            }
        },
    });
    const chase = createChase({
        game: () => game,
        change,
        desk,
        walk,
        emit,
        noise,
        done() {
            change({ stage: 'quiet' });
            quiet();
        },
    });

    function* targets(): Generator<Near> {
        if (telling || card || desk.asking || desk.choosing) return;
        if (onTop()) yield* arena.targets();
        if (game.stage === 'chase') yield* chase.targets();
        if (game.stage !== 'quiet') return;
        if (!game.knows)
            yield {
                kind: 'him',
                i: 0,
                x: noise.x,
                z: noise.z,
                y: 1.4,
                over: 0.4,
                tells: true,
                word: { en: 'Talk to him', vi: 'Nói với ông' },
            };
        else
            yield {
                kind: 'board',
                i: 0,
                x: BOARD.x,
                z: BOARD.z + 0.5,
                y: 1.7,
                over: 0.4,
                tells: true,
                word: { en: 'Write on the board', vi: 'Viết lên bảng' },
            };
    }
    function act(near: Near) {
        if (near.kind === 'him')
            desk.choose(why, () => {
                change({ knows: true });
            });
        else if (near.kind === 'board')
            ask(game.solved.includes('loud') ? 'doctor' : 'loud');
        else if (onTop()) arena.act(near);
        else chase.act(near);
    }
    function ask(id: AskId) {
        desk.ask(asks[id], ({ right, text }) => {
            written = [...(id === 'doctor' ? written.slice(0, 1) : []), text];
            effect('write', you);
            if (!right) return;
            change({ solved: [...game.solved, id] });
            if (id === 'loud') desk.play('said', () => ask('doctor'));
            else
                desk.play('said', () =>
                    desk.choose(kind, () => desk.play('said', end)),
                );
        });
    }

    /* Before the first round */
    function greet() {
        telling = true;
        desk.play(0.8, [said.visitor], [said.quieter], [said.louder], () => {
            telling = false;
            change({ met: true });
            effect('storm', you);
            card = rules.words;
        });
    }
    /** The horn goes over the edge, and for the first time there is no sound at all. */
    function quiet() {
        telling = true;
        emit({ type: 'tune' });
        desk.play(
            () => {
                sunk = 0;
            },
            1,
            () => {
                splash = true;
                effect('splash', SPLASH);
                effect('water', SPLASH);
            },
            1.9,
            () => {
                splash = false;
            },
            0.4,
            [said.stopped],
            () => {
                telling = false;
            },
        );
    }
    function end() {
        change({ stage: 'end' });
        telling = true;
        emit({ type: 'tune' });
        effect('cheer', you);
        desk.play(
            0.6,
            [said.clinic],
            [said.free],
            [said.music],
            [said.sheep],
            [said.strange],
            () => {
                ticket = true;
                effect('rustle', you);
            },
            [said.ticket],
            [said.hat],
            () => {
                ticket = false;
            },
            [said.boat],
            () => {
                emit({ type: 'cut' });
                ship = true;
                walk.put(DECK, 0.3);
                emit({ type: 'tune' });
                effect('drizzle', DECK);
            },
            1.6,
            [said.birthday],
            () => effect('notice', DECK),
            4.2,
            () => {
                change({ stage: 'done' });
                emit({ type: 'over' });
            },
        );
    }

    /* The page was loaded again */
    const seen =
        game.stage === 'words'
            ? []
            : Object.values(words).map(({ heard }) => heard.id);
    for (const id of [
        ...seen,
        ...(onTop() ? [] : pairs.map(({ heard }) => heard.id)),
        ...(game.stage === 'chase'
            ? game.passed
            : onTop()
              ? []
              : Object.keys(calls)),
    ])
        desk.reveal(id);
    if (onTop() && game.met) {
        card = rules[game.stage === 'words' ? 'words' : 'pairs'];
        greeted = true;
    }
    if (game.stage === 'chase') card = rules.chase;
    if (!onTop() && game.stage !== 'chase')
        Object.assign(noise, { ...HIS_END, y: 0, face: 1.2 });
    if (game.stage === 'quiet') {
        if (game.solved.includes('loud'))
            written = ["You don't have to be loud all the time."];
        if (game.solved.includes('doctor'))
            desk.play(0.6, () =>
                desk.choose(kind, () => desk.play('said', end)),
            );
        sunk = 99;
    }
    if (game.stage === 'end') {
        telling = true;
        desk.play(0.6, end);
    }

    function others(dt: number) {
        const { stage } = game;
        if (onTop()) {
            Object.assign(noise, {
                x: MACHINE.x,
                z: MACHINE.z + 0.55,
                y: TOP_Y + 0.72,
                face: 0,
            });
            return;
        }
        if (stage === 'chase') {
            for (const who of ['hanh', 'kien', 'bao'] as const) {
                const one = friends[who];
                one.y = map.place.groundAt(one.x, one.z);
                lookAt(one, you, dt);
            }
            return;
        }
        if (stage === 'done') return;
        noise.y = 0;
        if (away(noise, HIS_END) > 0.1) walkTo(noise, HIS_END, 2, dt);
        else
            lookAt(
                noise,
                game.knows ? you : { x: you.x + 6, z: you.z + 9 },
                dt,
            );
        for (const who of ['yen', 'kien', 'hanh', 'bao'] as const) {
            const one = friends[who];
            const to = CIRCLE[who];
            one.y = 0;
            // They come over the bridge behind you.
            if (one.x > 0)
                Object.assign(one, { x: -5.5 + CIRCLE[who].z * 0.3, z: 0 });
            if (away(one, to) > 0.1) walkTo(one, to, 3.2, dt);
            else if (sunk > 2) lookAt(one, noise, dt);
            else stand(one, dt);
        }
    }

    const goals = {
        words: (n: number): Text => ({
            en: `Listen to what he shouts, and stand in the right place · ${n}/4`,
            vi: `Nghe ông hô gì rồi đứng đúng chỗ · ${n}/4`,
        }),
        pairs: (n: number): Text => ({
            en: `Both, either or neither? Do what he shouts · ${n}/3`,
            vi: `Cả hai, một, hay không cái nào? Làm theo lời ông · ${n}/3`,
        }),
        chase: {
            en: 'After him! Listen to your friends',
            vi: 'Đuổi theo ông! Nghe ba người bạn gọi',
        },
        him: {
            en: 'It is so quiet, and he looks frightened. Talk to him',
            vi: 'Im phăng phắc, mà trông ông sợ lắm. Tới nói với ông',
        },
        board: {
            en: 'He cannot hear. Write it on the board for him',
            vi: 'Ông không nghe được. Viết lên bảng cho ông đọc',
        },
    };

    return {
        walk,
        you,
        desk,
        arena,
        chase,
        noise,
        friends,
        companion,
        get game() {
            return game;
        },
        get card() {
            return card;
        },
        /** You have read it. */
        go() {
            if (!card) return;
            card = undefined;
            if (onTop()) return arena.go();
            walk.put(first(), -Math.PI / 2);
            chase.begin();
            effect('horn', you);
        },
        get onTop() {
            return onTop();
        },
        get sunk() {
            return sunk;
        },
        get written() {
            return written;
        },
        get ticket() {
            return ticket;
        },
        get ship() {
            return ship;
        },

        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { stage } = game;
            if (stage !== 'done') game = { ...game, time: game.time + time };
            desk.step(time);
            if (sunk >= 0) sunk += time;
            if (!greeted && onTop()) {
                greeted = true;
                greet();
            }
            const still =
                telling ||
                !!card ||
                !!desk.asking ||
                !!desk.choosing ||
                stage === 'done' ||
                stage === 'end' ||
                (onTop() && (arena.phase === 'practice' || arena.slips)) ||
                (stage === 'chase' && chase.pace() === undefined);
            walk.step(
                still
                    ? {
                          ...keys,
                          x: 0,
                          z: 0,
                          jump: false,
                          run: false,
                          use: false,
                      }
                    : keys,
                time,
                stage === 'chase'
                    ? (chase.pace() ?? 1)
                    : arena.held.every(Boolean)
                      ? 0.2
                      : 1,
            );
            if (onTop() && !card && !telling) arena.step(time);
            if (stage === 'chase' && !card) chase.step(keys, time);
            others(time);
            walk.look();
        },

        // What the street reads
        get quest(): Text {
            return onTop() || game.stage === 'chase'
                ? {
                      en: 'How do you talk to somebody who is so loud?',
                      vi: 'Làm sao nói chuyện với người ồn như vậy?',
                  }
                : {
                      en: 'He never meant to be loud',
                      vi: 'Ông đâu cố ý làm ồn',
                  };
        },
        get goal(): Text | undefined {
            const { stage, turn, pair, knows } = game;
            if (telling || card || stage === 'done' || stage === 'end') return;
            if (onTop() && arena.phase === 'practice')
                return {
                    en: 'Ms. Yen helps you practise, next to the sheep',
                    vi: 'Ngồi cạnh con cừu, luyện vài câu với cô Yến',
                };
            if (stage === 'words') return goals.words(Math.min(4, turn));
            if (stage === 'pairs') return goals.pairs(Math.min(3, pair));
            if (stage === 'chase') return goals.chase;
            return knows ? goals.board : goals.him;
        },
        get mark(): Point | undefined {
            if (telling || card || desk.asking || desk.choosing) return;
            if (game.stage === 'chase')
                return { x: noise.x, y: noise.y + 2, z: noise.z };
            if (game.stage !== 'quiet') return;
            return game.knows
                ? { x: BOARD.x, y: 2.3, z: BOARD.z }
                : { x: noise.x, y: 1.8, z: noise.z };
        },
        get busy() {
            return (
                telling ||
                !!card ||
                !!desk.asking ||
                !!desk.choosing ||
                (onTop() && arena.phase === 'practice')
            );
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'words' && !game.met;
        },
        get shot(): Run['shot'] {
            const { stage } = game;
            if (ship) return { still: AWAY };
            if (onTop())
                return telling || card
                    ? { still: HIM }
                    : { zoom: arena.phase === 'practice' ? 0.9 : 1.5 };
            if (stage === 'chase') return { zoom: 1.2 };
            if (sunk >= 0 && sunk < 3.3) return { still: OVER_BOARD };
            if (desk.asking) return { zoom: 0.92 };
            return telling || desk.choosing ? { talk: noise } : { zoom: 0.95 };
        },
        get pose() {
            return {};
        },
        get sky() {
            return ship ? evening : undefined;
        },
        get tune() {
            const { stage } = game;
            if (onTop()) return 'orchestra';
            if (stage === 'chase') return 'race';
            // For the first time it is silent here.
            if (stage === 'quiet') return undefined;
            return ship ? 'film' : 'morning';
        },
        talks: (on: boolean) => desk.talks(on),
        nudge: () =>
            onTop()
                ? nudges.words
                : game.stage === 'quiet'
                  ? nudges.quiet
                  : undefined,
        get splash() {
            return splash;
        },
        save: () => store.save(game),
        probe: () => ({
            game,
            y: you.y,
            speed: you.speed,
            card: card?.title.en,
            phase: arena.phase,
            rugs: arena.rugs,
            beat: arena.beat,
            limit: arena.limit,
            pots: arena.pots,
            held: arena.held,
            stopped: arena.stopped,
            now: chase.now,
            noise: [noise.x, noise.z],
            sunk,
            ship,
            asking: desk.asking?.id,
            choosing: desk.choosing?.choice.id,
            heard: desk.heard?.id,
            reason: desk.reason?.text.en,
            plays: desk.plays,
            talking: desk.talking,
            telling,
        }),
    };
}

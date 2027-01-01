/** The boss, frame by frame: the door, the lamps, three cards, the chase and the party. */
import { NAMES } from '../../../data/cast';
import type { Line } from '../../../data/types';
import type { Run } from '../../chapter';
import { createWalker } from '../../engine/walker';
import { count, limitOf, sentence, type Limit } from '../../logic/sentence';
import { angle } from '../../logic/spot';
import {
    AISLE,
    AT_DOOR,
    BEGIN,
    behind,
    DOOR,
    ENTER,
    FACING,
    INSIDE,
    PUPPETS,
    RESUME,
    ROWS,
    TOP,
    UP,
} from '../data/map';
import {
    forks,
    goals,
    looksBehind,
    nudges,
    questionOf,
    said,
    type QuestionId,
} from '../data/talk';
import { map } from '../data/theatre';
import * as rules from '../logic/boss';
import { createChase } from './chase';
import { createDuel } from './duel';
import { createFinale } from './finale';
import type { Event, Keys, Near, Stagehand } from './part';
import { SKIES } from './sky';
import { createSneak } from './sneak';
import { between } from './view';

export type { Event } from './part';
export type BossRun = ReturnType<typeof createRun>;

/** The English of these is what gets you on, so nothing is said under them. */
const HIDDEN = new Set(
    [...Object.values(looksBehind), ...forks.map(({ call }) => call)].map(
        ({ en }) => en,
    ),
);

/** Where you go on after a reload. */
function resume({ stage, hide, fork, opened }: rules.Boss) {
    if (stage === 'door') return BEGIN;
    if (stage === 'sneak')
        return hide ? { ...behind(ROWS[hide - 1][0]), face: 0 } : INSIDE;
    if (stage === 'duel') return ENTER;
    if (stage === 'chase') return RESUME[fork];
    if (stage === 'tell') return { ...FACING, face: -Math.PI / 2 };
    return opened ? { x: 32, z: 2.4, face: Math.PI } : AISLE;
}

export function createRun(
    start: rules.Boss,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let game = start;
    let talks = false;
    let timed = true;
    let asking: QuestionId | undefined;
    let limit: Limit | undefined;
    /** Seconds since the back door opened. */
    let opened = game.stage === 'door' ? undefined : 9;
    let shut = game.stage !== 'door';

    const walk = createWalker<Near>(map, emit, {
        at: resume(game),
        solids: () => [
            ...(opened === undefined || shut
                ? [[DOOR.x - 0.7, DOOR.x + 0.7, 4.6, 5, 2] as const]
                : []),
            ...(game.stage === 'duel' ? duel.solids() : []),
            ...(game.stage === 'party' ? finale.solids() : []),
            // No way back behind the stage
            ...(game.stage !== 'door' &&
            game.stage !== 'sneak' &&
            game.stage !== 'duel'
                ? [[23.9, 24.1, -1.6, 1.6, 2] as const]
                : []),
        ],
        *targets() {
            if (game.stage === 'door' && !asking)
                yield {
                    kind: 'door',
                    ...AT_DOOR,
                    word: 'ring',
                    tells: true,
                };
            if (game.stage === 'duel') yield* duel.targets();
            if (game.stage === 'party') yield* finale.targets();
        },
        act(near) {
            if (near.kind === 'door') {
                effect('bell');
                ask('door');
            } else if (game.stage === 'duel') duel.act(near);
            else finale.act(near);
        },
    });
    const { you } = walk;
    you.face = resume(game).face;
    const effect = (name: string, at: { x: number; z: number } = you) =>
        emit({ type: 'effect', name, at });
    const hand: Stagehand = {
        get game() {
            return game;
        },
        change(to) {
            if (to === game) return;
            game = to;
            emit({ type: 'mission' });
        },
        walk,
        emit,
        say: (lines, from) => emit({ type: 'say', lines, from }),
        effect,
        random,
        get talks() {
            return talks;
        },
    };
    function ask(id: QuestionId) {
        asking = id;
        // You cannot know yet how this works.
        limit = limitOf(questionOf(game.culprit, id), id === 'door', timed);
    }

    const sneak = createSneak(hand, () => {
        emit({ type: 'tune' });
        effect('lamp');
        duel.begin(true);
    });
    const duel = createDuel(hand, () => ask('clear'));
    const chase = createChase(hand, duel.fox, () => {
        emit({ type: 'tune' });
        walk.put(you, angle(you, duel.fox));
        hand.say([said.tell]);
        ask('tell');
    });
    const finale = createFinale(hand);

    /* The page was loaded again: everybody where they belong */
    if (game.stage === 'duel') duel.begin(false);
    if (game.stage === 'chase' || game.stage === 'tell') chase.resume();
    if (game.stage === 'tell') ask('tell');
    if (game.stage === 'party' || game.stage === 'done') finale.resume();

    function wait(dt: number) {
        if (!asking || talks) return;
        const { limit: to, over } = count(limit, dt);
        limit = to;
        if (!over) return;
        emit({ type: 'late' });
        hand.say([said.tick]);
    }
    function atDoor(keys: Keys, dt: number) {
        if (asking) return walk.wait(dt);
        walk.step(keys, dt);
    }

    return {
        walk,
        you,
        sneak,
        duel,
        chase,
        finale,
        culprit: game.culprit,
        fox: duel.fox,
        get game() {
            return game;
        },
        get asking() {
            return asking;
        },
        get limit() {
            return limit;
        },
        get doorOpen() {
            return opened !== undefined && !shut;
        },
        timed(on: boolean) {
            timed = on;
            if (!on) limit = undefined;
        },
        talks(on: boolean) {
            talks = on;
        },
        /** Bu says it. Returns what it did. */
        answer(pieces: readonly string[]) {
            const id = asking;
            const result = id && rules.answer(game, pieces);
            if (!id || !result) return;
            const question = questionOf(game.culprit, id);
            const { right, reply } = result;
            const line: Line = {
                who: 'bu',
                en: (right && question.full?.en) || sentence(question, pieces),
                vi: right ? question.meaning : '',
            };
            hand.change(result.game);
            if (!right) {
                if (id === 'clear' && duel.missed()) {
                    asking = undefined;
                    limit = undefined;
                    hand.say([line, reply, said.lost]);
                } else hand.say([line, reply]);
                return result;
            }
            asking = undefined;
            limit = undefined;
            if (id === 'door') {
                opened = 0;
                effect('creak');
                hand.say([line, reply]);
            } else if (id === 'clear') {
                emit({ type: 'card' });
                emit({ type: 'tune' });
                hand.say([line, reply]);
                chase.begin();
            } else {
                finale.confess(line);
            }
            return result;
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { stage } = game;
            if (stage !== 'done') game = { ...game, time: game.time + time };
            if (opened !== undefined) opened += time;
            wait(time);
            if (stage === 'door') atDoor(keys, time);
            else if (stage === 'sneak') {
                if (!shut && you.z < 3.9) {
                    shut = true;
                    emit({ type: 'effect', name: 'slam', at: DOOR });
                    emit({ type: 'tune' });
                    sneak.begin();
                }
                sneak.step(keys, time);
            } else if (stage === 'duel') duel.step(keys, time);
            else if (stage === 'chase') chase.step(keys, time);
            else if (stage === 'tell') {
                walk.wait(time);
                finale.gather(time);
            } else finale.step(keys, time);
            walk.look();
        },

        // What the street reads
        get goal() {
            const { stage } = game;
            if (stage === 'done') return;
            if (stage === 'duel') {
                const { phase } = duel;
                if (phase === 'storm') return goals.dodge;
                if (phase === 'claim' || phase === 'ask') return goals.clear;
                if (phase !== 'play') return goals.duel;
                if (game.round === 1) return goals.hear;
                const name = NAMES[game.culprit];
                const n = game.shown.length;
                return duel.lit === game.culprit
                    ? {
                          en: `2. Throw two proofs into the light · ${n}/2`,
                          vi: `2. Ném hai bằng chứng vào vùng sáng · ${n}/2`,
                      }
                    : {
                          en: `1. Push the light onto ${name}`,
                          vi: `1. Đẩy ánh đèn tới ${name}`,
                      };
            }
            if (stage !== 'party') return goals[stage];
            if (finale.now === 'why') return goals.tell;
            if (finale.now !== 'party') return goals.party;
            return game.opened ? goals.tin : goals.box;
        },
        get busy() {
            return (
                !!asking ||
                sneak.caught ||
                (game.stage === 'duel' &&
                    (duel.phase === 'lost' || duel.phase === 'rules')) ||
                (game.stage === 'party' && finale.now !== 'party')
            );
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'door';
        },
        get shot(): Run['shot'] {
            const { stage } = game;
            if (stage === 'door') return { zoom: 0.92 };
            if (stage === 'sneak') return { zoom: 1.2 };
            if (stage === 'duel') return duel.shot;
            if (stage === 'chase')
                return chase.shocked
                    ? between(you, duel.fox, UP)
                    : { zoom: 1.1 };
            return stage === 'tell' ? between(you, duel.fox, TOP) : finale.shot;
        },
        get pose() {
            const asks = asking === 'clear' || asking === 'tell';
            const holds = game.stage === 'duel' && duel.holding;
            return {
                shows: asks || holds ? duel.fox : undefined,
                digs: finale.now === 'party' && finale.unpacked % 1 > 0.05,
            };
        },
        get sky() {
            const { stage } = game;
            if (stage === 'door') return SKIES.night;
            if (stage === 'sneak')
                return you.z > 4.4 ? SKIES.night : SKIES.wings;
            if (stage === 'duel')
                return game.round === 3 && duel.phase !== 'won'
                    ? SKIES.last
                    : SKIES.stage;
            if (stage === 'chase' || stage === 'tell') return SKIES.house;
            if (finale.now === 'why') return SKIES.house;
            return finale.now === 'dark' ? SKIES.dark : SKIES.party;
        },
        get tune() {
            const { stage } = game;
            if (stage === 'sneak') return shut ? 'wings' : undefined;
            if (stage === 'duel')
                return duel.phase === 'lost' || duel.phase === 'welcome'
                    ? undefined
                    : game.round === 3
                      ? 'last'
                      : 'duel';
            if (stage === 'chase') return 'chase';
            if (stage === 'party') {
                if (finale.now === 'ticket') return 'film';
                return finale.now === 'dark' || finale.now === 'why'
                    ? undefined
                    : 'party';
            }
        },
        nudge() {
            const { stage, round } = game;
            if (stage === 'sneak') return nudges.sneak;
            if (stage === 'duel' && round === 1) return nudges.hear;
            if (stage === 'duel' && round === 2)
                return duel.lit ? nudges.show : nudges.push;
            if (stage === 'chase') return nudges.chase;
            return stage === 'party' ? nudges.box : undefined;
        },
        /** Where he looks, where he ran, what was true: all of that is the game. */
        hidesMeaning: (line: Line) => HIDDEN.has(line.en),
        /** Bubbles leave his tricks in sight. */
        things: () => {
            const at = chase.puppet && PUPPETS[chase.puppet.way];
            return at ? [{ x: at.x, y: 1.3, z: at.z, size: 0.6 }] : [];
        },
        save: () => rules.store.save(game),
        probe: () => ({
            game,
            asking,
            limit,
            talks,
            y: you.y,
            lamps: sneak.lamps,
            hidden: sneak.hidden,
            search: sneak.search,
            caught: sneak.caught,
            phase: duel.phase,
            part: duel.part,
            falls: duel.falls,
            lamp: duel.lamp,
            lit: duel.lit,
            holding: duel.holding,
            fox: [duel.fox.x, duel.fox.z, chase.hides],
            finale: finale.now,
        }),
    };
}

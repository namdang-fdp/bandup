/** Rounds 1 and 2, on the top of the tower: carpets, pots, two drums, a gap and two shields. */
import type { Box } from '@/features/town/engine/walk';
import type { Text } from '../../../../data/types';
import type { Target } from '../../../../street/chapter';
import type { Walker } from '../../../../street/engine/walker';
import { away, type Spot } from '../../../../street/logic/spot';
import { count, type Desk, type DeskEvent } from '../../place/desk';
import { TOP_Y } from '../../place/tower';
import {
    ARENA,
    BESIDE,
    CORNER,
    DRUMS,
    GAP,
    ROPES,
    RUG,
    RUGS,
    SHIELDS,
    START,
} from '../data/map';
import { notes, pairs, practice, words, type Thing } from '../data/talk';
import { fall, play, rest, type Pot } from '../logic/beat';
import { draw, PLUGS, type Game } from '../logic/game';

export type Near = Target & {
    kind:
        'drum' | 'rope' | 'shield' | 'rail' | 'down' | 'coin' | 'him' | 'board';
    i: number;
};
/** Seconds from the first time you could hear him. */
const LIMIT = { words: 12, pairs: 10 } as const;
/** Without a carpet to stand on it need not take so long. */
const EMPTY = 6;
/** You have chosen a carpet when you stand on it so long. */
const STAYS = 2.2;
/** So long a shield has to hold. */
const RAINS = 4.2;
const SAFE = 2.4;

type Rules = {
    game: () => Game;
    change: (to: Partial<Game>) => void;
    desk: Desk;
    walk: Walker;
    emit: (event: DeskEvent) => void;
    random: () => number;
    /** The round is over, and you have done all of it. */
    won: () => void;
};

export function createArena({
    game,
    change,
    desk,
    walk,
    emit,
    random,
    won,
}: Rules) {
    const { you } = walk;
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });

    /** `card`: what to do is shown first. `over`: the reason is read. */
    let phase: 'card' | 'play' | 'over' | 'practice' = 'card';
    let beat = rest();
    let limit: { left: number; total: number } | undefined;
    let rugs: (Thing | undefined)[] = [];
    let stays = { rug: -1, time: 0 };
    let pots: Pot[] = [];
    let drops = 1;
    let many = 0;
    let safe = 0;
    /* Round 2 */
    let stopped = [false, false];
    let held = [false, false];
    let rains = 0;
    let slips = 0;
    /** Waits until the next turn begins. */
    let next = 0;
    let after: (() => void) | undefined;

    const order = () =>
        words[game().turns[Math.min(game().turn, game().turns.length - 1)]];
    const pair = () => pairs[Math.min(game().pair, pairs.length - 1)];
    const round = () => (game().stage === 'pairs' ? 'pairs' : 'words');
    const heard = () => (round() === 'words' ? order().heard : pair().heard);

    function shout() {
        beat = rest();
        desk.hear(heard());
        hears();
    }
    /** He could be heard: from now on the time counts. */
    function hears() {
        if (limit || phase !== 'play') return;
        const total =
            round() === 'pairs'
                ? LIMIT.pairs
                : order().right
                  ? LIMIT.words
                  : EMPTY;
        limit = { left: total, total };
    }
    function begin() {
        phase = 'play';
        limit = undefined;
        stays = { rug: -1, time: 0 };
        pots = [];
        rains = 0;
        slips = 0;
        if (round() === 'words') {
            if (!game().turns.length) change({ turns: draw(random), turn: 0 });
            const { right, others } = order();
            const all: (Thing | undefined)[] = [right, ...others];
            for (let i = all.length - 1; i > 0; i--) {
                const j = Math.floor(random() * (i + 1));
                [all[i], all[j]] = [all[j], all[i]];
            }
            rugs = all;
        } else {
            rugs = [];
            stopped = [false, false];
            held = [false, false];
            const { id } = pair().heard;
            // On the near side of the gap, and in the middle for the others
            const to = id === 'gap' ? BESIDE : START;
            if (id === 'gap' || away(you, to) > 4) {
                emit({ type: 'cut' });
                walk.put(to, id === 'gap' ? 1.5 : Math.PI);
            }
        }
        shout();
    }

    function lose(why: Text) {
        const plugs = game().plugs - 1;
        desk.why('wrong', why);
        emit({ type: 'answer', right: false });
        change({ plugs, missed: count(game().missed, `boss ${round()}`) });
        if (plugs > 0) return false;
        train();
        return true;
    }
    function settle(right: boolean, why: Text) {
        if (phase !== 'play') return;
        phase = 'over';
        limit = undefined;
        pots = [];
        desk.reveal(heard().id);
        if (right) {
            desk.why('right', why);
            emit({ type: 'answer', right: true });
            effect('ding');
            change(
                round() === 'words'
                    ? { turn: game().turn + 1 }
                    : { pair: game().pair + 1 },
            );
        } else if (lose(why)) return;
        next = right ? 3.4 : 4;
        after = () => {
            const over =
                round() === 'words'
                    ? game().turn >= game().turns.length
                    : game().pair >= pairs.length;
            if (!over) return begin();
            desk.hush();
            phase = 'card';
            change({ plugs: PLUGS });
            won();
        };
    }
    /** No earplugs left: down to the sheep, a few questions, and then this round from its beginning. */
    function train() {
        phase = 'practice';
        pots = [];
        rugs = [];
        effect('storm');
        const now = round();
        change({
            plugs: PLUGS,
            ...(now === 'words' ? { turn: 0 } : { pair: 0 }),
        });
        const list = practice[now];
        let n = 0;
        const on = () => {
            const question = list[n++];
            if (!question) {
                desk.hush();
                desk.play(2.4, () => {
                    emit({ type: 'cut' });
                    walk.put(START, Math.PI);
                    begin();
                });
                return;
            }
            if (question.heard) desk.hear(question.heard);
            else desk.hush();
            desk.choose(question, () => {
                if (question.heard) desk.reveal(question.heard.id);
                desk.play(2.6, on);
            });
        };
        desk.play(1.6, () => {
            emit({ type: 'cut' });
            desk.hush();
            walk.put(CORNER, 0);
            desk.why('hint', notes.lost);
            desk.play(2.2, on);
        });
    }

    function inWords(dt: number) {
        const { right, good, bad } = order();
        const on = RUGS.findIndex((at, i) => !!rugs[i] && away(you, at) < RUG);
        if (on !== stays.rug) stays = { rug: on, time: 0 };
        else if (on >= 0 && limit) stays.time += dt;
        const over = !!limit && limit.left <= 0;
        if (on >= 0 && stays.time > STAYS)
            return settle(rugs[on] === right, rugs[on] === right ? good : bad);
        if (!over) return;
        if (!right) return settle(on < 0, on < 0 ? good : bad);
        settle(
            on >= 0 && rugs[on] === right,
            on < 0 ? notes.late : rugs[on] === right ? good : bad,
        );
    }
    function inPairs(dt: number) {
        const { heard: what, good, bad } = pair();
        const over = !!limit && limit.left <= 0;
        if (what.id === 'drums') {
            if (stopped.every(Boolean)) settle(true, good);
            else if (over) settle(false, bad);
        } else if (what.id === 'gap') {
            if (slips > 0) {
                slips -= dt;
                if (slips <= 0) settle(false, bad);
            } else if (you.x > GAP[1] + 0.2) settle(true, good);
            else if (over) settle(false, bad);
        } else {
            const n = held.filter(Boolean).length;
            if (n === 2) return settle(false, bad);
            if (n === 1) {
                rains += dt;
                if (limit) limit.left = Math.max(0.1, limit.left);
                if (rains > RAINS) settle(true, good);
            } else if (over) settle(false, bad);
        }
    }
    function rain(dt: number) {
        safe = Math.max(0, safe - dt);
        const falls =
            phase === 'play' &&
            (round() === 'words'
                ? beat.rolls && game().turn > 0
                : pair().heard.id === 'shields' && rains > 0);
        drops -= dt;
        if (falls && drops <= 0) {
            drops = round() === 'words' ? 1.6 : 0.5;
            const wide = round() === 'words' ? 1.1 : 0.5;
            pots = [
                ...pots,
                {
                    x: Math.max(
                        ARENA[0] + 0.4,
                        Math.min(
                            ARENA[1] - 0.4,
                            you.x + (random() - 0.5) * wide * 2,
                        ),
                    ),
                    z: Math.max(
                        ARENA[2] + 0.4,
                        Math.min(
                            ARENA[3] - 0.4,
                            you.z + (random() - 0.5) * wide * 2,
                        ),
                    ),
                    left: 1.5,
                    n: many++,
                },
            ];
        }
        const { pots: now, landed, hit } = fall(pots, you, dt);
        pots = now;
        if (landed.length) effect('clang', landed[0]);
        // A shield is for exactly this.
        if (!hit || safe > 0 || phase !== 'play' || held.some(Boolean)) return;
        safe = SAFE;
        effect('thump');
        if (!lose(notes.pot)) return;
        limit = undefined;
    }

    return {
        get phase() {
            return phase;
        },
        get beat() {
            return beat;
        },
        get limit() {
            return limit;
        },
        get rugs() {
            return rugs;
        },
        get stays() {
            return { rug: stays.rug, part: Math.min(1, stays.time / STAYS) };
        },
        get pots() {
            return pots;
        },
        get stopped() {
            return stopped;
        },
        get held() {
            return held;
        },
        get slips() {
            return slips > 0;
        },
        get safe() {
            return safe > 0;
        },
        /** Which of the three pairs is there. */
        get pair() {
            return game().stage === 'pairs' &&
                phase !== 'card' &&
                phase !== 'practice'
                ? pair().heard.id
                : undefined;
        },
        /** You have read what to do. */
        go: () => phase === 'card' && begin(),
        /** Whether he can be heard right now. */
        hears() {
            if (phase !== 'play') return true;
            if (beat.rolls) {
                effect('storm');
                desk.why('hint', notes.loud);
                return false;
            }
            hears();
            return true;
        },
        solids(): Box[] {
            return game().stage === 'pairs' &&
                phase === 'play' &&
                pair().heard.id === 'gap' &&
                you.air < 0.12
                ? [GAP]
                : [];
        },
        *targets(): Generator<Near> {
            if (phase !== 'play' || game().stage !== 'pairs') return;
            const { id } = pair().heard;
            const at = { y: TOP_Y + 1.5, tells: true };
            if (id === 'drums')
                for (const [i, spot] of DRUMS.entries())
                    if (!stopped[i])
                        yield {
                            kind: 'drum',
                            i,
                            id: `${i}`,
                            ...spot,
                            z: spot.z + 0.7,
                            ...at,
                            word: {
                                en: 'Stop this drum',
                                vi: 'Chặn trống này',
                            },
                        };
            if (id === 'gap' && !slips)
                for (const [i, spot] of ROPES.entries())
                    yield {
                        kind: 'rope',
                        i,
                        id: `${i}`,
                        ...spot,
                        ...at,
                        word: { en: 'Take this rope', vi: 'Bám dây này' },
                    };
            if (id === 'shields')
                for (const [i, spot] of SHIELDS.entries())
                    if (!held[i])
                        yield {
                            kind: 'shield',
                            i,
                            id: `${i}`,
                            ...spot,
                            z: spot.z + 0.5,
                            ...at,
                            word: {
                                en: 'Take this shield',
                                vi: 'Lấy khiên này',
                            },
                        };
        },
        act({ kind, i }: Near) {
            if (kind === 'drum') {
                stopped = stopped.map((each, k) => each || k === i);
                effect('thump');
            } else if (kind === 'rope') {
                slips = 0.9;
                effect('whoosh');
            } else if (kind === 'shield') {
                held = held.map((each, k) => each || k === i);
                effect('clang');
            }
        },
        step(dt: number) {
            if (phase === 'play' || phase === 'over') {
                const { beat: now, turns } = play(beat, dt);
                beat = now;
                if (turns && beat.rolls) effect('storm');
            }
            if (phase === 'over') {
                next -= dt;
                if (next <= 0) after?.();
                return;
            }
            if (phase !== 'play') return;
            // While somebody speaks the time does not run.
            if (limit && !(desk.talking && !beat.rolls)) limit.left -= dt;
            rain(dt);
            if (phase !== 'play') return;
            if (round() === 'words') inWords(dt);
            else inPairs(dt);
        },
    };
}
export type Arena = ReturnType<typeof createArena>;

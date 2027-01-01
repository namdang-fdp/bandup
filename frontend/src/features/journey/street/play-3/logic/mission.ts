/** The rules of chapter 3, without anything to see. */
import type { Line } from '../../../data/types';
import { createStore } from '../../logic/save';
import { HELP_AFTER, judge } from '../../logic/sentence';
import {
    isCarried,
    MEETS_ITSELF,
    ORDER,
    originals,
    phrases,
    posters,
    questions,
    ROUNDS,
    whispers,
    type PosterId,
    type QuestionId,
} from '../data/mission';
import { wordsOf } from './rain';

/** A paper on the way of the chase. */
export type Poster = {
    id: PosterId;
    /** In which part of the chase, and the how manieth there. */
    stretch: number;
    slot: number;
    torn?: boolean;
    /** It is there for the second time. It does not come back once more. */
    again?: boolean;
};
/** The last part has no papers of its own, only those that came back. */
export const STRETCHES = 4;
const FIRST: readonly (readonly PosterId[])[] = [
    ['ghost', 'lights'],
    ['weight', 'sleeps'],
    ['eats', 'rained'],
];

export type Mission = {
    v: number;
    /** Ms. Hoa has given you her words. */
    met: boolean;
    solved: QuestionId[];
    /** Wrong tries, by question. */
    missed: Partial<Record<QuestionId, number>>;
    /** Words that have run in the rain, of what you carry right now. */
    lost: number;
    /** The one who said it has called it over to you once more: all of it is clear again. */
    again: boolean;
    /** Words that were still clear when you got there, all rounds together. */
    kept: number;
    /** The sign has fallen. */
    sign: boolean;
    /** You have read the paper on the lamp post. */
    poster: boolean;
    /** How many windows believe in the ghost. */
    spread: number;
    /** You run after the one who puts up the posters. */
    chase: boolean;
    stretch: number;
    posters: Poster[];
    /** Facts torn down and rumours left. */
    slips: number;
    /** They got away. The card lies there, then you have it. */
    lostThem: boolean;
    card: boolean;
    /** You have found it in the letter. */
    read: boolean;
    /** Seconds played. */
    time: number;
};

export const fresh = (): Mission => ({
    v: 1,
    met: false,
    solved: [],
    missed: {},
    lost: 0,
    again: false,
    kept: 0,
    sign: false,
    poster: false,
    spread: 0,
    chase: false,
    stretch: 0,
    posters: [],
    slips: 0,
    lostThem: false,
    card: false,
    read: false,
    time: 0,
});
export const store = createStore(fresh, 'play-3');
export const { load, save } = store;

/** The next sentence you have to put together, in the order of the story. */
export const nextOf = ({ solved }: Mission): QuestionId | undefined =>
    ORDER.find((id) => !solved.includes(id));

export type Stage =
    | 'gate'
    | 'carry'
    | 'poster'
    | 'trace'
    | 'chase'
    | 'card'
    | 'letter'
    | 'done';
export function stageOf(mission: Mission): Stage {
    if (!mission.met) return 'gate';
    const next = nextOf(mission);
    if (isCarried(next)) return 'carry';
    if (!mission.poster) return 'poster';
    // From the last word on, somebody runs. Without `chase` they only start.
    if (next || !mission.chase) return 'trace';
    if (!mission.lostThem) return 'chase';
    if (!mission.card) return 'card';
    return mission.read ? 'done' : 'letter';
}

/** How many of the three parts of the question you know. */
export function knownOf(mission: Mission) {
    if (mission.card) return 3;
    const next = nextOf(mission);
    if (!next) return 2;
    return isCarried(next) ? 0 : 1;
}

/* Words in the rain */

/** What hangs over Bu's head, of which round. */
export function carriedBy(mission: Mission) {
    const next = nextOf(mission);
    if (!mission.met || !isCarried(next)) return;
    const { round } = originals[next];
    const ids = ROUNDS[round];
    const words = ids.flatMap((id) => wordsOf(originals[id].line.en)).length;
    return { round, ids, words };
}
/** All words of the chapter, for the card at the end. */
export const ALL_WORDS = Object.values(originals).reduce(
    (sum, { line }) => sum + wordsOf(line.en).length,
    0,
);

/* Sentences */

export function ask(
    mission: Mission,
    id: QuestionId,
    pieces: readonly string[],
): { mission: Mission; right: boolean; reply: Line; help: boolean } {
    const { right, reply } = judge(questions[id], pieces);
    if (nextOf(mission) !== id) return { mission, right, reply, help: false };
    const carried = carriedBy(mission);
    if (!right) {
        const missed = (mission.missed[id] ?? 0) + 1;
        const help = missed >= HELP_AFTER;
        const next = {
            ...mission,
            missed: { ...mission.missed, [id]: missed },
            again: mission.again || (!!carried && help),
        };
        return {
            mission: carried ? next : spread(next),
            right,
            reply,
            help,
        };
    }
    const last = carried && carried.ids.at(-1) === id;
    return {
        mission: {
            ...mission,
            solved: [...mission.solved, id],
            ...(last && {
                kept: mission.kept + carried.words - Math.ceil(mission.lost),
                lost: 0,
                again: false,
            }),
        },
        right,
        reply,
        help: false,
    };
}

/* The rumour */

/** One window more believes it. At some point all of them do. */
export const spread = (mission: Mission): Mission => ({
    ...mission,
    spread: Math.min(whispers.length, mission.spread + 1),
});
export const meetsItself = (before: Mission, { spread: after }: Mission) =>
    before.spread < MEETS_ITSELF && after >= MEETS_ITSELF;

/* The chase */

export const startChase = (mission: Mission): Mission =>
    mission.chase || nextOf(mission)
        ? mission
        : {
              ...mission,
              chase: true,
              posters: FIRST.flatMap((ids, stretch) =>
                  ids.map((id, slot) => ({ id, stretch, slot })),
              ),
          };

/** A mistake: they laugh, and the same paper hangs there again further on. */
function slip(mission: Mission, { id, stretch, again }: Poster): Mission {
    const next = stretch + 1;
    const back = !again && next < STRETCHES;
    const slot = mission.posters.filter((each) => each.stretch === next).length;
    return {
        ...mission,
        slips: mission.slips + 1,
        posters: back
            ? [...mission.posters, { id, stretch: next, slot, again: true }]
            : mission.posters,
    };
}

export function tear(
    mission: Mission,
    stretch: number,
    slot: number,
): { mission: Mission; right: boolean } {
    const at = mission.posters.find(
        (each) => each.stretch === stretch && each.slot === slot && !each.torn,
    );
    if (!at) return { mission, right: true };
    const right = !posters[at.id].fact;
    const torn = {
        ...mission,
        posters: mission.posters.map((each) =>
            each === at ? { ...each, torn: true } : each,
        ),
    };
    return { mission: right ? torn : slip(torn, at), right };
}

/** You are in the next part. What you left hanging behind you counts now. */
export function pass(
    mission: Mission,
    to: number,
): { mission: Mission; slips: number } {
    if (!mission.chase || to !== mission.stretch + 1 || to > STRETCHES)
        return { mission, slips: 0 };
    const left = mission.posters.filter(
        ({ id, stretch, torn }) =>
            stretch === mission.stretch && !torn && !posters[id].fact,
    );
    const next = left.reduce(slip, mission);
    return { mission: { ...next, stretch: to }, slips: left.length };
}
/** They are gone: whatever happened on the way, this is where it ends. */
export const loseThem = (mission: Mission): Mission =>
    stageOf(mission) === 'chase' && mission.stretch === STRETCHES - 1
        ? { ...pass(mission, STRETCHES).mission, lostThem: true }
        : mission;
export const takeCard = (mission: Mission): Mission =>
    stageOf(mission) === 'card' ? { ...mission, card: true } : mission;

/* The letter */

export function point(
    mission: Mission,
    phrase: number,
): { mission: Mission; reply?: Line } {
    const { reply } = phrases[phrase];
    if (reply || stageOf(mission) !== 'letter') return { mission, reply };
    return { mission: { ...mission, read: true } };
}

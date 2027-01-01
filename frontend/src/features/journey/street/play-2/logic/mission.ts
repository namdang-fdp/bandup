/** The rules of the mission, without anything to see. */
import type { Line } from '../../../data/types';
import {
    forks,
    questionOf,
    questions,
    RIGHT_GATE,
    said,
    type Branch,
    type GateId,
    type ItemId,
    type Question,
} from '../data/mission';

const KEY = 'bandup.journey.street';
const VERSION = 1;
/** So many wrong tries at one question make the notebook blink. */
export const HELP_AFTER = 2;

export type Segment = 'trail' | 'shop' | 'chase' | 'done';

export type Mission = {
    v: number;
    segment: Segment;
    /** The delivery note is in the notebook. */
    slip: boolean;
    solved: ItemId[];
    /** Wrong tries, by question. */
    missed: Partial<Record<ItemId, number>>;
    /** Knocks at a wrong gate, and wrong turns. */
    lost: number;
    /** How many forks are behind you. */
    fork: number;
    /** Seconds played. */
    time: number;
};

export const fresh = (): Mission => ({
    v: VERSION,
    segment: 'trail',
    slip: false,
    solved: [],
    missed: {},
    lost: 0,
    fork: 0,
    time: 0,
});

export const readSlip = (mission: Mission): Mission => ({
    ...mission,
    slip: true,
});

export function knock(
    mission: Mission,
    gate: GateId,
): { mission: Mission; opens: boolean } {
    if (mission.segment !== 'trail') return { mission, opens: false };
    return gate === RIGHT_GATE
        ? { mission: { ...mission, segment: 'shop' }, opens: true }
        : { mission: { ...mission, lost: mission.lost + 1 }, opens: false };
}

/** Whether a thing in the shop has a question for you now. The last one waits for the others. */
export function canAsk({ segment, solved }: Mission, id: ItemId): boolean {
    if (segment !== 'shop' || solved.includes(id)) return false;
    return id !== 'ribbon' || solved.length === questions.length - 1;
}

/** What you say with these pieces, as a sentence. */
export function sentence({ start }: Question, pieces: readonly string[]) {
    const words = [start, ...pieces].filter(Boolean).join(' ');
    const text = words.charAt(0).toUpperCase() + words.slice(1);
    return text.endsWith('?') ? text : `${text.replace(/\?/g, '')}?`;
}

export function judge(
    question: Question,
    pieces: readonly string[],
): { right: boolean; reply: Line } {
    const right =
        pieces.length === question.answer.length &&
        pieces.every((piece, i) => piece === question.answer[i]);
    if (right) return { right, reply: question.reply };
    const found = question.wrong.find(
        ({ piece }) => !piece || pieces.includes(piece),
    );
    return { right, reply: (found ?? question.wrong[0]).line };
}

export function ask(
    mission: Mission,
    id: ItemId,
    pieces: readonly string[],
): { mission: Mission; right: boolean; reply: Line; help: boolean } {
    const { right, reply } = judge(questionOf(id), pieces);
    if (!right) {
        const missed = (mission.missed[id] ?? 0) + 1;
        return {
            mission: {
                ...mission,
                missed: { ...mission.missed, [id]: missed },
            },
            right,
            reply,
            help: missed >= HELP_AFTER,
        };
    }
    const solved = canAsk(mission, id)
        ? [...mission.solved, id]
        : mission.solved;
    return {
        mission: {
            ...mission,
            solved,
            segment:
                solved.length === questions.length ? 'chase' : mission.segment,
        },
        right,
        reply,
        help: false,
    };
}

/** You went down one of the ways at a fork. Only the right one at the next fork counts. */
export function turn(mission: Mission, branch: Branch): Mission {
    if (mission.segment !== 'chase') return mission;
    const next = forks[mission.fork];
    if (next?.right === branch) return { ...mission, fork: mission.fork + 1 };
    if (next?.wrong.includes(branch))
        return { ...mission, lost: mission.lost + 1 };
    return mission;
}

export const caught = (mission: Mission): Mission =>
    mission.segment === 'chase' && mission.fork === forks.length
        ? { ...mission, segment: 'done' }
        : mission;

export function load(): Mission {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
        if (saved?.v === VERSION) return { ...fresh(), ...saved };
    } catch {
        // No storage, or somebody else's text: a new game.
    }
    return fresh();
}

export function save(mission: Mission) {
    try {
        localStorage.setItem(KEY, JSON.stringify(mission));
    } catch {
        // Private windows: the game lasts as long as the tab.
    }
}

const FILM = 'bandup.journey.street.film';
const MEANINGS = 'bandup.journey.street.meanings';
const TIMED = 'bandup.journey.street.timed';
const read = (key: string) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key: string, value: string) => {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Asked again next time, then.
    }
};
/** The film runs by itself only once. */
export const sawFilm = () => read(FILM) === '1';
export const keepFilm = () => write(FILM, '1');
/** Vietnamese under what is said, until you turn it off. */
export const loadMeanings = () => read(MEANINGS) !== '0';
export const saveMeanings = (on: boolean) => write(MEANINGS, on ? '1' : '0');
/** A limit for every question but the first, until you turn it off. */
export const loadTimed = () => read(TIMED) !== '0';
export const saveTimed = (on: boolean) => write(TIMED, on ? '1' : '0');

/** Five things are done, and now Nam looks after his bag. */
export const guards = ({ solved }: Mission) =>
    solved.length >= questions.length - 1;

export type Goal = 'prints' | 'shop' | 'ask' | 'cover' | 'bag' | 'chase';
/** What you are doing right now, for the line that is always on the screen. */
export function goalOf(mission: Mission, asking = false): Goal | undefined {
    const { segment, slip } = mission;
    if (segment === 'trail') return slip ? 'shop' : 'prints';
    if (segment === 'shop')
        return asking ? 'cover' : guards(mission) ? 'bag' : 'ask';
    return segment === 'chase' ? 'chase' : undefined;
}

/** Where Nam goes next, and what the neighbours call: only in English until you see it. */
export function isPuzzle({ fork }: Mission, line: Line) {
    if (Object.values(said.goes).includes(line)) return true;
    const at = forks.findIndex(({ call }) => call === line);
    return at >= 0 && at >= fork;
}

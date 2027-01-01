/** What every chapter of the forest does the same way: sentences, reasons, and waiting for a voice. */
import type { Input } from '@/features/town/engine/player';
import type { Line, Text } from '../../../data/types';
import type { Point, Run, StreetEvent } from '../../../street/chapter';
import type { Spot } from '../../../street/logic/spot';
import { count, HELP_AFTER, type Limit } from '../../../street/logic/sentence';
import { judge, spoken, type Ask } from './ask';

export type Keys = Input & { hold?: boolean };
export const STILL: Keys = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};

export type Event =
    | StreetEvent
    /** It is dark for a moment, and you are somewhere else. */
    | { type: 'cut' }
    /** The reason after an answer, or a hint. */
    | { type: 'note' }
    /** An answer was right or wrong: a sound. */
    | { type: 'marked'; right: boolean }
    /** Something else is on the screen now. */
    | { type: 'changed' }
    /** Bu jumps with fright. */
    | { type: 'shock' }
    | { type: 'over' };

/** What every saved game has. */
export type Saved = {
    v: number;
    /** Wrong tries, by sentence or question. */
    missed: Partial<Record<string, number>>;
    /** Seconds played. */
    time: number;
};
/** `right` is missing for a hint. */
export type Note = { right?: boolean; text: Text; n: number };
/** What you get for a sentence. */
export type Marked = {
    right: boolean;
    /** What Bu said. */
    text: string;
    /** So often wrong that the notebook should help. */
    help: boolean;
    misses: number;
};

/** Seconds for a sentence of pieces. */
export const TIME = 25;
/** Seconds a reason stays, at least. */
const reading = ({ vi }: Text) => 4.5 + vi.length * 0.055;

export function createHand<G extends Saved>(
    start: G,
    keep: (game: G) => void,
    emit: (event: Event) => void,
) {
    let game = start;
    let talks = false;
    let timed = true;
    let note: (Note & { left: number }) | undefined;
    let n = 0;
    let asking: Ask | undefined;
    let limit: Limit | undefined;
    let onRight: (() => void) | undefined;
    let onWrong: (() => void) | undefined;
    let next: { run: () => void; most: number; least: number } | undefined;

    const say = (lines: readonly Line[], from?: Point) =>
        emit({ type: 'say', lines, from });
    function show(text: Text, right?: boolean) {
        note = { right, text, n: ++n, left: reading(text) };
        emit({ type: 'note' });
    }
    const hand = {
        get game() {
            return game;
        },
        /** A reload must not undo this. */
        change(to: Partial<G>) {
            game = { ...game, ...to };
            emit({ type: 'mission' });
        },
        emit,
        say,
        effect: (name: string, at: Spot) => emit({ type: 'effect', name, at }),
        get talks() {
            return talks;
        },
        /** Somebody is about to speak or has just stopped. */
        speaks(on: boolean) {
            talks = on;
        },
        setTimed(on: boolean) {
            timed = on;
            if (!on) limit = undefined;
        },
        get timed() {
            return timed;
        },
        get note() {
            return note;
        },
        get asking() {
            return asking;
        },
        get limit() {
            return limit;
        },
        /** Something to know, in the same place as a reason. */
        hint: (text: Text) => show(text),
        /** Every answer gets a reason, a right one too. */
        mark(id: string, right: boolean, why: Text) {
            if (!right) {
                const misses = (game.missed[id] ?? 0) + 1;
                game = { ...game, missed: { ...game.missed, [id]: misses } };
                emit({ type: 'mission' });
            }
            show(why, right);
            emit({ type: 'marked', right });
        },
        /** Bu puts a sentence together. The first one of a kind has no limit. */
        ask(
            to: Ask,
            {
                first = false,
                right,
                wrong,
            }: { first?: boolean; right: () => void; wrong?: () => void },
        ) {
            asking = to;
            onRight = right;
            onWrong = wrong;
            limit = first || !timed ? undefined : { total: TIME, left: TIME };
            emit({ type: 'changed' });
        },
        /** No sentence any more. */
        drop() {
            asking = undefined;
            limit = undefined;
            emit({ type: 'changed' });
        },
        /** Bu says these pieces. */
        answer(pieces: readonly string[]): Marked | undefined {
            const now = asking;
            if (!now) return;
            const { right, reply, why } = judge(now, pieces);
            const text = spoken(pieces);
            const line: Line = {
                who: 'bu',
                en: text,
                vi: right ? now.meaning : '',
            };
            hand.mark(now.id, right, why);
            const misses = game.missed[now.id] ?? 0;
            say(reply ? [line, reply] : [line]);
            if (right) {
                const done = onRight;
                hand.drop();
                done?.();
            } else onWrong?.();
            return {
                right,
                text,
                misses,
                help: !right && misses >= HELP_AFTER,
            };
        },
        /** The microphone heard the sentence with this number. */
        heard(index: number): Marked | undefined {
            const now = asking;
            if (!now?.aloud) return;
            if (index === 0) return hand.answer(now.answer);
            const text = now.aloud[index];
            hand.mark(now.id, false, {
                en: 'That is a good sentence, but it does not help here.',
                vi: 'Câu này đúng ngữ pháp, nhưng không hợp với chuyện đang cần.',
            });
            say([
                { who: 'bu', en: text, vi: '' },
                {
                    who: now.to.who,
                    en: `${text.split(',')[0]}...?`,
                    vi: 'Ủa, sao nói chuyện đó?',
                },
            ]);
            const misses = game.missed[now.id] ?? 0;
            return { right: false, text, misses, help: misses >= HELP_AFTER };
        },
        /** Goes on when all is said, or after `most` seconds: a voice that never ends must not hold you up. */
        then(run: () => void, { least = 0.4, most = 16 } = {}) {
            next = { run, most, least };
        },
        get waits() {
            return !!next;
        },
        step(dt: number) {
            game = { ...game, time: game.time + dt };
            if (note && (note.left -= dt) <= 0) {
                note = undefined;
                emit({ type: 'note' });
            }
            if (next) {
                next.most -= dt;
                next.least -= dt;
                if (next.most <= 0 || (!talks && next.least <= 0)) {
                    const { run } = next;
                    next = undefined;
                    run();
                }
            }
            if (!asking || talks) return;
            const { limit: to, over } = count(limit, dt);
            limit = to;
            if (over)
                show({
                    en: 'The time is over, but you can still say it. No limit any more.',
                    vi: 'Hết giờ rồi, nhưng cứ ghép tiếp nhé. Không tính giờ nữa.',
                });
        },
        save: () => keep(game),
    };
    return hand;
}
export type Hand<G extends Saved = Saved> = ReturnType<typeof createHand<G>>;

/** As the panels over the picture see it, whatever the chapter saves. */
export type ForestRun = Run & {
    hand: Pick<Hand, 'note' | 'asking' | 'limit' | 'answer' | 'heard' | 'game'>;
};

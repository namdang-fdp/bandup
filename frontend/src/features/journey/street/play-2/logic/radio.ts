/** The old radio: keep the needle on the voice, and catch the right sentence while it is said. */
import type { Line, Suspect } from '../../../data/types';
import type { Tape } from '../data/night';

/** Seconds. */
export const TIMES = {
    /** Between two sentences. */
    gap: 0.75,
    /** A sentence still counts so long after its end. */
    late: 1.5,
    /** After the last one, before the tape starts again. */
    end: 1.7,
    /** Mr. Tu shakes his head, and the tape runs back. */
    back: 2.9,
    /** A sentence flies into the notebook. */
    pinned: 2.1,
};
/** The needle in one second, from one end of the dial to the other. */
const TURN = 0.42;
/**
 * How far the needle may be from the voice, how quickly that wanders off, and seconds between two
 * strikes of lightning. Nam is first and shows how it works.
 */
export const BANDS: Record<
    Suspect,
    { wide: number; drift: number; strikes?: readonly [number, number] }
> = {
    nam: { wide: 0.1, drift: 0.035 },
    hoa: { wide: 0.075, drift: 0.06, strikes: [6, 9] },
    tu: { wide: 0.065, drift: 0.085, strikes: [4.5, 7.5] },
};
/** From the third time on, all words are written down. */
export const WRITTEN_AFTER = 2;

const between = (low: number, high: number, k: number) =>
    low + (high - low) * k;
const held = (value: number) => Math.max(0.06, Math.min(0.94, value));
/** Seconds you need for a sentence when there is no voice, or a quicker one. */
const reading = ({ en }: Line) => 0.9 + en.length * 0.055;

export type RadioEvent =
    /** A sentence begins. Call `spoke` with `n` when it has been said. */
    | { type: 'tape'; line: Line; n: number; slow: boolean }
    /** The tape runs back. */
    | { type: 'rewind' }
    | { type: 'notThat'; who: Suspect }
    | { type: 'pinned'; who: Suspect; line: Line; sentence: number }
    /** Lightning: the voice jumps away. */
    | { type: 'strike' }
    | { type: 'heardAll' };

type Phase = 'line' | 'gap' | 'back' | 'pinned' | 'over';

export function createRadio({
    tapes,
    emit,
    random,
}: {
    /** Those that are not in the notebook yet. */
    tapes: readonly Tape[];
    emit: (event: RadioEvent) => void;
    random: () => number;
}) {
    /** The first sentence comes with the first `step`: whoever hears of it can look here then. */
    let on = false;
    let at = 0;
    let phase: Phase = 'line';
    /** The sentence on the tape; -1 is what comes before the story. */
    let sentence = 0;
    /** Seconds in this phase. */
    let time = 0;
    let n = 0;
    let spoken = false;
    /** The sentence that has just ended. After a jump of the tape there is none. */
    let ended: number | undefined;
    /** How often this tape has run back. */
    let runs = 0;
    let needle = 0.5;
    let voice = 0.68;
    let aim = 0.3;
    let strikeIn = 5;
    /** From 0, only noise, to 1. */
    let clear = 0;
    const tape = () => tapes[Math.min(at, tapes.length - 1)];

    function say(next: number) {
        sentence = next;
        phase = 'line';
        time = 0;
        spoken = false;
        const { first, lines, who } = tape();
        emit({
            type: 'tape',
            line: next < 0 ? first! : lines[next],
            n: ++n,
            slow: who === 'nam' && !runs,
        });
    }
    function open() {
        runs = 0;
        ended = undefined;
        const { strikes } = BANDS[tape().who];
        strikeIn = strikes?.[1] ?? Infinity;
        say(tape().first ? -1 : tape().from);
    }
    /** The sentence E would catch now. */
    function catches(): number | undefined {
        if (phase !== 'line' && phase !== 'gap') return;
        const { keys } = tape();
        const late = phase === 'line' ? TIMES.gap + time : time;
        if (phase === 'line' && keys.includes(sentence)) return sentence;
        if (ended !== undefined && keys.includes(ended) && late <= TIMES.late)
            return ended;
    }

    function tune(axis: number, dt: number) {
        const { who } = tape();
        const { wide, drift, strikes } = BANDS[who];
        needle = held(needle + axis * TURN * dt);
        const to = aim - voice;
        if (Math.abs(to) < 0.01) aim = between(0.12, 0.88, random());
        voice += Math.sign(to) * Math.min(Math.abs(to), drift * dt);
        strikeIn -= dt;
        if (strikes && strikeIn <= 0) {
            strikeIn = between(...strikes, random());
            // To the side where there is room
            voice = held(
                voice + (voice > 0.5 ? -1 : 1) * between(0.16, 0.3, random()),
            );
            emit({ type: 'strike' });
        }
        const far = Math.abs(needle - voice);
        const now = far < wide ? 1 : Math.max(0, 1 - (far - wide) / 0.1) * 0.35;
        clear += (now - clear) * Math.min(1, dt * 9);
    }

    return {
        get who() {
            return tape().who;
        },
        get line() {
            return sentence < 0 ? tape().first! : tape().lines[sentence];
        },
        get phase() {
            return phase;
        },
        get sentence() {
            return sentence;
        },
        get needle() {
            return needle;
        },
        /** Where the voice is on the dial. */
        get voice() {
            return voice;
        },
        get wide() {
            return BANDS[tape().who].wide;
        },
        get clear() {
            return clear;
        },
        get over() {
            return phase === 'over';
        },
        /** All words are on paper, even through the noise. */
        get written() {
            return runs >= WRITTEN_AFTER;
        },
        /** Nam shows it the first time: this is when to press. */
        get shows() {
            return tape().who === 'nam' && !runs && catches() !== undefined;
        },
        catches,
        /** Sentence `said` is over. */
        spoke(said: number) {
            if (said === n) spoken = true;
        },
        press() {
            if (phase !== 'line' && phase !== 'gap') return;
            if (!on || sentence < 0) return;
            const caught = catches();
            time = 0;
            if (caught === undefined) {
                phase = 'back';
                ended = undefined;
                emit({ type: 'notThat', who: tape().who });
                return;
            }
            phase = 'pinned';
            emit({
                type: 'pinned',
                who: tape().who,
                line: tape().lines[caught],
                sentence: caught,
            });
        },
        /** While somebody next to it still talks it `waits`, and you can look for the voice. */
        step(axis: number, dt: number, waits = false) {
            if (phase === 'over') return;
            if (!on) {
                if (waits) {
                    tune(axis, dt);
                    return;
                }
                on = true;
                open();
            }
            time += dt;
            tune(axis, dt);
            const { lines } = tape();
            if (phase === 'line') {
                if (spoken && time >= reading(this.line)) {
                    phase = 'gap';
                    time = 0;
                    ended = sentence;
                }
            } else if (phase === 'gap') {
                const last = sentence === lines.length - 1;
                if (time < (last ? TIMES.end : TIMES.gap)) return;
                if (!last) say(sentence + 1);
                else {
                    runs++;
                    emit({ type: 'rewind' });
                    say(0);
                }
            } else if (phase === 'back' && time >= TIMES.back) {
                runs++;
                emit({ type: 'rewind' });
                say(Math.max(0, sentence - 2));
            } else if (phase === 'pinned' && time >= TIMES.pinned) {
                at++;
                if (at < tapes.length) open();
                else {
                    phase = 'over';
                    emit({ type: 'heardAll' });
                }
            }
        },
    };
}
export type Radio = ReturnType<typeof createRadio>;

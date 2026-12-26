import { ease } from './maths';

/** Azure's number of a mouth shape, and when it starts in milliseconds. */
export type Viseme = readonly [id: number, ms: number];
export type Weights = Record<string, number>;

/**
 * Azure viseme id to the shapes that Avaturn faces have. The table follows TalkingHead (Mika
 * Suominen, MIT). Diphthongs use their open beginning.
 */
const SHAPES = [
    'sil',
    'aa', // æ ə ʌ
    'aa', // ɑ
    'O', // ɔ
    'E', // ɛ ʊ
    'RR', // ɝ
    'I', // j i ɪ
    'U', // w u
    'O', // o
    'aa', // aʊ
    'O', // ɔɪ
    'aa', // aɪ
    'kk', // h
    'RR', // ɹ
    'nn', // l
    'SS', // s z
    'CH', // ʃ tʃ dʒ ʒ
    'TH', // ð
    'FF', // f v
    'DD', // d t n θ
    'kk', // k g ŋ
    'PP', // p b m
] as const;

/** Lips have to touch for p, b and m, and teeth for f and v. The rest is relaxed speech. */
const STRENGTH: Partial<Record<(typeof SHAPES)[number], number>> = {
    PP: 1,
    FF: 1,
    aa: 0.78,
    O: 0.85,
    U: 0.85,
    E: 0.75,
    I: 0.75,
};

/** Milliseconds. A mouth gets ready a little before the sound. */
const LEAD = 45;
const LONGEST = 110;

export const visemeNames = [...new Set(SHAPES)]
    .filter((shape) => shape !== 'sil')
    .map((shape) => `viseme_${shape}`);

/** The mouth at a moment of the speech. Neighbouring sounds melt into each other. */
export function mouthAt(visemes: readonly Viseme[], ms: number): Weights {
    const weights: Weights = {};
    let low = 0;
    let high = visemes.length;
    // The last shape that has begun.
    while (low < high) {
        const middle = (low + high) >> 1;
        if (visemes[middle][1] - LEAD - LONGEST / 2 <= ms) low = middle + 1;
        else high = middle;
    }
    const arrival = (index: number) => {
        if (index >= visemes.length) return 0;
        const start = visemes[index][1];
        const before = index ? start - visemes[index - 1][1] : LONGEST;
        const after =
            index + 1 < visemes.length
                ? visemes[index + 1][1] - start
                : LONGEST;
        // Quick sounds have quick changes.
        const width = Math.max(30, Math.min(LONGEST, before, after));
        return ease((ms - (start - LEAD - width / 2)) / width);
    };
    for (
        let index = low - 1;
        index >= 0 && visemes[index][1] > ms - 1000;
        index--
    ) {
        const weight = arrival(index) * (1 - arrival(index + 1));
        const shape = SHAPES[visemes[index][0]];
        if (weight > 0.001 && shape && shape !== 'sil') {
            const name = `viseme_${shape}`;
            weights[name] =
                (weights[name] ?? 0) + weight * (STRENGTH[shape] ?? 0.8);
        }
        if (arrival(index) === 1) break;
    }
    return weights;
}

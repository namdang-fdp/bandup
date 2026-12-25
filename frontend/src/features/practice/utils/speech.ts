import type { SpokenSentence } from '../api/listening';

type Spoken = SpokenSentence['words'][number];
export type Mark = 'GOOD' | 'FAIR' | 'MISPRONOUNCED' | 'REPLACED' | 'OMITTED';
export type MarkedWord = {
    mark: Mark;
    score: number | null;
    /** What was said instead, when another word took its place. */
    instead?: string;
    /** Where it is in the recording. */
    startMs: number | null;
    endMs: number | null;
    phonemes: Spoken['phonemes'];
};

/** From here on a score is good, for a word as for a sentence. */
export const goodScore = 80;

/**
 * One mark for each word of the sentence, and the words that do not belong to it. Azure reports a
 * word said as quite another one as two things: one left out, and next to it one too many.
 */
export function markWords(words: Spoken[]) {
    const marked: MarkedWord[] = [];
    const extra: Spoken[] = [];
    let left: MarkedWord[] = [];
    let added: Spoken[] = [];
    function pair() {
        added.forEach((word, i) => {
            if (!left[i]) return void extra.push(word);
            const { text, startMs, endMs } = word;
            Object.assign(left[i], {
                mark: 'REPLACED',
                instead: text,
                startMs,
                endMs,
            });
        });
        left = [];
        added = [];
    }
    for (const word of words) {
        const { index, status, score, startMs, endMs, phonemes } = word;
        if (index === null || status === 'INSERTED') {
            added.push(word);
            continue;
        }
        if (status !== 'OMITTED') pair();
        const mark =
            status !== 'CORRECT'
                ? status
                : score! >= goodScore
                  ? 'GOOD'
                  : 'FAIR';
        marked[index] = { mark, score, startMs, endMs, phonemes };
        if (status === 'OMITTED') left.push(marked[index]);
    }
    pair();
    return { marked, extra };
}

/** Azure writes some sounds in another way than the dictionary the words come with. */
const asInDictionary: Record<string, string> = {
    ɹ: 'r',
    ɛ: 'e',
    i: 'iː',
    u: 'uː',
    ɑ: 'ɑː',
    ɔ: 'ɔː',
    ɝ: 'ɝː',
    g: 'ɡ',
};
export const sameIpa = (ipa: string) => asInDictionary[ipa] ?? ipa;

const vowel = /[aeiouyæɑɒɐʌəɚɛɜɝɪɔʊ]/;
const tips = { θ: 'th', ð: 'dh', ʃ: 'sh', iː: 'longI', ɪ: 'shortI' } as const;
export type Tip = (typeof tips)[keyof typeof tips] | 'ending' | 'other';

/** The one sound to work on, and which advice fits it. Null when nothing stands out. */
export function soundToFix({ soundToFix, words }: SpokenSentence) {
    if (!soundToFix) return null;
    const { wordIndex, phonemeIndex } = soundToFix;
    const phonemes = words.find(({ index }) => index === wordIndex)?.phonemes;
    const sound = phonemes?.[phonemeIndex];
    if (!phonemes || !sound) return null;
    // Azure writes the end of "happy" like the vowel of "sheep", but nobody has to hold it.
    const isWeakI =
        sound.ipa === 'i' &&
        phonemeIndex === phonemes.length - 1 &&
        phonemes.slice(0, -1).some((one) => vowel.test(one.ipa));
    const same = (symbol: string) =>
        isWeakI && sameIpa(symbol) === 'iː' ? 'i' : sameIpa(symbol);
    const ipa = same(sound.ipa);
    const heard = sound.heard && same(sound.heard);
    const isLast = !phonemes
        .slice(phonemeIndex)
        .some((one) => vowel.test(one.ipa));
    const tip: Tip =
        ipa in tips
            ? tips[ipa as keyof typeof tips]
            : isLast
              ? 'ending'
              : 'other';
    // Two ways to write one sound would read as "you said /iː/, it is /iː/".
    return { wordIndex, ipa, heard: heard === ipa ? null : heard, tip };
}

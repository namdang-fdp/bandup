import type { Answer } from '../api/speaking';

type Phrase = NonNullable<Answer['phrases']>[number];
export type Token =
    | { kind: 'word'; text: string; accuracy: number | null; weak: boolean }
    | { kind: 'pause'; seconds: number }
    | { kind: 'filler'; text: string };

/** The same limits as SpeechMeasurePolicy.java, so the page marks what was counted. */
const PAUSE = 1000;
const WEAK = 60;
const FILLERS = new Set([
    'um',
    'umm',
    'uh',
    'uhm',
    'er',
    'erm',
    'ah',
    'hmm',
    'mm',
    'mmm',
]);
const bare = (text: string) =>
    text.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

/**
 * What was said, with its pauses, fillers and unclear words. The written form of a phrase has the
 * capitals and full stops, and the single words have the times: they are joined where they agree.
 */
export function tokensOf(phrases: Phrase[]): Token[] {
    const tokens: Token[] = [];
    let end: number | null = null;
    for (const { text, words } of phrases) {
        const written = text.split(/\s+/).filter(Boolean);
        const same =
            written.length === words.length &&
            words.every((word, i) => bare(word.text) === bare(written[i]));
        words.forEach((word, i) => {
            if (end !== null && word.offsetMs - end > PAUSE)
                tokens.push({
                    kind: 'pause',
                    seconds: Math.round((word.offsetMs - end) / 1000),
                });
            end = word.offsetMs + word.durationMs;
            const shown = same ? written[i] : word.text;
            if (FILLERS.has(bare(word.text)))
                tokens.push({ kind: 'filler', text: shown });
            else
                tokens.push({
                    kind: 'word',
                    text: shown,
                    accuracy: word.accuracy,
                    weak: word.accuracy !== null && word.accuracy < WEAK,
                });
        });
    }
    return tokens;
}

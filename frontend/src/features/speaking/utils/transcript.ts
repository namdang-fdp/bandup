import type { Answer } from '../api/speaking';

type Phrase = NonNullable<Answer['phrases']>[number];
export type Token =
    | {
          kind: 'word';
          text: string;
          accuracy: number | null;
          weak: boolean;
          /** Seconds in the recording. */
          at: number;
          length: number;
      }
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
                    at: word.offsetMs / 1000,
                    length: word.durationMs / 1000,
                });
        });
    }
    return tokens;
}

export type Segment = {
    tokens: Token[];
    /** Which of the quotes this is. */
    quote?: number;
};

/** The same words with the quotes marked in them. A quote that is not found, or lies over another, is left out. */
export function segmentsOf(tokens: Token[], quotes: string[]): Segment[] {
    const said = tokens.flatMap((token, i) =>
        token.kind === 'pause' ? [] : [{ i, text: bare(token.text) }],
    );
    const found: { from: number; to: number; quote: number }[] = [];
    quotes.forEach((quote, index) => {
        const words = quote.split(/\s+/).map(bare).filter(Boolean);
        if (!words.length) return;
        for (let at = 0; at + words.length <= said.length; at++) {
            if (!words.every((word, i) => said[at + i].text === word)) continue;
            const from = said[at].i;
            const to = said[at + words.length - 1].i + 1;
            if (found.some((other) => from < other.to && other.from < to))
                continue;
            found.push({ from, to, quote: index });
            return;
        }
    });
    const segments: Segment[] = [];
    let end = 0;
    for (const { from, to, quote } of found.sort((a, b) => a.from - b.from)) {
        if (from > end) segments.push({ tokens: tokens.slice(end, from) });
        segments.push({ tokens: tokens.slice(from, to), quote });
        end = to;
    }
    if (end < tokens.length) segments.push({ tokens: tokens.slice(end) });
    return segments;
}

/** Where a word was said the least clearly, to hear it again. */
export function clearlyNot(answers: Answer[], wanted: string) {
    let found: { url: string; at: number; length: number } | undefined;
    let worst = Infinity;
    for (const { phrases, recordingUrl } of answers)
        for (const word of phrases?.flatMap(({ words }) => words) ?? []) {
            const accuracy = word.accuracy ?? 100;
            if (!recordingUrl || bare(word.text) !== bare(wanted)) continue;
            if (accuracy >= worst) continue;
            worst = accuracy;
            found = {
                url: recordingUrl,
                at: word.offsetMs / 1000,
                length: word.durationMs / 1000,
            };
        }
    return found;
}

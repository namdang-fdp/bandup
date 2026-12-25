/** What SentenceDictationRequest of practice takes. A longer sentence can be heard but not saved. */
export const maxWords = 300;

/**
 * Sentences too long to write down, usually because full stops are missing.
 * shortcut: cuts almost like SentencePolicy.java, which alone decides; let Spring report them if
 * the two ever disagree about a real lesson.
 */
export function longSentences(transcript: string) {
    const segments = new Intl.Segmenter('en', { granularity: 'sentence' });
    return transcript
        .split('\n')
        .flatMap((line) => [...segments.segment(line)])
        .map(({ segment }) => ({
            start: segment.trim().slice(0, 60),
            words: segment
                .split(/[\s\p{Pd}]+/u)
                .filter((word) => /[\p{L}\p{N}]/u.test(word)).length,
        }))
        .filter(({ words }) => words > maxWords);
}

/** Where a sentence is in the recording. Null when nobody could tell. */
export type Marks = { startMs: number | null; endMs: number | null };
export type Span = { start: number; end: number };

const before = 0.15;
const after = 0.25;

/**
 * The seconds to play for one sentence: a little more than its marks, so no sound is cut off, but
 * nothing of its neighbours. Without marks it is all there is between the neighbours that have them.
 */
export function spanOf(sentences: Marks[], index: number): Span {
    const { startMs, endMs } = sentences[index];
    const earlier = sentences.slice(0, index).findLast((one) => one.endMs);
    const later = sentences
        .slice(index + 1)
        .find((one) => one.startMs !== null);
    const from = (earlier?.endMs ?? 0) / 1000;
    const to = later ? later.startMs! / 1000 : Infinity;
    return {
        start:
            startMs === null ? from : Math.max(from, startMs / 1000 - before),
        end: endMs === null ? to : Math.min(to, endMs / 1000 + after),
    };
}

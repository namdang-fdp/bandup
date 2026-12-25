import type { Grading } from '../api/attempts';

type Feedback = NonNullable<Grading['feedback']>;

/** A stretch of the essay. All of them together are the essay, letter for letter. */
export type Piece = {
    text: string;
    /** The place in `corrections` of the one this belongs to. */
    correction?: number;
    /** Part of the passage that was written better. */
    upgraded: boolean;
    /** The last piece of its correction or of the passage. */
    endsCorrection: boolean;
    endsUpgrade: boolean;
};

type Span = { start: number; end: number };

/** Finds what the feedback quotes. A quote that is not there, or overlaps another, gets no mark. */
export function markEssay(
    essay: string,
    { corrections, upgrade }: Pick<Feedback, 'corrections' | 'upgrade'>,
): Piece[] {
    const fixes: (Span & { index: number })[] = [];
    const free = (quote: string, from: number) => {
        if (!quote) return undefined;
        for (
            let start = essay.indexOf(quote, from);
            start >= 0;
            start = essay.indexOf(quote, start + 1)
        ) {
            const end = start + quote.length;
            if (fixes.every((fix) => end <= fix.start || fix.end <= start))
                return { start, end };
        }
    };
    // They come in the order of the essay, which tells two equal quotes apart.
    let from = 0;
    corrections.forEach(({ quote }, index) => {
        const span = free(quote, from) ?? free(quote, 0);
        if (!span) return;
        fixes.push({ ...span, index });
        from = Math.max(from, span.end);
    });
    const start = upgrade?.quote ? essay.indexOf(upgrade.quote) : -1;
    const better: Span | undefined =
        start < 0 ? undefined : { start, end: start + upgrade!.quote.length };

    const cuts = [
        ...new Set([
            0,
            essay.length,
            ...[...fixes, ...(better ? [better] : [])].flatMap((span) => [
                span.start,
                span.end,
            ]),
        ]),
    ].sort((a, b) => a - b);
    return cuts.slice(1).map((end, i) => {
        const start = cuts[i];
        const inside = (span: Span) => span.start <= start && end <= span.end;
        const fix = fixes.find(inside);
        const upgraded = !!better && inside(better);
        return {
            text: essay.slice(start, end),
            correction: fix?.index,
            upgraded,
            endsCorrection: fix?.end === end,
            endsUpgrade: upgraded && better!.end === end,
        };
    });
}

/** The sentence a lesson starts with. */
import type { Lesson } from '../data/lessons';
import type { Line } from '../data/types';
import type { Built } from './places';

/**
 * The one you got wrong most in the chapter before, or else one you built there, or else
 * the one of the script. What you build is always said by Bu.
 */
export function openingLine(
    { after, lines }: Lesson,
    built: readonly Built[],
): { line: Line; misses: number } {
    const [worst] = built
        .filter(({ place }) => place === after)
        .toSorted((a, b) => b.misses - a.misses);
    if (!worst) return { line: lines[0], misses: 0 };
    const known = lines.find(({ en }) => en === worst.text);
    return {
        // Without a known meaning the sentence is shown in English alone.
        line: known ?? { who: 'bu', en: worst.text, vi: worst.text },
        misses: worst.misses,
    };
}

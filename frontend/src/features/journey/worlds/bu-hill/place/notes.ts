/** What is written at the bottom after an answer, and for how long. */
import type { Text } from '../../../data/types';

export type Because = {
    kind: 'right' | 'near' | 'wrong' | 'note';
    /** Instead of the usual first words. */
    head?: Text;
    /** The English sentence it is about. */
    quote?: string;
    text: Text;
    n: number;
};
/** Seconds to read it, in no hurry. */
const reading = ({ vi }: Text, quote = '') =>
    4 + (vi.length + quote.length) * 0.06;

/** Shows one reason at a time. `tell` is called when it changes. */
export function createNotes(tell: () => void) {
    let now: Because | undefined;
    let left = 0;
    let n = 0;
    return {
        get now() {
            return now;
        },
        show(note: Omit<Because, 'n'>) {
            now = { ...note, n: ++n };
            left = reading(note.text, note.quote);
            tell();
        },
        hide() {
            if (!now) return;
            now = undefined;
            tell();
        },
        step(dt: number) {
            if (!now) return;
            left -= dt;
            if (left > 0) return;
            now = undefined;
            tell();
        },
    };
}

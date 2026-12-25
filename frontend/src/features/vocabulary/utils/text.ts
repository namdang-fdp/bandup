import type { VocabCard } from '../api/decks';

/** The form in which the server stores text, as in VocabItemRequest.java. */
export const clean = (text: string) =>
    text
        .normalize('NFC')
        .replace(
            /[\u200B\u200C\u200E\u200F\u2060\uFEFF]|\u200D(?!\p{Extended_Pictographic})/gu,
            '',
        )
        .trim();

/** What is left when only differences that are no lapse of memory are taken away. */
export const plain = (text: string) =>
    clean(text)
        .toLowerCase()
        .replace(/[‘’ʼ`´]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s+/g, ' ')
        .replace(/[\s.]+$/, '');

/** Without what is easily left out in front of a word. */
const bare = (text: string) => plain(text).replace(/^(a|an|the|to) (?=.)/, '');

/** Shorter words differ too little from each other. */
const shortest = 5;

/** One letter too many, missing or wrong, or two that changed places. */
function isSlip(typed: string, term: string) {
    const [a, b] = [[...typed], [...term]];
    if (b.length < shortest) return false;
    const shorter = Math.min(a.length, b.length);
    let start = 0;
    while (start < shorter && a[start] === b[start]) start++;
    let end = 0;
    while (end < shorter - start && a.at(-1 - end) === b.at(-1 - end)) end++;
    const left = a.slice(start, a.length - end);
    const right = b.slice(start, b.length - end);
    return (
        (left.length < 2 && right.length < 2) ||
        (left.length === 2 && left.toReversed().join() === right.join())
    );
}

/** `other`: another word that means the same. `near`: the word is known, its spelling not quite. */
export function judge(
    typed: string,
    card: VocabCard,
    cards: Pick<VocabCard, 'term' | 'meaningVi'>[],
): 'right' | 'near' | 'other' | 'wrong' {
    const answer = plain(typed);
    if (answer === plain(card.term)) return 'right';
    const typedCards = cards.filter(({ term }) => plain(term) === answer);
    if (typedCards.length)
        return typedCards.some(
            ({ meaningVi }) => plain(meaningVi) === plain(card.meaningVi),
        )
            ? 'other'
            : 'wrong';
    const [own, term] = [bare(typed), bare(card.term)];
    return own === term || isSlip(own, term) ? 'near' : 'wrong';
}

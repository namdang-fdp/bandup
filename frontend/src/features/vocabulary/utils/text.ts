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

/** `other`: the term of another card that means the same. */
export function judge(
    typed: string,
    card: VocabCard,
    cards: VocabCard[],
): 'right' | 'other' | 'wrong' {
    const answer = plain(typed);
    if (answer === plain(card.term)) return 'right';
    return cards.some(
        ({ term, meaningVi }) =>
            plain(term) === answer &&
            plain(meaningVi) === plain(card.meaningVi),
    )
        ? 'other'
        : 'wrong';
}

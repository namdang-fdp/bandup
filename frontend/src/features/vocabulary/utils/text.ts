import type { VocabCard } from '../api/decks';
import { american, british } from './spellings';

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

/** What can be told apart by ear: a hyphen sounds like a space. */
const sounded = (text: string) => plain(text.replace(/[-‐‑–]/g, ' ')).trim();

/**
 * The spelling of a word that was read aloud, British or American. `near` is a slip and still a
 * mistake: it only weighs less, because the word was heard.
 */
export function judgeHeard(
    typed: string,
    card: VocabCard,
    cards: Pick<VocabCard, 'term' | 'meaningVi'>[],
): 'right' | 'near' | 'wrong' {
    const [answer, term] = [sounded(typed), sounded(card.term)];
    if (american(answer) === american(term)) return 'right';
    const others = cards.map((other) => ({
        ...other,
        term: sounded(other.term),
    }));
    return [british(term), american(term)].some(
        (term) => judge(answer, { ...card, term }, others) === 'near',
    )
        ? 'near'
        : 'wrong';
}

export type Part = { text: string; same: boolean };

/** Neighbours that are both the same, or both not, become one. */
function joined(letters: string[], same: Set<number>) {
    const parts: Part[] = [];
    letters.forEach((text, index) => {
        const last = parts.at(-1);
        if (last?.same === same.has(index)) last.text += text;
        else parts.push({ text, same: same.has(index) });
    });
    return parts;
}

/** Both texts cut where they differ, with as many letters as possible in common. */
export function differences(typed: string, term: string) {
    const [own, right] = [typed, term].map((text) => [
        ...clean(text)
            .replace(/\s+/g, ' ')
            .replace(/[\s.]+$/, ''),
    ]);
    const key = (letter: string) =>
        letter
            .toLowerCase()
            .replace(/[‘’ʼ`´]/, "'")
            .replace(/[-‐‑–]/, ' ');
    const fits = (i: number, j: number) => key(own[i]) === key(right[j]);
    /** How many letters the rest of both has in common. */
    const common = Array.from({ length: own.length + 1 }, () =>
        new Array<number>(right.length + 1).fill(0),
    );
    for (let i = own.length - 1; i >= 0; i--)
        for (let j = right.length - 1; j >= 0; j--)
            common[i][j] = fits(i, j)
                ? common[i + 1][j + 1] + 1
                : Math.max(common[i + 1][j], common[i][j + 1]);
    const same = { own: new Set<number>(), right: new Set<number>() };
    let [i, j] = [0, 0];
    while (i < own.length && j < right.length)
        if (fits(i, j)) {
            same.own.add(i++);
            same.right.add(j++);
        } else if (common[i + 1][j] >= common[i][j + 1]) i++;
        else j++;
    return { typed: joined(own, same.own), term: joined(right, same.right) };
}

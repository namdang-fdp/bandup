import { expect, test, vi } from 'vitest';
import { clozeOf } from '../../frontend/src/features/vocabulary/utils/cloze';
import {
    isKnown,
    pickRound,
    withPending,
} from '../../frontend/src/features/vocabulary/utils/progress';
import type { VocabCard } from '~/features/vocabulary/api';
import {
    cardSchema,
    toCard,
    toDeck,
    toForm,
} from '~/features/vocabulary/forms';
import { choiceAnswer, rateTyped } from '~/features/vocabulary/grading';
import { answered, startRound, viewRound } from '~/features/vocabulary/round';
import { nextDeck } from '~/features/vocabulary/shelves';
import { storable } from '~/lib/text';

vi.mock('~/lib/api/client', () => ({ http: {} }));

const card = (id: string, more: Partial<VocabCard> = {}): VocabCard => ({
    ...{ id, term: id, meaningVi: `nghĩa ${id}` },
    ...{ antonyms: [], collocations: [], synonyms: [], wordFamily: [] },
    ...{ exampleEn: null, exampleVi: null, ipa: null, level: null },
    ...{ partOfSpeech: null, sourceRef: null, sourceSentence: null },
    topic: null,
    sound: null,
    reviews: (['EN_VI', 'VI_EN'] as const).map((direction) => ({
        direction,
        state: 'NEW',
        lapses: 0,
        reps: 0,
        lastReviewedAt: null,
    })),
    ...more,
});
const abandon = card('abandon', { meaningVi: 'từ bỏ' });
const quit = card('quit', { meaningVi: 'từ bỏ' });
const deck = [abandon, quit, card('harvest')];

test('a round opens on the engine of the phone too', () => {
    // tests/setup.ts took it away, as on Hermes. The app closed here.
    expect(Array.prototype.toSorted.toString()).not.toContain('[native code]');
    const before = [...deck];
    expect(pickRound(deck, 'EN_VI', 2)).toEqual([abandon, quit]);
    expect([3, 1, 2].toSorted((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(deck).toEqual(before);
});

test.each([
    ['abandon', 'GOOD'],
    [' Abandon. ', 'GOOD'],
    ['abandn', 'HARD'],
    ['to abandon', 'HARD'],
    ['quit', 'other'],
    ['harvest', 'AGAIN'],
    ['leave', 'AGAIN'],
])('typing %j is graded %s', (typed, rating) => {
    expect(rateTyped(typed, abandon, deck)).toBe(rating);
});

test('a gap wants the form in the sentence', () => {
    const word = card('abandon', { exampleEn: 'They abandoned the ship.' });
    const cloze = clozeOf(word)!;
    expect(cloze.parts).toEqual(['They ', ' the ship.']);
    expect(rateTyped('abandoned', word, [word], cloze)).toBe('GOOD');
    expect(rateTyped('abandon', word, [word], cloze)).toBe('HARD');
    expect(rateTyped('left', word, [word], cloze)).toBe('AGAIN');
});

test('a wrong choice notes which card was taken for the right one', () => {
    expect(choiceAnswer(abandon, abandon, 'EN_VI')).toMatchObject({
        rating: 'GOOD',
        confusedItemId: undefined,
    });
    expect(choiceAnswer(abandon, quit, 'EN_VI', 900)).toMatchObject({
        itemId: 'abandon',
        rating: 'AGAIN',
        confusedItemId: 'quit',
        durationMs: 900,
    });
});

test('a missed card comes back until it is right once', () => {
    const cards = [card('a'), card('b')];
    let round = startRound(cards);
    round = answered(round, 'a', false);
    expect(viewRound(round, cards)).toMatchObject({ done: 0, total: 2 });
    expect(viewRound(round, cards).card?.id).toBe('b');
    round = answered(round, 'b', true);
    round = answered(round, 'a', false);
    expect(viewRound(round, cards).card?.id).toBe('a');
    round = answered(round, 'a', true);
    const end = viewRound(round, cards);
    expect(end.card).toBeUndefined();
    expect(end.missed.map(({ id }) => id)).toEqual(['a']);
});

test('a card that was deleted meanwhile drops out of the round', () => {
    const cards = [card('a'), card('b')];
    const view = viewRound(startRound(cards), [cards[1]]);
    expect(view).toMatchObject({ total: 1, done: 0 });
    expect(view.card?.id).toBe('b');
});

test('answers that wait on the phone already count on screen', () => {
    const pending = [
        {
            key: 'k',
            deckId: 'd',
            order: 1,
            answer: {
                answerId: 'x',
                itemId: 'a',
                direction: 'EN_VI',
                activity: 'CHOICE',
                rating: 'GOOD',
            },
        },
    ] as const;
    expect(withPending([card('a')], [...pending]).map(isKnown)).toEqual([true]);
});

test('a card keeps every field through the form', () => {
    const full = card('a', {
        level: 'B2',
        collocations: ['one', 'two'],
        exampleEn: 'An a.',
    });
    expect(toCard(toForm(full))).toMatchObject({
        term: 'a',
        level: 'B2',
        collocations: ['one', 'two'],
        exampleEn: 'An a.',
        synonyms: [],
    });
    expect(cardSchema.safeParse(toForm()).success).toBe(false);
    expect(toDeck({ title: ' Đọc ', description: '', topic: null })).toEqual({
        title: 'Đọc',
        description: '',
        topic: undefined,
    });
});

test('half an emoji and NUL never reach the server', () => {
    expect(storable('a\0b')).toBe('ab');
    expect(storable('x\ud83d')).toBe('x\ufffd');
    expect(storable('\ude00x')).toBe('\ufffdx');
    expect(storable('ok 😀😀')).toBe('ok 😀😀');
});

test('goes on with the deck studied last, or else one never opened', () => {
    const summary = (id: string, lastStudiedAt: string | null, known = 0) =>
        ({ id, lastStudiedAt, knownCount: known, itemCount: 5 }) as Parameters<
            typeof nextDeck
        >[0][number];
    const fresh = summary('fresh', null);
    const old = summary('old', '2026-12-01T00:00:00Z');
    const recent = summary('recent', '2026-12-20T00:00:00Z');
    const known = summary('known', '2026-12-25T00:00:00Z', 5);
    expect(nextDeck([fresh, old, known, recent])?.id).toBe('recent');
    expect(nextDeck([known, fresh])?.id).toBe('fresh');
    expect(nextDeck([known])).toBeUndefined();
});

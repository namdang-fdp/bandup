import { expect, it } from 'vitest';
import { parseDeck } from './use-stored-deck';

it('returns null for a missing or unusable deck', () => {
    expect(parseDeck(null)).toBeNull();
    expect(parseDeck('{broken')).toBeNull();
    expect(parseDeck('null')).toBeNull();
    expect(parseDeck('{"id":"1"}')).toBeNull();
});

it('returns a stored deck', () => {
    const deck = {
        id: '1',
        title: 'Deck',
        cards: [{ id: 'a', front: 'f', back: 'b' }],
    };
    expect(parseDeck(JSON.stringify(deck))).toEqual(deck);
});

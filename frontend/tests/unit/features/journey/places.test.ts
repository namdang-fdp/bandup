// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
    finishPlace,
    keepBuilt,
    loadPlaces,
} from '@/features/journey/logic/places';

const WORLD = 'detective-town';
const KEY = 'bandup.journey.detective-town.v1';

describe('places', () => {
    beforeEach(() => localStorage.clear());

    it('remembers a place once, in the order of the map', () => {
        finishPlace(WORLD, 'lesson-1');
        finishPlace(WORLD, 'play-1');
        finishPlace(WORLD, 'play-1');
        expect(loadPlaces(WORLD).done).toEqual(['play-1', 'lesson-1']);
        expect(loadPlaces('bu-hill').done).toEqual([]);
    });

    it('keeps the last try of a sentence and the places beside it', () => {
        finishPlace(WORLD, 'play-2');
        keepBuilt(WORLD, { place: 'play-2', text: 'Did you ring?', misses: 2 });
        keepBuilt(WORLD, { place: 'play-2', text: 'Did you ring?', misses: 0 });
        expect(loadPlaces(WORLD)).toEqual({
            done: ['play-2'],
            built: [{ place: 'play-2', text: 'Did you ring?', misses: 0 }],
        });
    });

    it.each(['not json', 'null', '{"done":["play-9"],"built":7}'])(
        'starts empty from a broken save: %s',
        (saved) => {
            localStorage.setItem(KEY, saved);
            expect(loadPlaces(WORLD)).toEqual({ done: [], built: [] });
        },
    );
});

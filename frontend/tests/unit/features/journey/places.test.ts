// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
    finishPlace,
    keepBuilt,
    loadPlaces,
} from '@/features/journey/logic/places';

const KEY = 'bandup.journey.detective-town.v1';

describe('places', () => {
    beforeEach(() => localStorage.clear());

    it('remembers a place once, in the order of the map', () => {
        finishPlace('lesson-1');
        finishPlace('play-1');
        finishPlace('play-1');
        expect(loadPlaces().done).toEqual(['play-1', 'lesson-1']);
    });

    it('keeps the last try of a sentence and the places beside it', () => {
        finishPlace('play-2');
        keepBuilt({ place: 'play-2', text: 'Did you ring?', misses: 2 });
        keepBuilt({ place: 'play-2', text: 'Did you ring?', misses: 0 });
        expect(loadPlaces()).toEqual({
            done: ['play-2'],
            built: [{ place: 'play-2', text: 'Did you ring?', misses: 0 }],
        });
    });

    it.each(['not json', 'null', '{"done":["play-9"],"built":7}'])(
        'starts empty from a broken save: %s',
        (saved) => {
            localStorage.setItem(KEY, saved);
            expect(loadPlaces()).toEqual({ done: [], built: [] });
        },
    );
});

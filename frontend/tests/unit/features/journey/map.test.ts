// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    before,
    currentPlace,
    lastPlace,
    placeState,
    standAt,
} from '@/features/journey/logic/map';
import { PLACES, type PlaceId } from '@/features/journey/logic/places';
import { detectiveTown } from '@/features/journey/worlds/detective-town';
import { routesOf } from '@/features/journey/worlds/world';

const states = (done: PlaceId[], routes: Partial<Record<PlaceId, string>>) =>
    PLACES.map((id) => placeState(id, done, routes));
const all = Object.fromEntries(PLACES.map((id) => [id, `/${id}`]));

describe('the order of the nine places', () => {
    it('opens one after the other when every chapter is there', () => {
        for (let n = 0; n < PLACES.length; n++) {
            const done = PLACES.slice(0, n);
            expect(currentPlace(done, all)).toBe(PLACES[n]);
            expect(states(done, all)).toEqual(
                PLACES.map((_, i) =>
                    i < n ? 'done' : i === n ? 'current' : 'locked',
                ),
            );
        }
        expect(currentPlace(PLACES, all)).toBeUndefined();
    });

    it('draws a chapter without a page locked and does not wait for it', () => {
        const some = { ...all, 'play-1': undefined, 'play-3': undefined };
        expect(currentPlace([], some)).toBe('lesson-1');
        expect(placeState('play-1', [], some)).toBe('locked');
        const done: PlaceId[] = ['lesson-1', 'play-2', 'lesson-2'];
        expect(placeState('play-3', done, some)).toBe('locked');
        expect(currentPlace(done, some)).toBe('lesson-3');
        expect(before('lesson-3', some)).toBe('lesson-2');
    });

    it('keeps what was open when a chapter is added before it', () => {
        const done: PlaceId[] = ['lesson-1', 'play-2'];
        expect(states(done, all).slice(0, 5)).toEqual([
            'current',
            'done',
            'done',
            'open',
            'locked',
        ]);
    });

    it('opens every chapter that you can play', () => {
        const routes = routesOf(detectiveTown);
        expect(Object.keys(routes).toSorted()).toEqual(PLACES.toSorted());
        expect(routes['play-2']).toBe('/journey/detective-town/play/2');
        expect(routes.boss).toBe('/journey/detective-town/play/boss');
        expect(routes['lesson-4']).toBe('/journey/detective-town/lesson/4');
        for (const page of ['', '/play/[n]', '/lesson/[n]'])
            expect(
                existsSync(`src/app/(public)/journey/[world]${page}/page.tsx`),
            ).toBe(true);
    });
});

describe('where Bu stood', () => {
    beforeEach(() => sessionStorage.clear());
    it('is remembered, and nothing else is taken for a place', () => {
        expect(lastPlace('detective-town')).toBeUndefined();
        standAt('detective-town', 'lesson-2');
        expect(lastPlace('bu-hill')).toBeUndefined();
        expect(lastPlace('detective-town')).toBe('lesson-2');
        sessionStorage.setItem('bandup.journey.detective-town.at', 'moon');
        expect(lastPlace('detective-town')).toBeUndefined();
    });
});

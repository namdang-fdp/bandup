import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { buildBody, MAGGIE } from '@/features/town/engine/body';
import { buildGlass } from '@/features/town/engine/glass';
import {
    createCat,
    createMaggie,
    type Nap,
    type Point,
} from '@/features/town/engine/neighbours';
import { moodNames } from '@/features/town/engine/sky';
import { PARTS, type Drink } from '@/features/town/engine/story';

const size = ({ attributes }: BufferGeometry) => attributes.position.count / 3;

it('leaves the player as they were', () => {
    const { torso, head, leg, arm } = buildBody();
    expect([torso, head, leg, arm].map(size)).toEqual([152, 4754, 192, 700]);
});

it('builds Maggie from the same joints, much lighter', () => {
    const { torso, head, leg, arm, book } = buildBody(MAGGIE);
    const all = [torso, head, leg, leg, arm, arm, book];
    expect(all.reduce((sum, part) => sum + size(part), 0)).toBeLessThan(3_800);
});

describe('Tom', () => {
    const drinks = PARTS.base.flatMap((base) =>
        PARTS.milk.flatMap((milk) =>
            PARTS.ice.map((ice): Drink => ({ base, milk, ice })),
        ),
    );

    it('gets a glass that shows what is in it', () => {
        const looks = drinks.map((drink) => {
            const { attributes } = buildGlass(drink);
            return Object.values(attributes)
                .map(({ array }) => array.join())
                .join();
        });
        expect(looks).toHaveLength(12);
        expect(new Set(looks).size).toBe(12);
    });
});

describe('Maggie', () => {
    const at = { x: 0, z: 0, face: 0 };
    /** Tells how she stands after so many seconds with you there, a tenth at a time. */
    function meet(maggie = createMaggie(at)) {
        return (you: Point | undefined, seconds = 0.1) => {
            let now = maggie.step(0.1, you);
            for (let i = 1; i < Math.round(seconds * 10); i++)
                now = maggie.step(0.1, you);
            return now;
        };
    }
    const ahead = (z: number) => ({ x: 0, z });

    it('waves once when you come near', () => {
        const stay = meet();
        expect(stay(ahead(7)).wave).toBeUndefined();
        expect(stay(ahead(5.9)).wave).toBe(0);
        expect(stay(ahead(5.9)).wave).toBeCloseTo(0.1);
        expect(stay(ahead(5.9), 2).wave).toBeUndefined();
        expect(stay(ahead(3), 20).wave).toBeUndefined();
    });

    it('does not wave again at the edge', () => {
        const stay = meet();
        let waves = 0;
        for (let i = 0; i < 10; i++) {
            if (stay(ahead(5.9)).wave === 0) waves++;
            stay(ahead(5.9), 3);
            stay(ahead(7.9), 3);
        }
        expect(waves).toBe(1);
    });

    it('waves again after you were far, or indoors', () => {
        const stay = meet();
        stay(ahead(5), 3);
        stay(ahead(8.1));
        expect(stay(ahead(5)).wave).toBe(0);
        stay(ahead(5), 3);
        stay(undefined);
        expect(stay(ahead(5)).wave).toBe(0);
    });

    it('turns to you the short way round, and back when you are gone', () => {
        const stay = meet(createMaggie({ ...at, face: Math.PI * 0.9 }));
        const way = -Math.PI * 0.9;
        const you = { x: Math.sin(way) * 3, z: Math.cos(way) * 3 };
        expect(stay(you, 2).turn).toBeCloseTo(Math.PI * 0.2, 1);
        expect(stay(ahead(20), 2).turn).toBeCloseTo(0, 1);
    });

    it('stands still with a hand up when motion is reduced', () => {
        const stay = meet(createMaggie(at, true));
        const beside = { x: 4, z: 0 };
        expect(stay(ahead(8.1)).wave).toBeUndefined();
        for (let i = 0; i < 50; i++)
            expect(stay(beside)).toEqual({ turn: 0, wave: 0 });
        expect(stay(ahead(8.1))).toEqual({ turn: 0, wave: undefined });
    });
});

describe('the cat', () => {
    /** Ten metres apart. */
    const naps = moodNames.map((mood, i): Nap => ({
        kind: 'nap',
        mood,
        x: i * 10,
        z: 0,
        face: 0,
        height: 1,
    }));
    const seen = () => true;
    const unseen = () => false;
    const beside = { x: 1, z: 0 };
    const away = { x: 3, z: 0 };

    it('starts where the mood says', () => {
        const cat = createCat(naps);
        expect(cat.step(0.1, 'dusk', seen).at.mood).toBe('dusk');
    });

    it.each(['morning', 'noon'])(
        'never leaves or arrives before your eyes, looking at the %s spot',
        (looking) => {
            const cat = createCat(naps);
            cat.step(0.1, 'morning', unseen);
            const watch = ({ mood }: Nap) => mood === looking;
            for (let i = 0; i < 50; i++)
                expect(cat.step(0.1, 'noon', watch).at.mood).toBe('morning');
            expect(cat.step(0.1, 'noon', unseen).at.mood).toBe('noon');
        },
    );

    it('ends where the last mood says', () => {
        const cat = createCat(naps);
        cat.step(0.1, 'morning', seen);
        for (const mood of ['noon', 'dusk', 'night'] as const)
            expect(cat.step(0.1, mood, seen).at.mood).toBe('morning');
        expect(cat.step(0.1, 'night', unseen).at.mood).toBe('night');
    });

    it('wakes up for you, and meows at most every eight seconds', () => {
        const cat = createCat(naps);
        const live = (you: Point | undefined, seconds: number) => {
            let meows = 0;
            let now = cat.step(0.1, 'morning', seen, you);
            for (let i = 0; i < seconds * 10; i++) {
                if (now.meow) meows++;
                now = cat.step(0.1, 'morning', seen, you);
            }
            return { ...now, meows };
        };
        expect(live(away, 2)).toMatchObject({ near: false, up: 0, meows: 0 });
        const met = live(beside, 3);
        expect(met).toMatchObject({ near: true, meows: 1 });
        expect(met.up).toBeGreaterThan(0.95);
        const left = live(away, 3);
        expect(left.near).toBe(false);
        expect(left.up).toBeLessThan(0.05);
        expect(live(beside, 1).meows).toBe(0);
        live(undefined, 8);
        expect(live(beside, 1).meows).toBe(1);
    });

    it('sleeps on when motion is reduced', () => {
        const cat = createCat(naps, true);
        const first = cat.step(0.1, 'morning', seen, beside);
        expect(first).toMatchObject({ near: true, meow: true, up: 0 });
        for (let i = 0; i < 20; i++)
            expect(cat.step(0.1, 'morning', seen, beside).up).toBe(0);
    });
});

import { expect, it } from 'vitest';
import { earshot } from '@/features/town/engine/earshot';

const none: ReadonlySet<string> = new Set();

it('hears people within 10 m and keeps them until 13 m', () => {
    const at = (metres: number, before = none) =>
        earshot([['an', metres]], before).has('an');
    expect(at(10)).toBe(true);
    expect(at(10.1)).toBe(false);
    expect(at(13, new Set(['an']))).toBe(true);
    expect(at(13.1, new Set(['an']))).toBe(false);
    expect(at(Infinity, new Set(['an']))).toBe(false);
});

it('hears the five nearest', () => {
    const crowd = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(
        (id, i) => [id, 9 - i] as const,
    );
    expect([...earshot(crowd, none)].sort()).toEqual(['c', 'd', 'e', 'f', 'g']);
});

it('does not swap two people who are about as far', () => {
    const near = ['a', 'b', 'c', 'd'].map((id) => [id, 1] as const);
    const before = new Set(['a', 'b', 'c', 'd', 'old']);
    const heard = (metres: number) =>
        earshot([...near, ['old', 5], ['new', metres]], before);
    expect(heard(4.5).has('old')).toBe(true);
    expect(heard(3.5).has('new')).toBe(true);
    expect(heard(3.5).size).toBe(5);
});

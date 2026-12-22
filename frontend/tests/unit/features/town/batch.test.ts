import { expect, it } from 'vitest';
import { Batch, createRandom } from '@/features/town/engine/batch';

const blob = (batch: Batch) => batch.blob(1, '#fff', 0, 0, 0);
const points = (batch: Batch) =>
    Array.from(batch.build().getAttribute('position').array);

it('builds the same shapes from the same seed', () => {
    const [a, b] = [41, 41].map((seed) => new Batch(createRandom(seed)));
    blob(a);
    blob(b);
    expect(points(a)).toEqual(points(b));
});

it('builds different shapes from the next seed', () => {
    const [a, b] = [1, 2].map((seed) => new Batch(createRandom(seed)));
    blob(a);
    blob(b);
    const other = points(b);
    const moved = points(a).map((value, i) => Math.abs(value - other[i]));
    expect(Math.max(...moved)).toBeGreaterThan(0.05);
});

it('is not disturbed by another batch', () => {
    const alone = new Batch(createRandom(41));
    blob(alone);
    blob(alone);
    const a = new Batch(createRandom(41));
    blob(a);
    blob(new Batch(createRandom(7)));
    blob(a);
    expect(points(a)).toEqual(points(alone));
});

it('gives every part its own id past 2048', () => {
    const batch = new Batch(createRandom(1));
    for (let i = 0; i < 3000; i++) batch.box(1, 1, 1, '#fff', i * 2, 0, 0);
    const ids = new Set(batch.build().getAttribute('partId').array);
    expect(ids.size).toBe(3000);
});

it('returns an empty geometry when nothing was added', () => {
    const empty = new Batch(createRandom(1)).build();
    expect(empty.getAttribute('position')).toBeUndefined();
});

import { expect, it } from 'vitest';
import { createQuality } from '@/features/town/engine/quality';

/** Runs a computer that takes `frame(share, time)` seconds to draw one frame, and tells its share at any time. */
function run(frame: (share: number, time: number) => number, seconds: number) {
    const quality = createQuality();
    const changes = [{ time: 0, share: 1 }];
    for (let time = 0; time < seconds;) {
        const { share } = changes.at(-1)!;
        const dt = frame(share, time);
        time += dt;
        const next = quality.next(dt);
        if (next !== share) changes.push({ time, share: next });
    }
    return {
        changes,
        at: (time: number) =>
            changes.findLast((change) => change.time <= time)!.share,
    };
}

it('leaves a smooth computer alone', () => {
    for (const fps of [60, 144])
        expect(run(() => 1 / fps, 60).changes).toHaveLength(1);
});

it('steps down until it is smooth', () => {
    const { at, changes } = run((share) => (share > 0.7 ? 1 / 40 : 1 / 60), 20);
    expect(changes.map(({ share }) => share)).toEqual([1, 0.8, 0.6]);
    expect(at(8)).toBe(0.6);
});

it('tries again, and waits twice as long after each failure', () => {
    const { changes } = run((share) => (share === 1 ? 1 / 40 : 1 / 60), 160);
    const tries = changes.filter(({ share, time }) => share === 1 && time);
    expect(tries).toHaveLength(3);
    [25, 68, 150].forEach((time, i) =>
        expect(Math.abs(tries[i].time - time)).toBeLessThan(4),
    );
});

it('comes back to full once the load is gone', () => {
    const { at } = run((_, time) => (time < 10 ? 1 / 40 : 1 / 60), 60);
    expect(at(9)).toBeLessThan(1);
    expect(at(50)).toBe(1);
});

it('gives up when fewer pixels do not help', () => {
    const { at, changes } = run(() => 1 / 30, 70);
    expect(changes.length).toBeGreaterThan(1);
    for (let time = 10; time < 70; time++) expect(at(time)).toBe(1);
});

it('ignores a hitch, the opening and a hidden tab', () => {
    const hitch = run((_, t) => (t > 10 && t < 10.02 ? 0.8 : 1 / 60), 30);
    expect(hitch.changes).toHaveLength(1);
    const opening = run((_, t) => (t < 2.9 ? 1 / 20 : 1 / 60), 30);
    expect(opening.changes).toHaveLength(1);
    const back = (t: number) => {
        if (t > 10 && t < 10.02) return 600;
        return t > 600 && t < 612.9 ? 1 / 30 : 1 / 60;
    };
    expect(run((_, t) => back(t), 640).changes).toHaveLength(1);
});

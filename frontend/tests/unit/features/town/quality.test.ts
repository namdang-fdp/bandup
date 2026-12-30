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

it('does not stay blurred because the first seconds were the slowest', () => {
    // A browser that saves power, and a screen of 50 Hz that is never smooth by our rule
    for (const steady of [30, 50]) {
        const { at } = run((_, t) => 1 / (t < 5 ? 25 : steady), 600);
        const blurred = Array.from({ length: 600 }, (_, t) => at(t) < 1);
        expect(blurred).toContain(true);
        expect(blurred.filter(Boolean).length).toBeLessThan(90);
        expect(at(599)).toBe(1);
    }
});

it('stays low on a weak card that is never smooth', () => {
    const fps = { 1: 20, 0.8: 30, 0.6: 45 };
    const { at } = run((share) => 1 / fps[share as 1 | 0.8 | 0.6], 600);
    const low = Array.from({ length: 600 }, (_, t) => at(t) === 0.6);
    expect(low.filter(Boolean).length).toBeGreaterThan(560);
});

it('keeps leaving it alone after a hidden tab', () => {
    const { at } = run((_, t) => (t > 20 && t < 20.04 ? 600 : 1 / 30), 665);
    for (let time = 10; time < 665; time++) expect(at(time)).toBe(1);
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

it('draws only the nearest others below 30 a second, and keeps to it', () => {
    const quality = createQuality();
    const watch = (fps: number, seconds: number) => {
        for (let i = 0; i < fps * seconds; i++) quality.next(1 / fps);
        return quality.people();
    };
    expect(watch(40, 20)).toBe(Infinity);
    expect(watch(20, 6)).toBe(Infinity);
    expect(watch(20, 10)).toBe(6);
    expect(watch(60, 60)).toBe(6);
});

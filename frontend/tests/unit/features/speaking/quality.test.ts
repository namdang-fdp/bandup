import { expect, it } from 'vitest';
import { createQuality } from '@/features/speaking/stage/quality';

function run(
    quality: ReturnType<typeof createQuality>,
    fps: number,
    seconds: number,
) {
    let hopeless = false;
    for (let t = 0; t < seconds; t += 1 / fps)
        hopeless ||= quality.next(1 / fps);
    return hopeless;
}

it('stays sharp on a computer that keeps up', () => {
    const quality = createQuality(2);
    expect(run(quality, 60, 60)).toBe(false);
    expect(quality.sharpness()).toBe(2);
});

it('never draws more pixels than the screen has', () => {
    expect(createQuality(1).sharpness()).toBe(1);
    expect(createQuality(1.75).sharpness()).toBe(1.5);
    expect(createQuality(4).sharpness()).toBe(2);
});

it('draws fewer pixels step by step when it is slow, and gives up only when it is hopeless', () => {
    const quality = createQuality(2);
    expect(run(quality, 30, 60)).toBe(false);
    expect(quality.sharpness()).toBe(0.8);
    expect(run(createQuality(2), 8, 60)).toBe(true);
});

it('forgives one bad moment and a hidden tab', () => {
    const quality = createQuality(2);
    run(quality, 60, 5);
    run(quality, 20, 1.5);
    run(quality, 60, 5);
    quality.next(30);
    expect(run(quality, 60, 5)).toBe(false);
    expect(quality.sharpness()).toBe(2);
});

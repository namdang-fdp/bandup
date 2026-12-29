// @vitest-environment jsdom
import { act } from 'react';
import type { Group, Mesh } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Others } from '@/features/town/components/others';
import { COMPANY, lookOf } from '@/features/town/engine/body';
import { createTown, type TownState } from '@/features/town/engine/town';
import { createCrowd, type Walker } from '@/features/town/live/crowd';
import { createSayings, type Sayings } from '@/features/town/live/sayings';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import { stage } from './stage';

let now: number;
let town: TownState;
let sayings: Sayings;
let crowd: ReturnType<typeof createCrowd>;
let close: (() => Promise<void>) | undefined;

const at = (id: string, x: number, z: number, more: Partial<Walker> = {}) => ({
    id,
    place: 'ALLEY' as const,
    x,
    z,
    face: 0,
    pace: 0,
    air: 0,
    seat: false,
    ...more,
});

async function show() {
    const shown = await stage(
        <Others
            town={town}
            crowd={crowd}
            sayings={sayings}
            ids={crowd.ids()}
        />,
    );
    close = shown.close;
    const figures = shown.scene.children as Group[];
    const byId = (id: string) => figures[crowd.ids().indexOf(id)];
    return { ...shown, byId, figures };
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    now = 0;
    town = createTown({ alley, cafe }, true);
    crowd = createCrowd(() => now);
    sayings = createSayings(() => now);
});
afterEach(async () => {
    await act(async () => close?.());
    close = undefined;
    vi.unstubAllGlobals();
});

it('stands where the others are, on the ground or on their seat', async () => {
    const seat = alley.uses.find(({ kind }) => kind === 'seat')!;
    crowd.hear([
        at('an', 1, -2),
        at('binh', seat.x, seat.z, { seat: true, face: seat.face }),
    ]);
    const { byId, frame } = await show();
    frame();
    expect(byId('an').position).toMatchObject({ x: 1, z: -2 });
    expect(byId('an').position.y).toBeCloseTo(alley.groundAt(1, -2));
    const [rig, shadow] = byId('binh').children as [Group, Mesh];
    expect(shadow.visible).toBe(false);
    expect(rig.children[2].rotation.x).toBeCloseTo(-1.35);
});

it('swings the legs of who walks, and not of who stopped', async () => {
    crowd.hear([at('an', 0, 0, { pace: 1 })]);
    const { byId, frame } = await show();
    const legs = () => {
        const [rig] = byId('an').children as [Group];
        return rig.children[2].rotation.x;
    };
    let most = 0;
    for (let i = 1; i < 30; i++) {
        now += 200;
        crowd.hear([at('an', 0, -i * 0.38, { pace: 1 })]);
        frame(0.2);
        most = Math.max(most, Math.abs(legs()));
    }
    expect(most).toBeGreaterThan(0.4);
    now += 2_000;
    frame();
    expect(legs()).toBeCloseTo(0);
});

it('shows the café only inside, and the yard through its window', async () => {
    crowd.hear([
        at('inside', -7, -24, { place: 'CAFE' }),
        at('yard', -6, -15),
        at('far', 0, -40),
    ]);
    const { byId, frame } = await show();
    const seen = () =>
        ['inside', 'yard', 'far'].filter((id) => byId(id).visible);
    frame();
    expect(seen()).toEqual(['yard', 'far']);
    town.enter('cafe');
    frame();
    expect(seen()).toEqual(['inside', 'yard']);
});

it('draws the nearest six when the computer is too slow for all', async () => {
    crowd.hear(Array.from({ length: 11 }, (_, i) => at(`p${i}`, 0, -i - 1)));
    const { figures, byId, frame } = await show();
    frame();
    expect(figures.filter(({ visible }) => visible)).toHaveLength(11);
    town.quality.people = () => 6;
    // The choice is made in one frame and drawn in the next.
    frame();
    frame();
    expect(figures.filter(({ visible }) => visible)).toHaveLength(6);
    expect(byId('p5').visible).toBe(true);
    expect(byId('p6').visible).toBe(false);
});

it('gives everybody one of six looks, and all of them are used', () => {
    const ids = Array.from({ length: 60 }, () => crypto.randomUUID());
    expect(new Set(ids.map(lookOf)).size).toBe(COMPANY.length);
    expect(lookOf(ids[0])).toBe(lookOf(ids[0]));
});

it('waves with the arm that is up, and stops by itself', async () => {
    vi.useFakeTimers();
    try {
        crowd.hear([at('an', 1, -2)]);
        const { byId, frame } = await show();
        const arm = () => {
            const [rig] = byId('an').children as [Group];
            return rig.children[5].rotation.z;
        };
        frame();
        expect(arm()).toBeCloseTo(0.16);
        sayings.see('an', 'WAVE');
        frame();
        expect(arm()).toBeGreaterThan(2);
        vi.advanceTimersByTime(3_000);
        frame();
        expect(arm()).toBeCloseTo(0.16);
    } finally {
        vi.useRealTimers();
    }
});

// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { moodAt, shadowCentre } from '@/features/town/engine/sky';
import { useMood } from '@/features/town/hooks/use-mood';

let root: Root;
let button: HTMLButtonElement;

function Sky() {
    const [mood, choose] = useMood();
    return <button onClick={() => choose('night')}>{mood}</button>;
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ now: new Date(2026, 11, 22, 15, 59) });
    const container = document.createElement('div');
    root = createRoot(container);
    act(() => root.render(<Sky />));
    button = container.querySelector('button')!;
});

afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it.each([
    [0, 'night'],
    [4, 'night'],
    [5, 'morning'],
    [9, 'morning'],
    [10, 'noon'],
    [15, 'noon'],
    [16, 'dusk'],
    [18, 'dusk'],
    [19, 'night'],
    [23, 'night'],
])('hour %i is %s', (hour, expected) => {
    expect(moodAt(hour)).toBe(expected);
});

it('follows the clock while the page stays open', () => {
    expect(button.textContent).toBe('noon');
    act(() => vi.advanceTimersByTime(2 * 60_000));
    expect(button.textContent).toBe('dusk');
});

it('keeps the mood the player picked', () => {
    act(() => button.click());
    expect(button.textContent).toBe('night');
    act(() => vi.advanceTimersByTime(2 * 60_000));
    expect(button.textContent).toBe('night');
});

it('stops watching the clock once the page is left', () => {
    expect(vi.getTimerCount()).toBe(1);
    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
});

it.each([
    [1, 1, 0, 0],
    [2.4, 2.4, 0, 0],
    [2.6, 0, 5, 0],
    [-12, -46, -10, -45],
])('at %d, %d the shadows are drawn around %d, %d', (x, z, cx, cz) => {
    expect(shadowCentre(x, z)).toEqual([cx, cz]);
});

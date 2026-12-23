// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
    between,
    cropAt,
    flats,
    frameAt,
    groundAt,
    STOPS,
} from '@/features/town/hill/path';

let fail: () => void;
vi.mock('@/features/town/fonts', () => ({ signFamily: 'Sign' }));
vi.mock('@/features/town/components/hill-scene', () => ({
    HillScene: ({ onFail }: { onFail: () => void }) => {
        fail = onFail;
        return <p>the hill</p>;
    },
}));

/** The device under test. */
const computer = { width: 1440, height: 900, calm: false };
let device: typeof computer;
let gpu: string;
let root: Root;
let container: HTMLElement;

/** Enough of matchMedia for the queries the hill asks. */
const answers = (query: string) =>
    query.split(',').some((choice) =>
        choice.split(' and ').every((part) => {
            const size = Number(part.match(/\d+/)?.[0]);
            if (part.includes('min-width')) return device.width >= size;
            if (part.includes('max-width')) return device.width <= size;
            if (part.includes('min-height')) return device.height >= size;
            if (part.includes('portrait')) return device.width <= device.height;
            if (part.includes('reduced-motion')) return !device.calm;
            throw new Error(`Unknown query: ${part}`);
        }),
    );

async function open() {
    vi.resetModules();
    const { Hill } = await import('@/features/town/components/hill');
    await act(async () => root.render(<Hill progress={{ current: 0 }} />));
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 450)));
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    device = { ...computer };
    gpu = 'Apple GPU';
    vi.stubGlobal('matchMedia', (query: string) => ({
        get matches() {
            return answers(query);
        },
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        (() => ({
            getExtension: () => ({ loseContext() {} }),
            getParameter: () => gpu,
        })) as never,
    );
    Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: { load: async () => [] },
    });
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('never goes down while climbing', () => {
    let last = -Infinity;
    for (let x = -10; x <= 40; x += 0.05) {
        expect(groundAt(x)).toBeGreaterThanOrEqual(last);
        last = groundAt(x);
    }
});

it('rests on flat ground at every stop', () => {
    STOPS.forEach((x, i) => {
        expect(groundAt(x)).toBe(flats[i].y);
        expect(x).toBeGreaterThan(flats[i].x0);
        expect(x).toBeLessThan(flats[i].x1);
    });
});

it('starts at the street, stops at each level and ends at C1', () => {
    expect(between(0)).toEqual({ from: 0, to: 1, k: 0 });
    expect(between(1)).toEqual({ from: 2, to: 3, k: 1 });
    // Scrolling past either end changes nothing.
    expect(between(-0.2)).toEqual(between(0));
    expect(between(1.2)).toEqual(between(1));
    // A little before and after a stop is the same place.
    for (const aspect of [16 / 9, 9 / 19])
        for (const stop of [1 / 3, 2 / 3]) {
            const before = frameAt(stop - 0.02, aspect);
            const after = frameAt(stop + 0.02, aspect);
            expect(before.x).toBeCloseTo(after.x);
            expect(before.far).toBeCloseTo(after.far);
        }
});

it('shows a phone the same part of the picture as landing.css', () => {
    expect(cropAt(0, 390)).toBe(0);
    expect(cropAt(0, 820)).toBe(0.5);
    for (const width of [390, 820])
        for (const stop of [1 / 3, 2 / 3, 1])
            expect(cropAt(stop, width)).toBeCloseTo(0.62);
    const css = readFileSync('src/features/marketing/landing.css', 'utf8');
    expect(css).toContain('object-position: 50% 62%');
});

it.each([
    ['a computer', {}],
    ['a phone held upright', { width: 390, height: 664 }],
    ['a tablet held upright', { width: 820, height: 1180 }],
])('runs live on %s', async (_, change) => {
    device = { ...computer, ...change };
    await open();
    expect(container.textContent).toBe('the hill');
});

it.each([
    ['is a small window', { width: 899, height: 700 }],
    ['is low', { height: 599 }],
    ['is a phone on its side', { width: 844, height: 390 }],
    ['asks for less motion', { calm: true }],
])('leaves the still picture when the device %s', async (_, change) => {
    device = { ...computer, ...change };
    await open();
    expect(container.textContent).toBe('');
});

it('leaves the still picture where the ink cannot be drawn', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await open();
    expect(container.textContent).toBe('');
});

it('leaves the still picture where the processor would draw', async () => {
    gpu =
        'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)';
    await open();
    expect(container.textContent).toBe('');
});

it('takes the scene away when it fails', async () => {
    await open();
    await act(async () => fail());
    expect(container.textContent).toBe('');
});

// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FlipWords } from '@/features/marketing/components/flip-words';

let root: Root;
let container: HTMLElement;
let calm: boolean;
let bottom: number;

const now = () => container.querySelector('.flip-in')!.textContent;
const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));
const show = () =>
    act(async () =>
        root.render(
            <FlipWords
                words={[{ text: 'từng bậc' }, { text: 'B1', level: 'B1' }]}
            />,
        ),
    );

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    [calm, bottom] = [false, 100];
    vi.stubGlobal('matchMedia', () => ({ matches: calm }));
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        () => ({ bottom }) as DOMRect,
    );
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('takes the words in turn and starts over', async () => {
    await show();
    expect(now()).toBe('từng bậc');
    await wait(2800);
    expect(now()).toBe('B1');
    expect(container.querySelector('.flip-out')!.textContent).toBe('từng bậc');
    await wait(2800);
    expect(now()).toBe('từng\u00a0bậc');
});

it('rests while it is scrolled away', async () => {
    await show();
    bottom = -1;
    await wait(9000);
    expect(now()).toBe('từng bậc');
});

it('stays on the first words for a visitor who asked for less motion', async () => {
    calm = true;
    await show();
    await wait(9000);
    expect(now()).toBe('từng bậc');
});

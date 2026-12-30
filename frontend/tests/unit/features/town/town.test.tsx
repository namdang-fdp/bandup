// @vitest-environment jsdom
import { NextIntlClientProvider } from 'next-intl';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import messages from '../../../../messages/vi.json';

vi.mock('@/features/town/fonts', () => ({
    signFamily: 'Sign',
    headingFont: 'heading',
}));
vi.mock('@/features/town/components/scene', () => ({
    Scene: () => <p>the scene</p>,
}));
vi.mock('@/features/town/components/bench', () => ({
    Bench: ({ fallback }: { fallback: ReactNode }) => (
        <div>the bench, or {fallback}</div>
    ),
}));

/** The device under test. */
let mouse: boolean;
let extensions: string[] | null;
let mouseChanged: () => void;
let root: Root;
let container: HTMLElement;
const getContext = vi.fn();
const loseContext = vi.fn();

const settle = () =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function open(signedIn = false) {
    // The WebGL answer is kept for the life of the page, so each test is a new page.
    vi.resetModules();
    const { Town } = await import('@/features/town/components/town');
    await act(async () => {
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <Town signedIn={signedIn} />
            </NextIntlClientProvider>,
        );
    });
    await settle();
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mouse = true;
    extensions = ['EXT_color_buffer_float', 'WEBGL_lose_context'];
    vi.stubGlobal('matchMedia', () => ({
        get matches() {
            return mouse;
        },
        addEventListener: (_: string, listener: () => void) => {
            mouseChanged = listener;
        },
        removeEventListener: () => {},
    }));
    getContext.mockImplementation(
        () =>
            extensions && {
                getExtension: (name: string) =>
                    extensions?.includes(name) ? { loseContext } : null,
            },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        getContext,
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
    vi.clearAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('asks for a computer when there is no mouse', async () => {
    mouse = false;
    await open();
    expect(container.textContent).toContain(messages.town.needMouse);
    expect(container.textContent).not.toContain('the scene');
    expect(getContext).not.toHaveBeenCalled();
});

it('opens the scene once a mouse is plugged in', async () => {
    mouse = false;
    await open();
    mouse = true;
    await act(async () => mouseChanged());
    await settle();
    expect(container.textContent).toContain('the scene');
});

it('explains a missing WebGL 2', async () => {
    extensions = null;
    await open();
    expect(container.textContent).toContain(messages.town.needWebgl);
    expect(container.textContent).not.toContain('the scene');
});

it('explains a missing float colour buffer', async () => {
    extensions = ['WEBGL_lose_context'];
    await open();
    expect(container.textContent).toContain(messages.town.needWebgl);
});

it('opens the scene and frees the test context', async () => {
    await open();
    expect(container.textContent).toContain('the scene');
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(loseContext).toHaveBeenCalledTimes(1);
});

it('has a bench for who is signed in and cannot see the scene', async () => {
    mouse = false;
    await open(true);
    expect(container.textContent).toContain('the bench');
    act(() => root.unmount());
    root = createRoot(container);
    mouse = true;
    extensions = null;
    await open(true);
    expect(container.textContent).toContain('the bench');
    act(() => root.unmount());
    root = createRoot(container);
    await open();
    expect(container.textContent).not.toContain('the bench');
    expect(container.querySelector('a[href="/auth/login"]')).not.toBeNull();
});

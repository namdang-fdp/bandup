// @vitest-environment jsdom
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Hud } from '@/features/town/components/hud';
import type { Offer } from '@/features/town/engine/player';
import en from '../../../../messages/en.json';
import vi_ from '../../../../messages/vi.json';

let root: Root;
let container: HTMLElement;

/** What the page offers, read out by screen readers. */
function offered(offer?: Offer, locale: 'vi' | 'en' = 'vi') {
    act(() =>
        root.render(
            <NextIntlClientProvider
                locale={locale}
                messages={{ vi: vi_, en }[locale]}
            >
                <Hud
                    mood="noon"
                    onMood={() => {}}
                    muted={false}
                    onMute={() => {}}
                    onEnter={() => {}}
                    offer={offer}
                />
            </NextIntlClientProvider>,
        ),
    );
    return container.querySelector('output')!;
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
});

it('names the key next to what it does', () => {
    const sit = offered('sit');
    expect(sit.querySelector('b')!.textContent).toBe('E');
    expect(sit.textContent).toBe('E ngồi xuống');
    expect(offered('stand').textContent).toBe('E đứng dậy');
    expect(offered('sit', 'en').textContent).toBe('E sit down');
});

it('names the key for the café door', () => {
    const enter = offered('enter');
    expect(enter.querySelector('b')!.textContent).toBe('E');
    expect(enter.textContent).toBe('E vào quán Mây');
    expect(offered('leave').textContent).toBe('E ra hẻm');
    expect(offered('enter', 'en').textContent).toBe('E enter Mây café');
    expect(offered('leave', 'en').textContent).toBe('E back to the alley');
});

it('stays there, empty, with nothing to offer', () => {
    const output = offered('sit');
    expect(offered()).toBe(output);
    expect(output.textContent).toBe('');
});

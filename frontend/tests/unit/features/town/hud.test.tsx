// @vitest-environment jsdom
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Hud } from '@/features/town/components/hud';
import type { Offer } from '@/features/town/engine/player';
import type { Talk } from '@/features/town/engine/visit';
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

const onMood = vi.fn();
const onChoose = vi.fn();
/** Draws what is going on between you and Tom. */
function talking(talk: Talk, locale: 'vi' | 'en' = 'vi') {
    act(() =>
        root.render(
            <NextIntlClientProvider
                locale={locale}
                messages={{ vi: vi_, en }[locale]}
            >
                <Hud
                    mood="noon"
                    onMood={onMood}
                    muted={false}
                    onMute={() => {}}
                    onEnter={() => {}}
                    talk={talk}
                    onChoose={onChoose}
                />
            </NextIntlClientProvider>,
        ),
    );
    return container.querySelector('section')!;
}
const press = (code: string, repeat = false) =>
    act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code, repeat }));
    });
const REPLIES = ['Hello!', 'What can I get you?', 'Hot today, right?'];

beforeEach(() => {
    onMood.mockClear();
    onChoose.mockClear();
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

it('shows what Tom says as English subtitles, after what you said', () => {
    const talk = { line: 'Hi there!', yours: 'Hello!', busy: true };
    const box = talking(talk);
    const said = box.querySelector('[aria-live]')!;
    expect(said.textContent).toBe('Bạn: Hello!Tom: Hi there!');
    const english = [...said.querySelectorAll('[lang=en]')];
    expect(english.map((it) => it.textContent)).toEqual([
        'Hello!',
        'Hi there!',
    ]);
    expect(talking(talk, 'en').textContent).toContain('You: Hello!');
    // The same one stays, or screen readers would miss the next sentence.
    talking({ busy: false });
    expect(container.querySelector('[aria-live]')).toBe(said);
    expect(said.textContent).toBe('');
});

it('answers with the number keys or the mouse, and leaves the sky alone', () => {
    const box = talking({ line: 'Hi!', replies: REPLIES, busy: true });
    const buttons = [...box.querySelectorAll('button')];
    expect(buttons.map((it) => it.textContent)).toEqual(
        REPLIES.map((reply, i) => `${i + 1}${reply}`),
    );
    press('Digit2');
    act(() => buttons[2].click());
    expect(onChoose.mock.calls).toEqual([[1], [2]]);
    expect(onMood).not.toHaveBeenCalled();
});

it('takes a key held down for one press', () => {
    talking({ replies: REPLIES, busy: true });
    press('Digit1');
    press('Digit1', true);
    press('Digit1', true);
    expect(onChoose).toHaveBeenCalledOnce();
});

it('changes the sky again when you are not at work', () => {
    talking({ busy: true });
    press('Digit4');
    expect(onMood).not.toHaveBeenCalled();
    expect(container.textContent).toContain('1–3 chọn');
    talking({ busy: false });
    press('Digit4');
    expect(onMood).toHaveBeenCalledWith('night');
    expect(container.textContent).toContain('1–4 đổi trời');
});

it('asks for each part of the drink', () => {
    const steps = (locale: 'vi' | 'en') =>
        (['base', 'milk', 'ice'] as const).map((brewing) => {
            const box = talking({ brewing, busy: true }, locale);
            return [...box.querySelectorAll('p, button')].map(
                (it) => it.textContent,
            );
        });
    expect(steps('vi')).toEqual([
        ['Chọn nền', '1Cà phê', '2Trà'],
        ['Chọn sữa', '1Không sữa', '2Ít sữa', '3Nhiều sữa'],
        ['Chọn đá', '1Có đá', '2Không đá'],
    ]);
    expect(steps('en')).toEqual([
        ['Pick a base', '1Coffee', '2Tea'],
        ['Pick the milk', '1No milk', '2A little milk', '3Lots of milk'],
        ['Pick the ice', '1With ice', '2No ice'],
    ]);
    expect(container.querySelector('output')!.textContent).toBe(
        'E throw it away and start over',
    );
});

it('says where to go with the drink, unless a door or a seat is nearer', () => {
    talking({ offer: 'toBrew', busy: true });
    const output = container.querySelector('output')!;
    expect(output.textContent).toBe('Pha món ở máy cà phê màu đỏ');
    talking({ offer: 'serve', busy: true }, 'en');
    expect(output.textContent).toBe('E hand Tom his glass');
    expect(offered('sit').textContent).toBe('E ngồi xuống');
});

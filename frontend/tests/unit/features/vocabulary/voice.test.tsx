// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/vocabulary/api/decks';
import { ChoiceRound } from '@/features/vocabulary/components/choice-round';
import { DeckPage } from '@/features/vocabulary/components/deck-page';
import { FlipRound } from '@/features/vocabulary/components/flip-round';
import { TypeRound } from '@/features/vocabulary/components/type-round';
import { bestVoice } from '@/features/vocabulary/hooks/use-voice';
import messages from '../../../../messages/vi.json';
import { act } from 'react';
import { button, click, setup } from '../../render';
import { deck } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');

const t = messages.vocabulary;
const screen = setup();
const voice = (lang: string, localService: boolean) =>
    ({ lang, localService }) as SpeechSynthesisVoice;
const spoken: string[] = [];
let voices: SpeechSynthesisVoice[];
let changed: () => void;
const listen = () => button('Nghe ');

beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    localStorage.clear();
    spoken.length = 0;
    voices = [voice('en-US', true)];
    vi.stubGlobal(
        'SpeechSynthesisUtterance',
        class {
            constructor(public text: string) {}
        },
    );
    vi.stubGlobal('speechSynthesis', {
        getVoices: () => voices,
        addEventListener: (_: string, listener: () => void) =>
            (changed = listener),
        removeEventListener() {},
        cancel() {},
        speak: ({ text }: { text: string }) => spoken.push(text),
    });
    vi.mocked(api.getDeck).mockResolvedValue(deck());
});

it('prefers a British voice, and one of the device over any that is online', () => {
    const all = [
        voice('vi-VN', true),
        voice('en-US', false),
        voice('en-GB', false),
        voice('en_US', true),
        voice('en_GB', true),
    ];
    for (const best of [4, 3, 2, 1])
        expect(bestVoice(all.slice(0, best + 1))).toBe(all[best]);
    expect(bestVoice(all.slice(0, 1))).toBeUndefined();
});

it('reads a word aloud from the list, only when asked', async () => {
    await screen.render(<DeckPage id="d-1" />);
    expect(spoken).toEqual([]);
    await click('Nghe landfill');
    expect(spoken).toEqual(['landfill']);
});

it('shows the button once the browser has found an English voice', async () => {
    voices = [voice('vi-VN', true)];
    await screen.render(<DeckPage id="d-1" />);
    expect(listen()).toBeUndefined();
    voices = [voice('en-GB', false)];
    await act(async () => changed());
    expect(listen()).toBeDefined();
});

it('does not read the answer out before it was given', async () => {
    history.replaceState(null, '', '/?direction=vi-en');
    await screen.render(<FlipRound id="d-1" />);
    expect(listen()).toBeUndefined();
    await click(t.deck.flip);
    expect(listen()).toBeDefined();
    await screen.render(<ChoiceRound id="d-1" />);
    expect(listen()).toBeUndefined();
    await click(document.querySelector<HTMLButtonElement>('ol button')!);
    expect(listen()).toBeDefined();
    await screen.render(<TypeRound id="d-1" />);
    expect(listen()).toBeUndefined();
    await click(t.type.giveUp);
    expect(listen()).toBeDefined();
});

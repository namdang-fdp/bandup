// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/vocabulary/api/decks';
import { DeckPage } from '@/features/vocabulary/components/deck-page';
import { ListenRound } from '@/features/vocabulary/components/listen-round';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';
import { card, deck, server } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');

const t = messages.vocabulary;
const screen = setup();
const british = { lang: 'en-GB', localService: true } as SpeechSynthesisVoice;
let voices: SpeechSynthesisVoice[];
let changed: () => void;
/** What was read out, and `-` where the sound was stopped. */
let sound: string[];
const spoken = () => sound.filter((word) => word !== '-');
/** The files that were played, those fetched ahead, and whether they fail to load. */
let played: string[];
let fetched: string[];
let broken: boolean;
let backend: ReturnType<typeof server>;
let user = 0;

const cards = () => [
    card('commute', 'đi lại hằng ngày', {
        ipa: '/kəˈmjuːt/',
        exampleEn: 'I commute by bus.',
        exampleVi: 'Tôi đi làm bằng xe buýt.',
    }),
    card('landfill', 'bãi chôn rác'),
];
const open = () => screen.render(<ListenRound id="d-1" />, { id: `l-${user}` });
const field = () => document.querySelector<HTMLInputElement>('input')!;
/** As a browser does it: Enter in a field sends the form, and on a button it clicks. */
const enter = async () => {
    await act(async () => {
        const target = document.activeElement!;
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        target.dispatchEvent(event);
        if (event.defaultPrevented) return;
        if (target instanceof HTMLInputElement) target.form!.requestSubmit();
        if (target instanceof HTMLButtonElement) target.click();
    });
    await settle();
};
const answer = async (typed: string) => {
    expect(document.activeElement).toBe(field());
    await write(field(), typed);
    await enter();
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    localStorage.clear();
    user++;
    voices = [british];
    sound = [];
    played = [];
    fetched = [];
    broken = false;
    vi.stubGlobal(
        'Audio',
        class {
            src = '';
            pause() {}
            async play() {
                played.push(this.src);
                if (broken) throw new DOMException('gone', 'NotSupportedError');
            }
        },
    );
    vi.stubGlobal('fetch', async (url: string) => {
        fetched.push(url);
        return new Response();
    });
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
        cancel: () => sound.push('-'),
        speak: ({ text }: { text: string }) => sound.push(text),
    });
    backend = server(deck(cards()));
    vi.mocked(api.getDeck).mockImplementation(async () => backend.deck);
    vi.mocked(api.sendAnswers).mockImplementation(backend.send);
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('plays a whole round with the keyboard', async () => {
    await open();
    expect(spoken()).toEqual(['commute']);
    await answer('comute');
    expect(text()).toContain(t.dictation.wrong);
    expect(text()).toContain(t.study.comesBack);
    expect(text()).toContain('/kəˈmjuːt/');
    expect(text()).toContain('đi lại hằng ngày');
    expect(text()).toContain('I commute by bus.');
    await enter();
    expect(spoken()).toEqual(['commute', 'landfill']);
    await answer('Landfill');
    expect(text()).toContain(t.study.right);
    await enter();
    // The slip was a mistake, so the word is read out again.
    expect(spoken()).toEqual(['commute', 'landfill', 'commute']);
    await answer('commute');
    await enter();
    expect(text()).toContain('Xong 2 thẻ');
    expect(text()).toContain('1 thẻ phải trả lời lại');
    expect(
        backend.answers.map(
            ({ itemId, direction, activity, heard, rating, typedAnswer }) => [
                itemId,
                direction,
                activity,
                heard,
                rating,
                typedAnswer,
            ],
        ),
    ).toEqual([
        ['c-commute', 'VI_EN', 'TYPING', true, 'HARD', 'comute'],
        ['c-landfill', 'VI_EN', 'TYPING', true, 'GOOD', 'Landfill'],
        ['c-commute', 'VI_EN', 'TYPING', true, 'GOOD', 'commute'],
    ]);
});

it('never shows the word before the answer, not even to a screen reader', async () => {
    await open();
    const page = () => document.documentElement.outerHTML.toLowerCase();
    for (const secret of ['commute', 'kəˈmjuːt', 'đi lại', 'by bus'])
        expect(page()).not.toContain(secret);
    await click(t.dictation.meaning);
    expect(text()).toContain('đi lại hằng ngày');
    expect(document.activeElement).toBe(field());
    for (const secret of ['commute', 'kəˈmjuːt', 'by bus'])
        expect(page()).not.toContain(secret);
    await answer('commute');
    // Looking at the meaning costs nothing.
    expect(text()).toContain(t.study.right);
});

it('reads the word again as often as asked', async () => {
    await open();
    for (let i = 0; i < 3; i++) {
        await act(async () => button(t.dictation.again)!.focus());
        await enter();
        expect(document.activeElement).toBe(field());
    }
    expect(spoken()).toEqual(Array(4).fill('commute'));
    expect(backend.answers).toEqual([]);
});

it('shows what was typed and where it differs', async () => {
    await open();
    await answer('comutte');
    const marks = [...document.querySelectorAll('mark')].map(
        (mark) => mark.textContent,
    );
    expect(marks).toEqual(['t', 'm']);
    // Letter by letter is for the eyes only.
    expect(
        [...document.querySelectorAll('[role=status] .sr-only')].map(
            (whole) => whole.textContent,
        ),
    ).toEqual(['comutte', 'commute']);
});

it('counts a skipped word as forgotten', async () => {
    await open();
    await click(t.dictation.skip);
    expect(text()).toContain(t.dictation.wrong);
    expect(document.querySelector('mark')).toBeNull();
    await enter();
    await click(t.dictation.skip);
    expect(
        Object.values({ ...localStorage })
            .map((raw) => JSON.parse(raw).answer)
            .map(({ rating, heard, typedAnswer }) => [
                rating,
                heard,
                typedAnswer,
            ]),
    ).toEqual([
        ['AGAIN', true, undefined],
        ['AGAIN', true, undefined],
    ]);
});

it('stops the sound with the next word and when the page is left', async () => {
    await open();
    await click(t.dictation.skip);
    sound = [];
    await enter();
    expect(sound[0]).toBe('-');
    sound = [];
    window.dispatchEvent(new Event('pagehide'));
    expect(sound).toEqual(['-']);
    sound = [];
    await screen.render(null);
    expect(sound).toEqual(['-']);
});

it('keeps the help of a keyboard out of the field', async () => {
    await open();
    const help = ['autocomplete', 'autocorrect', 'autocapitalize'].map((name) =>
        field().getAttribute(name),
    );
    expect(help).toEqual(['off', 'off', 'none']);
    expect(field().getAttribute('spellcheck')).toBe('false');
});

it('says that there is no English voice, unless one still comes', async () => {
    vi.useFakeTimers();
    voices = [];
    await open();
    // Chrome finds its voices a moment later.
    expect(text()).not.toContain(t.dictation.noVoiceTitle);
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(text()).toContain(t.dictation.noVoiceTitle);
    expect(button(t.back)!.getAttribute('href')).toBe('/decks/d-1');
    voices = [british];
    await act(async () => changed());
    await settle();
    expect(text()).not.toContain(t.dictation.noVoiceTitle);
    expect(spoken()).toEqual(['commute']);
});

it('says when a deck has no word to listen to', async () => {
    backend = server(deck([card('24/7', 'cả ngày')]));
    await open();
    expect(text()).toContain(t.modes.locked.letters);
    expect(spoken()).toEqual([]);
});

it('keeps that a word was heard until the network is back', async () => {
    vi.mocked(api.sendAnswers).mockRejectedValue(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await open();
    await answer('commute');
    await enter();
    await answer('landfill');
    await enter();
    expect(text()).toContain('2 câu trả lời được giữ trên máy này');
    vi.mocked(api.sendAnswers).mockImplementation(backend.send);
    await act(async () => void window.dispatchEvent(new Event('online')));
    await settle();
    expect(backend.answers.map(({ heard }) => heard)).toEqual([true, true]);
});

const tile = () => document.querySelector('a[href="/decks/d-1/listen"]');

const commute = '/api/v1/word-sounds/1.mp3';
const landfill = '/api/v1/word-sounds/2.mp3';
const withFiles = () => [
    card('commute', 'đi lại hằng ngày', { sound: commute }),
    card('landfill', 'bãi chôn rác', { sound: landfill }),
];
/** Another deck to study; answers go to it too. */
const study = (items: ReturnType<typeof withFiles>) => {
    backend = server(deck(items));
    vi.mocked(api.sendAnswers).mockImplementation(backend.send);
};

it('plays a whole round from the files in a browser without a voice', async () => {
    voices = [];
    study(withFiles());
    await open();
    expect(played).toEqual([commute]);
    // The next word waits in the browser, and neither address names a word.
    expect(fetched).toEqual([landfill]);
    const page = document.documentElement.outerHTML.toLowerCase();
    expect(page).not.toContain('commute');
    await answer('commute');
    await enter();
    await answer('landfill');
    await enter();
    expect(played).toEqual([commute, landfill]);
    expect(spoken()).toEqual([]);
    expect(text()).toContain('Xong 2 thẻ');
});

it('asks only the words that can be heard', async () => {
    vi.useFakeTimers();
    voices = [];
    study([withFiles()[0], cards()[1]]);
    await open();
    // A voice may still come.
    expect(played).toEqual([]);
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(played).toEqual([commute]);
    await click(t.dictation.skip);
    await click(t.study.next);
    await click(t.dictation.skip);
    expect(played).toEqual([commute, commute]);
});

it('reads with the voice of the device when the file fails', async () => {
    broken = true;
    study(withFiles());
    await open();
    expect(played).toEqual([commute]);
    expect(spoken()).toEqual(['commute']);
    expect(text()).not.toContain(t.dictation.failed);
});

it('says so when neither a file nor a voice can read the word', async () => {
    broken = true;
    voices = [];
    study(withFiles());
    await open();
    expect(text()).toContain(t.dictation.failed);
    broken = false;
    await click(t.dictation.again);
    expect(text()).not.toContain(t.dictation.failed);
    await answer('commute');
    expect(text()).toContain(t.study.right);
});

it('closes the way to study with its reason on a device without a voice', async () => {
    voices = [];
    await screen.render(<DeckPage id="d-1" />);
    expect(tile()).toBeNull();
    expect(text()).toContain(t.modes.listen.name);
    expect(text()).toContain(t.modes.locked.voice);
    voices = [british];
    await act(async () => changed());
    expect(tile()!.textContent).toContain(t.modes.listen.text);
});

it('says how many cards can be listened to', async () => {
    study([...cards(), card('and/or', 'và hoặc')]);
    await screen.render(<DeckPage id="d-1" />);
    expect(tile()!.textContent).toContain('2 trên 3 thẻ chơi được');
});

it('counts the files where there is no voice', async () => {
    voices = [];
    study([withFiles()[0], cards()[1]]);
    await screen.render(<DeckPage id="d-1" />);
    expect(tile()!.textContent).toContain('1 trên 2 thẻ chơi được');
    // A speaker only where something can be heard.
    expect(button('Nghe commute')).toBeDefined();
    expect(button('Nghe landfill')).toBeUndefined();
    await click('Nghe commute');
    expect(played).toEqual([commute]);
});

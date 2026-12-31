// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { wordsOf } from '@/app/(identity)/(workspace)/(menu)/attempts/words';
import * as api from '@/features/practice/api/attempts';
import * as decks from '@/features/vocabulary/api/decks';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';
import { deck } from '../vocabulary/fixtures';
import { attemptWords, partDeck, savedWord } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/vocabulary/api/decks');
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));

const t = messages.practice.words;
const screen = setup();
const open = async (changes: Parameters<typeof attemptWords>[0]) => {
    vi.mocked(api.getWords).mockResolvedValue(attemptWords(changes));
    await screen.render(wordsOf('a-1')('Chuyến tàu sớm'));
};
const field = (word: string) =>
    document.querySelector<HTMLInputElement>(
        `input[aria-label="Nghĩa của ${word}"]`,
    );
const submit = () =>
    act(async () => document.querySelector('form')!.requestSubmit());

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.useRealTimers());

it('is not there without words', async () => {
    await open({ highlights: 3 });
    expect(document.querySelector('[role=region]')).toBeNull();
    vi.mocked(api.getWords).mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await screen.render(wordsOf('a-2')('Chuyến tàu sớm'));
    expect(document.querySelector('[role=region]')).toBeNull();
});

it('shows only the half that has something', async () => {
    await open({ saved: [savedWord('ferry')] });
    expect(text()).toContain(t.saved);
    expect(text()).not.toContain(t.decks);
    await open({ decks: [partDeck()] });
    await screen.render(wordsOf('a-2')('Chuyến tàu sớm'));
    expect(text()).not.toContain(t.saved);
    expect(text()).toContain('13 từ · đã thuộc 4');
});

it('leads to the highlights and notes, and names only those there are', async () => {
    await open({ decks: [partDeck()], highlights: 3, notes: 2 });
    const link = button('3 chỗ tô · 2 ghi chú')!;
    expect(link.getAttribute('href')).toBe('/attempts/a-1/review');
    vi.mocked(api.getWords).mockResolvedValue(
        attemptWords({ decks: [partDeck()], highlights: 1 }),
    );
    await screen.render(wordsOf('a-2')('Chuyến tàu sớm'));
    expect(button('chỗ tô')!.textContent).toBe('1 chỗ tô');
});

it('no longer says that Bu wrote a meaning once it was changed', async () => {
    await open({ saved: [savedWord('ferry', { byAi: true })] });
    expect(text()).toContain(t.byBu);
    await click('Sửa nghĩa của ferry');
    expect(document.activeElement).toBe(field('ferry'));
    const changed = savedWord('ferry', { meaningVi: 'phà' });
    vi.mocked(api.saveMeaning).mockResolvedValue(changed);
    vi.mocked(api.getWords).mockResolvedValue(
        attemptWords({ saved: [changed] }),
    );
    await write(field('ferry')!, ' phà ');
    await submit();
    await settle();
    expect(api.saveMeaning).toHaveBeenCalledWith('w-ferry', {
        meaningVi: 'phà',
    });
    expect(text()).not.toContain(t.byBu);
    expect(text()).toContain('phà');
    expect(document.activeElement).toBe(button('Sửa nghĩa của ferry'));
});

it('keeps what was typed when it could not be saved', async () => {
    await open({
        saved: [
            savedWord('ferry', { status: 'NEEDS_MEANING', meaningVi: null }),
        ],
    });
    vi.mocked(api.saveMeaning).mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await write(field('ferry')!, 'phà');
    await submit();
    await settle();
    expect(field('ferry')!.value).toBe('phà');
    expect(document.querySelector('[role=alert]')).not.toBeNull();
});

const senses = (...meanings: string[]) =>
    meanings.map((meaningVi) => ({
        meaningVi,
        partOfSpeech: 'noun',
        fromDictionary: true,
    }));
const unsure = (term: string, ...meanings: string[]) =>
    savedWord(term, {
        needsCheck: true,
        meaningVi: meanings[0],
        partOfSpeech: 'noun',
        senses: senses(...meanings),
    });
const group = (word: string) =>
    document.querySelector<HTMLElement>(
        `[role=radiogroup][aria-label="Nghĩa của ${word}"]`,
    );
const options = (word: string) =>
    [...group(word)!.querySelectorAll<HTMLElement>('[role=radio]')].map(
        (radio) =>
            radio.getAttribute('aria-label') ??
            document.querySelector(`label[for="${radio.id}"]`)!.textContent,
    );
const checked = (word: string) =>
    group(word)!.querySelector<HTMLElement>('[role=radio][aria-checked=true]');
const strip = () => document.querySelector('[role=status]')?.textContent;

it('shows how a word is said and what kind it is', async () => {
    await open({
        saved: [savedWord('ferry', { ipa: '/ˈferi/', partOfSpeech: 'noun' })],
    });
    expect(text()).toContain('ferry /ˈferi/');
    expect(text()).toContain('nghĩa ferry noun');
    expect(strip()).toBeUndefined();
    expect(text()).not.toContain('Wiktionary');
});

it('reminds once of all words with several meanings, until each is chosen', async () => {
    const ferry = unsure('ferry', 'phà', 'bến phà');
    const pier = unsure('pier', 'cầu tàu', 'trụ cầu');
    await open({ saved: [savedWord('sea'), ferry, pier] });
    expect(strip()).toBe(
        '2 từ có nhiều nghĩa. Bạn chọn nghĩa đúng trong bài nhé.',
    );
    expect(text()).toContain('Here is ferry.');
    expect(options('ferry')).toEqual(['phà noun', 'bến phà noun', t.other]);
    await click(t.choose);
    expect(document.activeElement).toBe(checked('ferry'));
    expect(checked('ferry')!.id).toContain('-0');

    // Another one.
    const chosen = {
        ...ferry,
        needsCheck: false,
        meaningVi: 'bến phà',
    };
    vi.mocked(api.saveMeaning).mockResolvedValue(chosen);
    vi.mocked(api.getWords).mockResolvedValue(
        attemptWords({ saved: [savedWord('sea'), chosen, pier] }),
    );
    await click(group('ferry')!.querySelectorAll<HTMLElement>('button')[1]);
    expect(api.saveMeaning).not.toHaveBeenCalled();
    await click('Lưu nghĩa của ferry');
    expect(api.saveMeaning).toHaveBeenCalledWith('w-ferry', {
        meaningVi: 'bến phà',
        partOfSpeech: 'noun',
    });
    expect(group('ferry')).toBeNull();
    expect(strip()).toContain('1 từ');
    expect(document.activeElement).toBe(button('Sửa nghĩa của ferry'));

    // The one it has.
    const kept = { ...pier, needsCheck: false };
    vi.mocked(api.saveMeaning).mockResolvedValue(kept);
    vi.mocked(api.getWords).mockResolvedValue(
        attemptWords({ saved: [savedWord('sea'), chosen, kept] }),
    );
    await click('Lưu nghĩa của pier');
    expect(api.saveMeaning).toHaveBeenLastCalledWith('w-pier', {
        meaningVi: 'cầu tàu',
        partOfSpeech: 'noun',
    });
    expect(strip()).toBeUndefined();

    // The pencil brings the list back, with the meaning in use.
    await click('Sửa nghĩa của ferry');
    expect(checked('ferry')!.id).toContain('-1');
    expect(document.activeElement).toBe(checked('ferry'));
    await act(async () =>
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        ),
    );
    expect(group('ferry')).toBeNull();
    expect(document.activeElement).toBe(button('Sửa nghĩa của ferry'));
});

it('shows four meanings, then all', async () => {
    await open({ saved: [unsure('set', 'a', 'b', 'c', 'd', 'e', 'f')] });
    expect(options('set')).toHaveLength(5);
    await click('Xem thêm');
    expect(options('set')).toHaveLength(7);
    expect(button('Xem thêm')).toBeUndefined();
    expect(document.activeElement!.id).toContain('-4');
    expect(checked('set')!.id).toContain('-0');
});

it('hides no meaning that is in use', async () => {
    await open({
        saved: [
            {
                ...unsure('set', 'a', 'b', 'c', 'd', 'e', 'f'),
                needsCheck: false,
                meaningVi: 'f',
            },
        ],
    });
    await click('Sửa nghĩa của set');
    expect(checked('set')!.id).toContain('-5');
});

it('takes a meaning that is not in the list', async () => {
    const ferry = unsure('ferry', 'phà', 'bến phà');
    await open({ saved: [ferry] });
    const mine = { ...ferry, needsCheck: false, meaningVi: 'đò' };
    vi.mocked(api.saveMeaning).mockResolvedValue(mine);
    vi.mocked(api.getWords).mockResolvedValue(attemptWords({ saved: [mine] }));
    const other = () =>
        document.querySelector<HTMLInputElement>(
            'input[aria-label="Nghĩa khác của ferry"]',
        );
    await write(other()!, ' đò ');
    expect(checked('ferry')!.getAttribute('aria-label')).toBe(t.other);
    await submit();
    await settle();
    expect(api.saveMeaning).toHaveBeenCalledWith('w-ferry', {
        meaningVi: 'đò',
    });
    await click('Sửa nghĩa của ferry');
    expect(other()!.value).toBe('đò');
    expect(checked('ferry')!.getAttribute('aria-label')).toBe(t.other);
});

it('offers the list for a word without a meaning, and chooses nothing', async () => {
    await open({
        saved: [
            savedWord('ferry', {
                status: 'NEEDS_MEANING',
                meaningVi: null,
                senses: senses('phà'),
            }),
        ],
    });
    expect(strip()).toBeUndefined();
    expect(checked('ferry')).toBeNull();
    expect(
        button('Lưu nghĩa của ferry')!.getAttribute('disabled'),
    ).not.toBeNull();
    await click(group('ferry')!.querySelector<HTMLElement>('button')!);
    expect(button('Lưu nghĩa của ferry')!.getAttribute('disabled')).toBeNull();
});

it('keeps the choice when it could not be saved', async () => {
    await open({ saved: [unsure('ferry', 'phà', 'bến phà')] });
    vi.mocked(api.saveMeaning).mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await click(group('ferry')!.querySelectorAll<HTMLElement>('button')[1]);
    await click('Lưu nghĩa của ferry');
    expect(checked('ferry')!.id).toContain('-1');
    expect(document.querySelector('[role=alert]')).not.toBeNull();
    expect(strip()).toContain('1 từ');
});

it('names the dictionary only when a meaning is from it', async () => {
    const shared = senses('phà', 'bến phà').map((sense) => ({
        ...sense,
        fromDictionary: false,
    }));
    await open({ saved: [savedWord('ferry', { senses: shared })] });
    expect(text()).not.toContain('Wiktionary');
    vi.mocked(api.getWords).mockResolvedValue(
        attemptWords({
            saved: [savedWord('ferry', { senses: senses('phà') })],
        }),
    );
    await screen.render(wordsOf('a-2')('Chuyến tàu sớm'));
    expect(text()).toContain('Nghĩa từ Wiktionary tiếng Việt, CC BY-SA 4.0');
    expect(button('Wiktionary tiếng Việt')!.getAttribute('href')).toBe(
        'https://vi.wiktionary.org/',
    );
    expect(button('CC BY-SA 4.0')!.getAttribute('href')).toContain(
        'creativecommons.org/licenses/by-sa/4.0/',
    );
});

it('says where a word was before, and offers no change there', async () => {
    await open({
        saved: [
            savedWord('ferry', {
                status: 'KNOWN_BEFORE',
                deckTitle: 'Giao thông',
            }),
        ],
    });
    expect(text()).toContain('Đã có trong Giao thông');
    expect(button('Sửa nghĩa')).toBeUndefined();
});

it('waits a minute for a meaning, then asks for it', async () => {
    vi.useFakeTimers();
    await open({
        saved: [
            savedWord('ferry', {
                status: 'WAITING',
                meaningVi: null,
                deckId: null,
                deckTitle: null,
            }),
        ],
    });
    expect(text()).toContain(t.waiting);
    expect(field('ferry')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(vi.mocked(api.getWords).mock.calls.length).toBeGreaterThan(2);
    await act(() => vi.advanceTimersByTimeAsync(55_000));
    expect(field('ferry')).not.toBeNull();
    const asked = vi.mocked(api.getWords).mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(api.getWords).toHaveBeenCalledTimes(asked);
});

it('adds the words of an old attempt', async () => {
    await open({
        saved: [
            savedWord('ferry', { id: null, status: null, meaningVi: null }),
        ],
    });
    expect(field('ferry')).toBeNull();
    const after = attemptWords({
        saved: [
            savedWord('ferry', { status: 'NEEDS_MEANING', meaningVi: null }),
        ],
    });
    vi.mocked(api.addWords).mockImplementation(async () => {
        vi.mocked(api.getWords).mockResolvedValue(after);
        return after;
    });
    await click(t.add);
    expect(api.addWords).toHaveBeenCalledWith('a-1', undefined);
    expect(field('ferry')).not.toBeNull();
    expect(button(t.add)).toBeUndefined();
});

it('offers another deck when the usual one is full', async () => {
    await open({
        deckFull: true,
        saved: [
            savedWord('ferry', { status: 'NEEDS_MEANING', meaningVi: null }),
        ],
    });
    expect(button('Lưu ferry vào bộ thẻ khác')).toBeUndefined();
    await write(field('ferry')!, 'phà');
    expect(button('Lưu ferry vào bộ thẻ khác')).toBeDefined();
});

it('offers another deck for a meaning from the list too', async () => {
    await open({
        deckFull: true,
        saved: [
            savedWord('ferry', {
                status: 'NEEDS_MEANING',
                meaningVi: null,
                senses: senses('phà'),
            }),
        ],
    });
    expect(button('Lưu ferry vào bộ thẻ khác')).toBeUndefined();
    await click(group('ferry')!.querySelector<HTMLElement>('button')!);
    expect(button('Lưu ferry vào bộ thẻ khác')).toBeDefined();
    expect(button('Lưu nghĩa của ferry')).toBeUndefined();
});

it('copies a deck once, however often it is pressed', async () => {
    let finish!: (mine: decks.Deck) => void;
    vi.mocked(decks.copySharedDeck).mockReturnValue(
        new Promise((done) => (finish = done)),
    );
    await open({ decks: [partDeck()] });
    const study = button('Học Chuyến phà cũ')!;
    await click(study);
    await click(study);
    expect(decks.copySharedDeck).toHaveBeenCalledOnce();
    await act(async () => finish(deck(undefined, { id: 'd-9' })));
    await settle();
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/decks/d-9');
});

it('opens the copy there is, one row for each part', async () => {
    await open({
        decks: [
            partDeck({ savedDeckId: 'd-7' }),
            partDeck({
                deckId: 'd-2',
                title: 'Bảo tàng',
                partCode: 'READING_PASSAGE_2',
            }),
        ],
    });
    expect(button('Học Chuyến phà cũ')!.getAttribute('href')).toBe(
        '/decks/d-7',
    );
    expect(button('Học Bảo tàng')!.tagName).toBe('BUTTON');
    expect(decks.copySharedDeck).not.toHaveBeenCalled();
});

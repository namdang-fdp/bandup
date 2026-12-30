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
    expect(api.saveMeaning).toHaveBeenCalledWith('w-ferry', 'phà');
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

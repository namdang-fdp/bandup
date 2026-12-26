// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/vocabulary/api/decks';
import { MatchRound } from '@/features/vocabulary/components/match-round';
import { distinct, pickPairs } from '@/features/vocabulary/utils/match';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { click, setup, text } from '../../render';
import { card, deck } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');

const t = messages.vocabulary;
const screen = setup();
const many = (count: number) =>
    Array.from({ length: count }, (_, n) => card(`w${n}`, `nghĩa ${n}`));
let now: number;

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    localStorage.clear();
    vi.mocked(api.getDeck).mockResolvedValue(
        deck(many(8), { matchBestMs: 50_000 }),
    );
    vi.mocked(api.saveMatchRecord).mockResolvedValue({ bestMs: 42_300 });
});

const tiles = () => [
    ...document.querySelectorAll<HTMLButtonElement>('ul button'),
];
const tile = (name: string) =>
    tiles().find((element) => element.textContent!.startsWith(name))!;
const play = async (from = 0) => {
    for (let n = from; n < 8; n++) {
        if (n === 7) now += 42_300;
        await click(tile(`w${n}`));
        await click(tile(`nghĩa ${n}`));
    }
};
const open = async () => {
    await screen.render(<MatchRound id="d-1" />);
    await click(t.match.start);
};

it('pairs sixteen tiles and saves a faster time', async () => {
    await open();
    expect(tiles()).toHaveLength(16);
    await play();
    expect(text()).toContain('Xong trong 42,3 giây');
    expect(text()).toContain(t.match.record);
    expect(api.saveMatchRecord).toHaveBeenCalledExactlyOnceWith('d-1', 42_300);
    // Neither right nor wrong pairs move a word in the schedule.
    expect(api.sendAnswers).not.toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
    await click(t.match.again);
    expect(tiles()).toHaveLength(16);
});

it('leaves a wrong pair open and offers to study the word', async () => {
    await open();
    await click(tile('w0'));
    // Another word only changes the choice.
    await click(tile('w1'));
    await click(tile('nghĩa 2'));
    expect(text()).toContain(t.match.wrong);
    expect(tile('w1').getAttribute('aria-disabled')).toBe('false');
    await play();
    expect(text()).toContain('1 từ đã ghép sai');
    expect(document.querySelector('ul')!.textContent).toBe('w1nghĩa 1');
    await click(t.match.study);
    expect(text()).toContain('0/1');
});

it('keeps a slower time to itself', async () => {
    await open();
    now += 20_000;
    await play();
    expect(text()).toContain('Kỷ lục của bạn vẫn là 50,0 giây');
    expect(api.saveMatchRecord).not.toHaveBeenCalled();
});

it('does not count a game during which the page was hidden', async () => {
    await open();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    await act(async () =>
        document.dispatchEvent(new Event('visibilitychange')),
    );
    hidden.mockRestore();
    await play();
    expect(text()).toContain(t.match.away);
    expect(api.saveMatchRecord).not.toHaveBeenCalled();
});

it('says when the record was not saved, and tries again', async () => {
    vi.mocked(api.saveMatchRecord).mockRejectedValueOnce(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await open();
    await play();
    expect(text()).toContain('Chưa lưu được kỷ lục');
    await click(t.study.retry);
    expect(api.saveMatchRecord).toHaveBeenCalledTimes(2);
    expect(text()).not.toContain('Chưa lưu được kỷ lục');
});

it('moves between tiles with the arrow keys', async () => {
    await open();
    const press = (key: string) =>
        act(async () =>
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true }),
            ),
        );
    tiles()[0].focus();
    await press('ArrowDown');
    await press('ArrowRight');
    expect(document.activeElement).toBe(tiles()[5]);
    await press('ArrowUp');
    await press('ArrowUp');
    expect(document.activeElement).toBe(tiles()[1]);
});

it('never puts two tiles on the board that could be swapped', () => {
    const twins = [
        ...many(7),
        card('start', 'nghĩa 0'),
        card('W1', 'khác'),
        card('w1', 'nghĩa 0'),
    ];
    expect(distinct(twins)).toHaveLength(7);
    // Greedy in a bad order finds too few here, so it falls back to the deck's own order.
    const tight = [...many(8), card('w0 ', 'nghĩa 1')];
    for (let i = 0; i < 200; i++)
        expect(pickPairs(tight, new Set())).toHaveLength(8);
});

it('deals cards that were not played yet first', () => {
    const cards = many(20);
    const first = pickPairs(cards, new Set()).map(({ id }) => id);
    const second = pickPairs(cards, new Set(first)).map(({ id }) => id);
    expect(second.filter((id) => first.includes(id))).toEqual([]);
});

// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { Deck } from '@/app/(identity)/(workspace)/(menu)/decks/shared/[id]/deck';
import { Deck as OwnDeck } from '@/app/(identity)/(workspace)/(menu)/decks/[id]/deck';
import * as api from '@/features/practice/api/attempts';
import * as decks from '@/features/vocabulary/api/decks';
import * as reviews from '@/features/vocabulary/api/deck-reviews';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { deck, words } from '../vocabulary/fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/vocabulary/api/decks');
vi.mock('@/features/vocabulary/api/deck-reviews');

const t = messages.practice.words;
const screen = setup();
const last = {
    attemptId: 'a-7',
    rawScore: 8,
    maxScore: 13,
    submittedAt: '2026-12-01T01:00:00Z',
};
const link: api.DeckReading = {
    testId: 't-1',
    sectionId: 's-2',
    partCode: 'READING_PASSAGE_2',
    last: null,
};
const open = (
    reading: api.DeckReading | null,
    source: string | null = 'Sách mẫu Test 3 – P2',
) => {
    vi.mocked(decks.getSharedDeck).mockResolvedValue({
        id: 'd-1',
        title: 'Bảo tàng',
        description: null,
        coverUrl: null,
        items: words(),
        source,
        reading,
    });
    return screen.render(<Deck id="d-1" />);
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.listReturns).mockResolvedValue([]);
    vi.mocked(api.listAttempts).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    vi.mocked(reviews.listSteps).mockResolvedValue([]);
});

it('starts exactly the part of the deck', async () => {
    const section = (id: string, partCode: string) => ({
        id,
        partCode,
        skill: 'READING' as const,
        title: null,
        durationSeconds: null,
        questionCount: 13,
    });
    vi.mocked(api.getTest).mockResolvedValue({
        id: 't-1',
        title: 'Đề mẫu',
        examCode: 'IELTS',
        sections: [
            section('s-1', 'READING_PASSAGE_1'),
            section('s-2', 'READING_PASSAGE_2'),
        ],
    } as api.TestOverview);
    await open(link);
    expect(button(t.review)).toBeUndefined();
    expect(api.getTest).not.toHaveBeenCalled();
    button(t.open)!.focus();
    await click(t.open);
    const boxes = [
        ...document.querySelectorAll('[role=dialog] [role=checkbox]'),
    ];
    expect(boxes.map((box) => box.getAttribute('aria-checked'))).toEqual([
        'false',
        'true',
    ]);
    await click(messages.content.close);
    expect(document.activeElement).toBe(button(t.open));
});

it('leads back to what was handed in, also when the test is closed', async () => {
    await open({ ...link, testId: null, last });
    expect(button(t.open)).toBeUndefined();
    expect(button(t.review)!.getAttribute('href')).toBe('/attempts/a-7/review');
    await open({ ...link, testId: null });
    await screen.render(<Deck key="2" id="d-1" />);
    expect(button(t.review)).toBeUndefined();
});

it('invites to do a part again when its words are known', async () => {
    vi.mocked(api.listReturns).mockResolvedValue([
        {
            testId: 't-1',
            partCode: 'READING_PASSAGE_2',
            deckId: 'd-1',
            knownCount: 11,
            itemCount: 13,
            rawScore: 8,
            maxScore: 13,
            submittedAt: last.submittedAt,
        },
    ]);
    await open({ ...link, last });
    expect(text()).toContain('Bạn đã thuộc 11/13 từ của bài này');
    vi.mocked(api.listReturns).mockResolvedValue([]);
    await screen.render(<Deck key="2" id="d-1" />);
    expect(text()).not.toContain('Bạn đã thuộc');
});

it.each([
    ['Sách mẫu Test 3 – P2', '4 thẻ · Sách mẫu Test 3, bài đọc 2'],
    ['Báo khoa học P2', '4 thẻ · Báo khoa học P2'],
])(
    'says where the words of a shared deck are from: %s',
    async (source, line) => {
        await open(null, source);
        expect(text()).toContain(line);
    },
);

it('says nothing about a deck without a source', async () => {
    await open(null, null);
    expect(text()).toContain('4 thẻ');
    expect(text()).not.toContain('4 thẻ ·');
});

it('says it on a saved copy too, and leads to the part', async () => {
    vi.mocked(decks.getDeck).mockResolvedValue(
        deck(undefined, { source: 'Sách mẫu Test 3 – P2', reading: link }),
    );
    await screen.render(<OwnDeck id="d-1" />);
    expect(text()).toContain('đã thuộc 0 · Sách mẫu Test 3, bài đọc 2');
    expect(button(t.open)).toBeDefined();
});

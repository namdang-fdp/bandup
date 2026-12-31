import type {
    Answer,
    Deck,
    DeckSummary,
    Direction,
    SharedDeckSummary,
    VocabCard,
} from '@/features/vocabulary/api/decks';
import { ApiError } from '@/lib/api/errors';

type State = VocabCard['reviews'][number]['state'];

const progress = (direction: Direction, state: State, at?: string) => ({
    direction,
    state,
    reps: state === 'NEW' ? 0 : 1,
    lapses: 0,
    lastReviewedAt: at ?? null,
});

export const card = (
    term: string,
    meaningVi: string,
    changes: Partial<VocabCard> = {},
    states: [State?, State?] = [],
): VocabCard => ({
    id: `c-${term.replaceAll(' ', '-')}`,
    term,
    meaningVi,
    partOfSpeech: null,
    ipa: null,
    sound: null,
    exampleEn: null,
    exampleVi: null,
    collocations: [],
    wordFamily: [],
    synonyms: [],
    antonyms: [],
    level: null,
    topic: null,
    sourceSentence: null,
    sourceRef: null,
    reviews: [
        progress('EN_VI', states[0] ?? 'NEW'),
        progress('VI_EN', states[1] ?? 'NEW'),
    ],
    ...changes,
});

export const seen = (term: string, state: State, at: string) =>
    card(term, `nghĩa ${term}`, {
        reviews: [progress('EN_VI', state, at), progress('VI_EN', 'NEW')],
    });

export const words = () => [
    card('commute', 'đi lại hằng ngày', { ipa: '/kəˈmjuːt/' }),
    card('landfill', 'bãi chôn rác', { exampleEn: 'It ends up in landfill.' }),
    card('cut down on', 'cắt giảm'),
    card('renewable', 'tái tạo được'),
];

export const deck = (items = words(), changes: Partial<Deck> = {}): Deck => ({
    id: 'd-1',
    title: 'Môi trường',
    description: 'Tuần 1',
    topic: null,
    visibility: 'PRIVATE',
    inReview: false,
    createdAt: '2026-12-24T01:00:00Z',
    matchBestMs: null,
    coverUrl: null,
    source: null,
    reading: null,
    items,
    ...changes,
});

export const summary = (changes: Partial<DeckSummary> = {}): DeckSummary => ({
    id: 'd-1',
    title: 'Môi trường',
    description: 'Tuần 1',
    kind: null,
    topic: null,
    visibility: 'PRIVATE',
    inReview: false,
    createdAt: '2026-12-24T01:00:00Z',
    itemCount: 42,
    knownCount: 18,
    lastStudiedAt: null,
    coverTerm: 'commute',
    coverUrl: null,
    ...changes,
});

export const sharedSummary = (
    id: string,
    changes: Partial<SharedDeckSummary> = {},
): SharedDeckSummary => ({
    id,
    title: `Bộ ${id}`,
    description: null,
    kind: 'READING',
    topic: null,
    shelf: null,
    level: null,
    itemCount: 13,
    coverTerm: 'crop',
    coverUrl: null,
    savedDeckId: null,
    ...changes,
});

/** Records answers the way Spring does: once for each id, and only for cards it has. */
export function server(start: Deck) {
    let now = start;
    const counted = new Map<string, Answer>();
    return {
        get deck() {
            return now;
        },
        set deck(next: Deck) {
            now = next;
        },
        /** Every answer that counted, in order. */
        get answers() {
            return [...counted.values()];
        },
        async send(_id: string, answers: Answer[]) {
            const ids = new Set(now.items.map(({ id }) => id));
            const gone = answers
                .flatMap(({ itemId, confusedItemId }) => [
                    itemId,
                    confusedItemId,
                ])
                .filter((id) => id && !ids.has(id));
            if (gone.length)
                throw new ApiError(409, 'CARDS_GONE', { itemIds: gone });
            for (const answer of answers) {
                if (counted.has(answer.answerId)) continue;
                counted.set(answer.answerId, answer);
                now = {
                    ...now,
                    items: now.items.map((item) =>
                        item.id === answer.itemId
                            ? {
                                  ...item,
                                  reviews: item.reviews.map((review) =>
                                      review.direction === answer.direction
                                          ? progress(
                                                answer.direction,
                                                answer.rating === 'AGAIN'
                                                    ? 'LEARNING'
                                                    : 'REVIEW',
                                                answer.answeredAt,
                                            )
                                          : review,
                                  ),
                              }
                            : item,
                    ),
                };
            }
            const answered = new Set(answers.map(({ itemId }) => itemId));
            return now.items.filter(({ id }) => answered.has(id));
        },
    };
}

/** Decks, reviews, habit and badges of the one learner of the emulator run, kept in memory. */
import { randomUUID } from 'node:crypto';
import type { components } from '~/lib/api/schema';
import type { Answer, Request } from './routes';

type Schemas = components['schemas'];
type Card = Schemas['VocabItemResponse'];
type Deck = Schemas['DeckResponse'];
type SharedSummary = Schemas['SharedDeckSummaryResponse'];

const data = (value: unknown, status = 200): Answer => ({
    status,
    body: { data: value },
});
const page = (value: unknown[]): Answer => ({
    body: { data: value, meta: { total: value.length, page: 0, size: 100 } },
});
const none: Answer = { status: 404, body: { error: { code: 'NOT_FOUND' } } };
const id = (group: number, number: number) =>
    `7b0c1c5e-0000-4000-80${String(group).padStart(2, '0')}-${String(number).padStart(12, '0')}`;

const makeCard = (
    id: string,
    { term, meaningVi, ...more }: Schemas['VocabItemRequest'],
): Card => ({
    id,
    term,
    meaningVi,
    antonyms: more.antonyms ?? [],
    collocations: more.collocations ?? [],
    synonyms: more.synonyms ?? [],
    wordFamily: more.wordFamily ?? [],
    exampleEn: more.exampleEn || null,
    exampleVi: more.exampleVi || null,
    ipa: more.ipa || null,
    sound: null,
    level: more.level ?? null,
    partOfSpeech: more.partOfSpeech || null,
    sourceRef: more.sourceRef || null,
    sourceSentence: more.sourceSentence || null,
    topic: more.topic || null,
    reviews: (['EN_VI', 'VI_EN'] as const).map((direction) => ({
        direction,
        state: 'NEW',
        lapses: 0,
        reps: 0,
        lastReviewedAt: null,
    })),
});

const words: Schemas['VocabItemRequest'][] = [
    {
        term: 'harvest',
        meaningVi: 'vụ thu hoạch',
        ipa: '/ˈhɑːvɪst/',
        partOfSpeech: 'noun',
        level: 'B2',
        exampleEn: 'The harvest was late this year.',
        exampleVi: 'Năm nay vụ thu hoạch đến muộn.',
        collocations: ['a good harvest', 'harvest season'],
    },
    {
        term: 'scarce',
        meaningVi: 'khan hiếm',
        ipa: '/skeəs/',
        partOfSpeech: 'adjective',
        exampleEn: 'Clean water is scarce in the dry season.',
        exampleVi: 'Nước sạch khan hiếm vào mùa khô.',
    },
    {
        term: 'crowded',
        meaningVi: 'đông đúc',
        ipa: '/ˈkraʊdɪd/',
        exampleEn: 'The bus is crowded every morning.',
    },
    {
        term: 'soil',
        meaningVi: 'đất trồng',
        ipa: '/sɔɪl/',
        exampleEn: 'Rice needs wet soil.',
    },
    { term: 'drought', meaningVi: 'hạn hán', ipa: '/draʊt/' },
    { term: 'irrigation', meaningVi: 'tưới tiêu', ipa: '/ˌɪrɪˈɡeɪʃn/' },
    { term: 'yield', meaningVi: 'sản lượng', ipa: '/jiːld/' },
    { term: 'fertile', meaningVi: 'màu mỡ', ipa: '/ˈfɜːtaɪl/' },
];

const now = () => new Date().toISOString();
const decks = new Map<string, Deck>();
const studied = new Map<string, string>();
const addDeck = (deck: Partial<Deck> & Pick<Deck, 'id' | 'title'>) => {
    const whole: Deck = {
        coverUrl: null,
        createdAt: now(),
        description: null,
        inReview: false,
        items: [],
        matchBestMs: null,
        reading: null,
        source: null,
        topic: null,
        visibility: 'PRIVATE',
        ...deck,
    };
    decks.set(whole.id, whole);
    return whole;
};
addDeck({
    id: id(1, 1),
    title: 'Nông nghiệp trong bài Đọc',
    topic: 'ENVIRONMENT',
    items: words.map((word, index) => makeCard(id(10, index), word)),
});

const library: (SharedSummary & { items: Card[] })[] = [
    {
        title: 'Từ chỉ đường',
        topic: 'TRAVEL' as const,
        kind: 'READING' as const,
        terms: ['junction: ngã tư', 'kerb: lề đường', 'detour: đường vòng'],
    },
    {
        title: 'Cụm từ về công việc',
        topic: 'WORK' as const,
        kind: 'COLLOCATION' as const,
        terms: ['meet a deadline: kịp hạn', 'work overtime: làm thêm giờ'],
    },
].map(({ title, topic, kind, terms }, index) => ({
    id: id(2, index),
    title,
    topic,
    kind,
    coverTerm: terms[0].split(': ')[0],
    coverUrl: null,
    description: null,
    itemCount: terms.length,
    savedDeckId: null,
    items: terms.map((line, number) => {
        const [term, meaningVi] = line.split(': ');
        return makeCard(id(20 + index, number), { term, meaningVi });
    }),
}));

const known = (card: Card) => {
    const states = card.reviews.map(({ state }) => state);
    return (
        states.includes('REVIEW') &&
        !states.some((state) => state === 'LEARNING' || state === 'RELEARNING')
    );
};
const summary = (deck: Deck): Schemas['DeckSummaryResponse'] => ({
    id: deck.id,
    title: deck.title,
    topic: deck.topic,
    description: deck.description,
    coverUrl: null,
    coverTerm: deck.items[0]?.term ?? null,
    createdAt: deck.createdAt,
    inReview: false,
    itemCount: deck.items.length,
    kind: null,
    knownCount: deck.items.filter(known).length,
    lastStudiedAt: studied.get(deck.id) ?? null,
    visibility: deck.visibility,
});

/** Each answer counts once, whatever arrives twice. */
const counted = new Map<string, Schemas['ReviewRequest']>();
/** The first batch is counted, but its reply is lost on the way. */
let lost: string[] | null = null;

function review(
    deck: Deck,
    { reviews }: { reviews: Schemas['ReviewRequest'][] },
    { note, wrong }: Request,
) {
    const gone = reviews
        .map(({ itemId }) => itemId)
        .filter((item) => !deck.items.some((card) => card.id === item));
    if (gone.length)
        return {
            status: 409,
            body: { error: { code: 'CARDS_GONE', details: { itemIds: gone } } },
        };
    const changed = new Set<Card>();
    for (const answer of reviews) {
        const card = deck.items.find(({ id }) => id === answer.itemId)!;
        changed.add(card);
        if (counted.has(answer.answerId)) {
            note('answer sent twice');
            continue;
        }
        counted.set(answer.answerId, answer);
        note('answer counted');
        const progress = card.reviews.find(
            ({ direction }) => direction === answer.direction,
        )!;
        progress.state = answer.rating === 'AGAIN' ? 'LEARNING' : 'REVIEW';
        progress.reps++;
        progress.lastReviewedAt = answer.answeredAt ?? now();
    }
    studied.set(deck.id, now());
    const ids = reviews.map(({ answerId }) => answerId);
    if (!lost) {
        lost = ids;
        return { drop: true };
    }
    if (lost.length && !lost.every((answer) => ids.includes(answer)))
        wrong('an answer whose reply was lost did not come again');
    lost = [];
    return data([...changed]);
}

const due = (direction: string) =>
    [...decks.values()].flatMap((deck) =>
        deck.items
            .filter((card) =>
                card.reviews.some(
                    (progress) =>
                        progress.direction === direction &&
                        progress.state === 'LEARNING',
                ),
            )
            .map((card) => ({
                deckId: deck.id,
                card,
                hardDays: 1,
                goodDays: 3,
                sameMeaning: [],
            })),
    );

let habit: Schemas['HabitResponse'] = {
    goalMet: false,
    goalMinutes: 20,
    longestStreak: 12,
    minutesToday: 8,
    reminderEnabled: false,
    reminderTime: null,
    streak: 4,
    timezone: 'Asia/Ho_Chi_Minh',
    today: '2026-12-30',
    week: (
        [
            'LEARNED',
            'LEARNED',
            'LEARNED',
            'AHEAD',
            'AHEAD',
            'AHEAD',
            'AHEAD',
        ] as const
    ).map((status, day) => ({
        date: new Date(Date.UTC(2026, 11, 28 + day)).toISOString().slice(0, 10),
        status,
    })),
};

const achievements: Schemas['AchievementsResponse'] = {
    badges: (
        [
            ['STREAK_3', 'STREAK', 3, 4, '2026-12-20'],
            ['STREAK_7', 'STREAK', 7, 4, null],
            ['WORDS_50', 'WORDS', 50, 31, null],
            ['TESTS_1', 'TESTS', 1, 1, '2026-12-10'],
            ['XP_500', 'XP', 500, 420, null],
        ] as const
    ).map(([code, kind, target, progress, earnedOn]) => ({
        code,
        kind,
        target,
        progress,
        earnedOn,
        speaking: false,
    })),
    nextSpeaking: null,
    records: { dayMinutes: null, dayXp: null, streak: 12, weekXp: null },
    rules: {
        dayMax: 200,
        essay: 40,
        minuteMax: 10,
        question: 2,
        sentence: 5,
        word: 2,
    },
    xpThisWeek: 120,
    xpToday: 24,
    xpTotal: 420,
};

const progress: Schemas['ProgressResponse'] = {
    exam: 'VSTEP',
    exams: ['VSTEP'],
    skills: (['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const).map(
        (skill, index) => ({
            skill,
            points:
                index < 2
                    ? [5.5, 6, 6.5 + index].map((score, day) => ({
                          attemptId: id(30 + index, day),
                          score,
                          submittedAt: `2026-12-${20 + day}T03:00:00Z`,
                          sureRatio: null,
                      }))
                    : [],
            readiness: null,
            start: null,
            sureRatio: null,
            weak: null,
        }),
    ),
};

/** Undefined for an address the app must not call. */
export function study(
    method: string,
    path: string,
    request: Request,
): Answer | undefined {
    const { body, query } = request;
    const [, area, first, second, third] = path.split('/');
    switch (`${method} ${path}`) {
        case 'GET /habit':
            return data(habit);
        case 'PUT /habit/settings':
            habit = { ...habit, ...(body as Schemas['UpdateHabitRequest']) };
            return data(habit);
        case 'GET /achievements':
            return data(achievements);
        case 'GET /analytics/progress':
            return data(progress);
        case 'GET /reviews/today':
            return data(
                ['EN_VI', 'VI_EN'].map((direction) => ({
                    direction,
                    dueCount: due(direction).length,
                    newCount: 0,
                    waitingCount: 0,
                })),
            );
        case 'GET /reviews/due':
            return data(due(query.get('direction')!));
        case 'GET /decks':
            return page([...decks.values()].reverse().map(summary));
        case 'GET /shared-decks':
            return page(library.map(({ items, ...deck }) => deck));
        case 'POST /decks': {
            const { title, description, topic } =
                body as Schemas['UpdateDeckRequest'];
            return data(
                addDeck({
                    id: randomUUID(),
                    title,
                    description: description || null,
                    topic: topic ?? null,
                }),
                201,
            );
        }
    }
    if (area === 'shared-decks') {
        const deck = library.find((one) => one.id === first);
        if (!deck) return none;
        const { id, title, description, items } = deck;
        if (method === 'GET' && !second)
            return data({ id, title, description, coverUrl: null, items });
        if (method === 'POST' && second === 'copy') {
            const mine = addDeck({
                id: randomUUID(),
                title,
                topic: deck.topic,
                items: items.map((card) => ({ ...card, id: randomUUID() })),
            });
            deck.savedDeckId = mine.id;
            request.note('deck copied');
            return data(mine, 201);
        }
    }
    if (area !== 'decks') return undefined;
    const deck = decks.get(first);
    if (!deck) return none;
    if (!second) {
        if (method === 'GET') return data(deck);
        if (method === 'PUT') {
            const { title, description, topic } =
                body as Schemas['UpdateDeckRequest'];
            Object.assign(deck, {
                title,
                description: description || null,
                topic: topic ?? null,
            });
            return data(deck);
        }
        if (method === 'DELETE') {
            decks.delete(first);
            return data(null);
        }
    }
    if (method === 'POST' && second === 'reviews')
        return review(
            deck,
            body as { reviews: Schemas['ReviewRequest'][] },
            request,
        );
    if (method === 'PUT' && second === 'match-record') {
        const { ms } = body as { ms: number };
        deck.matchBestMs = Math.min(ms, deck.matchBestMs ?? ms);
        return data({ bestMs: deck.matchBestMs });
    }
    if (second !== 'items') return undefined;
    if (method === 'POST') {
        const added = (
            body as { items: Schemas['VocabItemRequest'][] }
        ).items.map((item) => makeCard(randomUUID(), item));
        deck.items.push(...added);
        request.note('card added');
        return data(added, 201);
    }
    const place = deck.items.findIndex((card) => card.id === third);
    if (place < 0) return none;
    if (method === 'PUT') {
        deck.items[place] = {
            ...makeCard(third, body as Schemas['VocabItemRequest']),
            reviews: deck.items[place].reviews,
        };
        return data(deck.items[place]);
    }
    if (method === 'DELETE') {
        deck.items.splice(place, 1);
        return data(null);
    }
}

/** The power cut: who lives where, what they say, and what is on the tapes. Lessons 4 and 5. */
import { STATEMENTS } from '../../../data/culprit';
import { levels } from '../../../data/levels';
import type { Line, Suspect, Text } from '../../../data/types';
import type { Box } from '@/features/town/engine/walk';
import { BOOTH, people, spots } from '../../data/street';
import type { Neighbour } from '../../components/neighbour';
import type { Question } from '../../logic/sentence';
import type { Area, Spot } from '../../logic/spot';

const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});
const text = (en: string, vi: string): Text => ({ en, vi });
/** A line of lesson 4 that was there first, so its voice stays the same. */
const shoes = (who: Suspect) => {
    const found = levels('nam')[3]
        .tasks.flatMap(({ reply }) => reply ?? [])
        .find((each) => each.who === who);
    if (!found) throw new Error(`Lesson 4 has no shoes of ${who}`);
    return found;
};

/** Whom you look for with the torch. */
export type Seeks = 'hoa' | 'tu';

export const night = {
    bridge: line(
        'bu',
        'Ms. Hoa and Mr. Tu live on this street. Maybe they saw something.',
        'Cô Hoa và chú Tư sống ở phố này. Có khi họ thấy gì đó.',
    ),
    dark: line(
        'bu',
        'The lights are out! Where is my torch?',
        'Mất điện rồi! Đèn pin của mình đâu?',
    ),
    /** Who it is and where: only in English, until you have found them. */
    clue: {
        hoa: line(
            'vendor',
            "Ms. Hoa? She's the neighbour whose umbrella is magenta. Look for a door that has a cat next to it.",
            'Cô Hoa hả? Là người hàng xóm có chiếc ô hồng. Tìm cánh cửa có con mèo bên cạnh ấy.',
        ),
        tu: line(
            'hoa',
            "Mr. Tu is the guard who looks after the gate. He's in the booth whose roof leaks.",
            'Chú Tư là bảo vệ trông cổng. Chú ngồi trong cái chốt có mái bị dột.',
        ),
    } satisfies Record<Seeks, Line>,
    /** After two wrong doors, with the word that tells them apart. */
    again: {
        hoa: line(
            'vendor',
            'No, no! A magenta umbrella AND a cat!',
            'Không phải! Ô hồng VÀ có mèo cơ!',
        ),
        tu: line(
            'hoa',
            'The roof LEAKS! Listen for the water!',
            'Cái mái bị DỘT ấy! Nghe tiếng nước nhỏ kìa!',
        ),
    } satisfies Record<Seeks, Line>,
    time: {
        auntie: line(
            'auntie',
            'Do you know what time it is?',
            'Có biết mấy giờ rồi không hả?',
        ),
        uncle: line(
            'uncle',
            'Do you know what time it is?',
            'Có biết mấy giờ rồi không hả?',
        ),
    },
    missed: {
        auntie: line('auntie', 'Missed!', 'Trượt mất rồi!'),
        uncle: line('uncle', 'Missed!', 'Trượt mất rồi!'),
    },
    wet: line('bu', 'Is it... bath time?', 'Là... giờ tắm ạ?'),
    opens: {
        hoa: line(
            'hoa',
            'A visitor, in this rain?',
            'Mưa thế này mà có khách à?',
        ),
        tu: line(
            'tu',
            "Who's there? I wasn't sleeping!",
            'Ai đấy? Chú có ngủ đâu!',
        ),
    } satisfies Record<Seeks, Line>,
    /** You took too long. Once. */
    shuts: {
        hoa: line(
            'hoa',
            "Nobody? I'm getting wet. Good night!",
            'Không có ai à? Ướt hết rồi. Ngủ ngon nhé!',
        ),
        tu: line(
            'tu',
            'Nobody? Then good night.',
            'Không có ai à? Vậy ngủ tiếp.',
        ),
    } satisfies Record<Seeks, Line>,
    yourShoes: line('bu', 'Your shoes are wet.', 'Giày của mình bị ướt kìa.'),
    shoes: { hoa: shoes('hoa'), tu: shoes('tu') } satisfies Record<Seeks, Line>,
    noHelp: line(
        'bu',
        "Nam's shoes were wet too. That doesn't help at all.",
        'Giày của Nam cũng ướt. Chẳng giúp được gì cả.',
    ),
    radio: line(
        'tu',
        'Your phone only crackles in this storm. Try my old radio!',
        'Bão thế này điện thoại chỉ rè thôi. Dùng cái đài cũ của chú đi!',
    ),
    /** The voice message before Nam's story. */
    sorry: line(
        'nam',
        "Sorry I ran away. Here's my story.",
        'Xin lỗi vì mình đã bỏ chạy. Chuyện của mình đây.',
    ),
    /** You caught a sentence that says something else. */
    notThat: {
        nam: line(
            'tu',
            "That doesn't tell us where he was.",
            'Câu đó đâu có nói cậu ấy ở đâu.',
        ),
        hoa: line(
            'tu',
            "That doesn't tell us where she was.",
            'Câu đó đâu có nói cô ấy ở đâu.',
        ),
        tu: line(
            'tu',
            "That doesn't tell us where I was!",
            'Câu đó đâu có nói chú ở đâu!',
        ),
    } satisfies Record<Suspect, Line>,
    carried: line(
        'bu',
        'Somebody carried my parcel away at ten past eight.',
        'Có người đã mang gói hàng của mình đi lúc 8 giờ 10.',
    ),
    cannot: line(
        'bu',
        "So one of these three sentences can't be true.",
        'Vậy một trong ba câu này không thể đúng.',
    ),
} as const;

/** Bu thinks aloud when nothing happens for a while. Only to be read. */
export const hints: Record<Seeks | 'radio' | 'torch', Line> = {
    torch: line(
        'bu',
        'I see nothing without my torch.',
        'Không có đèn pin thì chẳng thấy gì (F).',
    ),
    hoa: line(
        'bu',
        'What is next to each door? I need more light.',
        'Cạnh mỗi cánh cửa có gì nhỉ? Phải soi gần hơn. Lời tả nằm trong sổ tay (N).',
    ),
    tu: line(
        'bu',
        'Drip, drop. Where does that come from?',
        'Tí tách. Tiếng đó ở đâu ra nhỉ? Lời tả nằm trong sổ tay (N).',
    ),
    radio: line(
        'bu',
        'The radio is right here.',
        'Cái đài ở ngay đây, trên bệ chốt.',
    ),
};

/* Doors and booths */

export type Place = Spot & {
    id: string;
    for: Seeks;
    /** Who is woken up when this is the wrong one. */
    wakes: Exclude<Neighbour, 'vendor'>;
    /** To find this one is to find them. */
    right?: true;
};
export type Door = Place & {
    for: 'hoa';
    umbrella?: Spot & { color: 'magenta' | 'blue' };
    cat?: Spot;
    roses?: Spot;
};
const WALL = -2.2;
export const doors: readonly Door[] = [
    {
        id: 'rose',
        for: 'hoa',
        wakes: 'auntie',
        ...spots.roseDoor,
        umbrella: { x: 34.75, z: WALL, color: 'magenta' },
    },
    {
        id: 'hoa',
        for: 'hoa',
        wakes: 'auntie',
        ...spots.hoa,
        right: true,
        umbrella: { x: 37.2, z: WALL, color: 'magenta' },
        cat: { x: 39.75, z: WALL },
    },
    {
        id: 'shutter',
        for: 'hoa',
        wakes: 'uncle',
        ...spots.shutter,
        umbrella: { x: 41.25, z: WALL, color: 'blue' },
        cat: { x: 43.75, z: WALL },
    },
    {
        id: 'sky',
        for: 'hoa',
        wakes: 'auntie',
        ...spots.skyDoor,
        roses: { x: 50.65, z: WALL },
    },
];

export type Booth = Place & { for: 'tu'; area: Area; chair?: true };
/** One is Mr. Tu's and always there. The others stand there in the power cut only. */
export const booths: readonly Booth[] = [
    {
        id: 'chair',
        for: 'tu',
        wakes: 'uncle',
        area: [44.8, 46.4, BOOTH[2], BOOTH[3]],
        x: 45.6,
        z: -0.8,
        chair: true,
    },
    {
        id: 'dry',
        for: 'tu',
        wakes: 'auntie',
        area: [51.3, 52.8, BOOTH[2], BOOTH[3]],
        x: 52.05,
        z: -0.8,
    },
    {
        id: 'tu',
        for: 'tu',
        wakes: 'auntie',
        area: BOOTH,
        ...spots.booth,
        right: true,
    },
];
export const places: readonly Place[] = [...doors, ...booths];
export const placeOf = (seeks: Seeks) =>
    places.find((place) => place.for === seeks && place.right)!;

/** Under the leak: on the ground, next to the sill. */
export const BUCKET = { x: 60.4, z: -0.82 };
/** On the sill. */
export const RADIO = { x: 60.72, y: 1.02, z: -1.26 };
/** What stands in your way in the power cut. */
export const obstacles: readonly Box[] = booths
    .filter(({ right }) => !right)
    .map(({ area }): Box => [...area, 2.3]);
/**
 * What you slide around, next to the doors. No boxes: with a bucket of water over you, you must get
 * away to both sides.
 */
export const round: readonly Spot[] = doors.flatMap(
    ({ umbrella, cat, roses }) =>
        [umbrella, cat, roses].filter((spot) => !!spot),
);

/** Where you stand while you talk to them, and where they stand. */
export const talks: Record<Seeks, { you: Spot; they: Spot }> = {
    hoa: { you: { x: 37.75, z: -1.2 }, they: { x: 38.65, z: -1.95 } },
    tu: { you: { x: 61.4, z: -0.6 }, they: { x: 61.25, z: -1.72 } },
};
/** Who tells the way calls from here. */
export const callers: Record<Seeks, Spot & { y: number }> = {
    hoa: { x: people.vendor.x, z: people.vendor.z, y: 1.9 },
    tu: { x: spots.hoa.x, z: -2.4, y: 2.5 },
};

/** Two sentences, and nobody talks to you before. */
export const greetings: Record<Seeks, Question<Seeks>> = {
    hoa: {
        id: 'hoa',
        item: text('magenta umbrella', 'chiếc ô hồng'),
        why: text(
            'Is this Ms. Hoa? Ask about the umbrella.',
            'Có đúng là cô Hoa không? Hỏi về chiếc ô của cô.',
        ),
        meaning: 'Cô có phải là người hàng xóm có chiếc ô hồng không ạ?',
        start: 'Are you the neighbour',
        rest: 'umbrella is magenta?',
        pieces: ['who', 'whose', 'which'],
        answer: ['whose'],
        reply: line(
            'hoa',
            "Yes, that's mine. Isn't it lovely?",
            'Ừ, ô của cô đấy. Xinh không?',
        ),
        wrong: [
            {
                piece: 'who',
                line: line(
                    'hoa',
                    "Sorry, am I the neighbour who umbrella? I don't follow you.",
                    'Hả, cô là người hàng xóm "ai chiếc ô"? Cô không hiểu.',
                ),
            },
            {
                piece: 'which',
                line: line(
                    'hoa',
                    "Sorry, am I the neighbour which umbrella? I don't follow you.",
                    'Hả, cô là người hàng xóm "cái nào chiếc ô"? Cô không hiểu.',
                ),
            },
        ],
        page: 4,
    },
    tu: {
        id: 'tu',
        item: text('the booth', 'cái chốt'),
        why: text(
            'Is this the right booth? Ask about his work.',
            'Có đúng chốt này không? Hỏi về chỗ chú làm việc.',
        ),
        meaning: 'Đây có phải là cái chốt nơi chú làm việc mỗi tối không ạ?',
        start: 'Is this the booth',
        rest: 'you work every night?',
        pieces: ['which', 'who', 'where'],
        answer: ['where'],
        reply: line(
            'tu',
            'It is. And the roof leaks every night, too.',
            'Đúng rồi. Mà tối nào mái cũng dột.',
        ),
        wrong: [
            {
                piece: 'who',
                line: line(
                    'tu',
                    "The booth who I work? A booth isn't a person!",
                    'Cái chốt "ai chú làm việc"? Cái chốt có phải người đâu!',
                ),
            },
            {
                piece: 'which',
                line: line(
                    'tu',
                    'The booth which I work? I work in it, not on it!',
                    'Cái chốt "mà chú làm"? Chú làm việc ở trong nó mà!',
                ),
            },
        ],
        page: 4,
    },
};

const [things, owners] = levels('nam')[3].warmup!.explain;
/** More pages of the notebook, after those for Nam. */
export const pages: readonly { title: Text; note: Text }[] = [
    { title: text('People and things', 'Người và vật'), note: things },
    { title: text('Places and owners', 'Nơi chốn và chủ'), note: owners },
];

/* The radio */

export type Tape = {
    who: Suspect;
    lines: readonly Line[];
    /** Where you come in the first time: nobody starts with what you want to know. */
    from: number;
    /** They say where they were at ten past eight. One is enough. */
    keys: readonly number[];
    /** Words that stay noise on paper, because they are there to be heard. */
    hide: readonly string[];
    /** Said first: not part of the story. */
    first?: Line;
};
const tape = (
    who: Suspect,
    keys: readonly number[],
    hide: string,
    first?: Line,
): Tape => ({
    who,
    lines: STATEMENTS[who].map((each) => ({ who, ...each })),
    from: who === 'nam' ? 0 : 1,
    keys,
    hide: hide.split(' '),
    first,
});
export const tapes: readonly Tape[] = [
    tape(
        'nam',
        [3, 5],
        'house five bell nobody left photo went customer other hurry back street',
        night.sorry,
    ),
    tape('hoa', [0, 4], 'home evening noodles cook motorbike out rain outside'),
    tape(
        'tu',
        [0, 4],
        'booth since visitor time name opened quiet leave minute',
    ),
];

/** What you are doing right now. */
export const goals = (n: number) =>
    ({
        bridge: text('Find two more people to ask', 'Tìm hai người nữa để hỏi'),
        hoa: text(
            "Find Ms. Hoa's door in the dark",
            'Tìm cửa nhà cô Hoa trong bóng tối',
        ),
        tu: text("Find Mr. Tu's booth", 'Tìm chốt của chú Tư'),
        say: text('Say who you are looking for', 'Hỏi xem có đúng người không'),
        radio: text('Turn on the old radio', 'Bật cái đài cũ lên'),
        tape: text(
            `Where were they at 8:10? · ${n}/3`,
            `Lúc 8:10 họ ở đâu? · ${n}/3`,
        ),
    }) satisfies Record<string, Text>;

/** World 2. Script: `docs/journey/b1/2-dao-nguoc-thoi-gian.md`. */
import type { World } from '../world';
import type { Ask } from './place/logic/ask';

const titles: World['titles'] = {
    'play-1': {
        en: 'Eighteen seconds in the tunnel',
        vi: 'Mười tám giây trong hầm',
    },
    'lesson-1': { en: 'It was happening when...', vi: 'Đang làm thì...' },
    'play-2': { en: 'What has changed?', vi: 'Có gì đã khác?' },
    'lesson-2': { en: 'From then until now', vi: 'Từ lúc đó tới giờ' },
    'play-3': { en: 'Back to the beginning', vi: 'Lần ngược' },
    'lesson-3': {
        en: 'Before it happened',
        vi: 'Chuyện trước của chuyện trước',
    },
    'play-4': { en: 'The torn page', vi: 'Trang sổ bị xé' },
    'lesson-4': { en: 'Telling a journey', vi: 'Kể một chuyến đi' },
    boss: { en: 'The Hourglass', vi: 'Đồng Hồ Cát' },
};

export const timeTrain: World = {
    id: 'time-train',
    title: { en: 'The Island of Turned Time', vi: 'Đảo Ngược Thời Gian' },
    quest: {
        en: 'Find the hands of the clock',
        vi: 'Tìm hai cái kim của đồng hồ',
    },
    island: {
        picture: 'time-train/island',
        spots: {
            'play-1': [997, 358],
            'lesson-1': [812, 325],
            'play-2': [575, 357],
            'lesson-2': [230, 465],
            'play-3': [210, 570],
            'lesson-3': [420, 665],
            'play-4': [768, 705],
            'lesson-4': [1215, 615],
            boss: [1360, 455],
        },
    },
    titles,
    chapters: {
        1: { title: titles['play-1'], load: () => import('./play-1') },
        2: { title: titles['play-2'], load: () => import('./play-2') },
        3: { title: titles['play-3'], load: () => import('./play-3') },
        4: { title: titles['play-4'], load: () => import('./play-4') },
        boss: { title: titles.boss, load: () => import('./play-boss') },
    },
    lessons: {
        1: () => import('./lesson-1'),
        2: () => import('./lesson-2'),
        3: () => import('./lesson-3'),
        4: () => import('./lesson-4'),
    },
    spoken: async () => {
        const [{ questionOf }, film, one, two, three, four, boss] =
            await Promise.all([
                import('./place/logic/ask'),
                import('./play-1/data/film'),
                import('./play-1/data/talk'),
                import('./play-2/data/talk'),
                import('./play-3/data/talk'),
                import('./play-4/data/talk'),
                import('./play-boss/data/talk'),
            ]);
        return {
            lines: [
                film.lines,
                one.said,
                one.told,
                two.said,
                two.rounds,
                two.meeting.options.map(({ replies }) => replies),
                { who: 'bu', ...two.meeting.options[0] },
                three.said,
                four.said,
                boss.said,
                boss.GATES.map((gate) => ({
                    who: 'bu' as const,
                    en: boss.fullOf(gate),
                    vi: gate.vi,
                })),
                [...boss.questions, boss.times, boss.speak].flatMap(
                    ({ options }) =>
                        options
                            .filter(({ right }) => right)
                            .map(({ en, vi }) => ({
                                who: 'bu' as const,
                                en,
                                vi,
                            })),
                ),
                Object.values(three.blocks).map(({ line }) => line),
                Object.values(three.blocks).flatMap(({ pick }) =>
                    pick.options
                        .filter(({ right }) => right)
                        .map(({ en, vi }) => ({ who: 'bu' as const, en, vi })),
                ),
            ],
            built: [
                ...[one.asks, two.asks, four.asks].flatMap((asks): Ask[] =>
                    Object.values(asks),
                ),
                ...three.LINKS.map(({ ask }) => ask),
            ].map(questionOf),
        };
    },
};

/** World 2. Script: `docs/journey/b1/2-dao-nguoc-thoi-gian.md`. */
import type { World } from '../world';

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
    },
    lessons: {
        1: () => import('./lesson-1'),
    },
    spoken: async () => {
        const [{ questionOf }, film, one] = await Promise.all([
            import('./place/logic/ask'),
            import('./play-1/data/film'),
            import('./play-1/data/talk'),
        ]);
        return {
            lines: [film.lines, one.said, one.told],
            built: Object.values(one.asks).map(questionOf),
        };
    },
};

/** World 4. Script: `docs/journey/b1/4-dao-luat-la.md`. */
import type { World } from '../world';

export const ruleIsland: World = {
    id: 'rule-island',
    title: { en: 'The Island of Strange Rules', vi: 'Đảo Luật Lạ' },
    quest: {
        en: 'Find out who makes the rules',
        vi: 'Tìm xem ai đặt ra các luật',
    },
    island: {
        picture: 'rule-island/island',
        spots: {
            'play-1': [222, 545],
            'lesson-1': [488, 615],
            'play-2': [938, 525],
            'lesson-2': [750, 608],
            'play-3': [895, 695],
            'lesson-3': [1255, 682],
            'play-4': [1380, 603],
            'lesson-4': [1115, 497],
            boss: [1325, 425],
        },
    },
    ticket: 'item-ticket',
    titles: {
        'play-1': { en: 'Walk backwards today', vi: 'Hôm nay đi lùi' },
        'lesson-1': {
            en: "Must, mustn't, or up to you?",
            vi: 'Phải, cấm, hay tuỳ?',
        },
        'play-2': { en: 'A clinic full of sheep', vi: 'Phòng khám đầy cừu' },
        'lesson-2': { en: 'What should I do?', vi: 'Nên làm gì đây?' },
        'play-3': {
            en: 'The race for the key',
            vi: 'Cuộc đua giành chìa khoá',
        },
        'lesson-3': {
            en: 'Stop drinking or stop to drink?',
            vi: 'Dừng uống hay dừng để uống?',
        },
        'play-4': {
            en: 'The tower with two of everything',
            vi: 'Tháp có hai thứ của mọi thứ',
        },
        'lesson-4': {
            en: 'Both, either, neither',
            vi: 'Cả hai, một trong hai, không cái nào',
        },
        boss: { en: 'Mr. Noise', vi: 'Ông Ồn' },
    },
    chapters: {
        1: {
            title: { en: 'Walk backwards today', vi: 'Hôm nay đi lùi' },
            load: () => import('./play-1'),
        },
        2: {
            title: { en: 'A clinic full of sheep', vi: 'Phòng khám đầy cừu' },
            load: () => import('./play-2'),
        },
        3: {
            title: {
                en: 'The race for the key',
                vi: 'Cuộc đua giành chìa khoá',
            },
            load: () => import('./play-3'),
        },
        4: {
            title: {
                en: 'The tower with two of everything',
                vi: 'Tháp có hai thứ của mọi thứ',
            },
            load: () => import('./play-4'),
        },
        boss: {
            title: { en: 'Mr. Noise', vi: 'Ông Ồn' },
            load: () => import('./play-boss'),
        },
    },
    lessons: {
        1: () => import('./lesson-1'),
        2: () => import('./lesson-2'),
        3: () => import('./lesson-3'),
        4: () => import('./lesson-4'),
    },
    spoken: async () => {
        const all = await Promise.all([
            import('./play-1/spoken'),
            import('./play-2/spoken'),
            import('./play-3/spoken'),
            import('./play-4/spoken'),
            import('./play-boss/spoken'),
        ]);
        return {
            lines: all.map(({ lines }) => lines),
            built: all.flatMap(({ built }) => built),
        };
    },
};

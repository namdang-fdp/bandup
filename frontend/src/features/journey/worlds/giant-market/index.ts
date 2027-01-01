/** World 3. Script: `docs/journey/b1/3-cho-khong-lo-va-ti-hon.md`. */
import type { World } from '../world';

export const giantMarket: World = {
    id: 'giant-market',
    title: { en: 'The Giant and Tiny Market', vi: 'Chợ Khổng Lồ và Tí Hon' },
    quest: {
        en: 'Make everything the right size again',
        vi: 'Trả mọi món về đúng cỡ',
    },
    island: {
        picture: 'giant-market/island',
        spots: {
            'play-1': [1180, 725],
            'lesson-1': [985, 725],
            'play-2': [900, 605],
            'lesson-2': [570, 625],
            'play-3': [255, 640],
            'lesson-3': [160, 540],
            'play-4': [718, 492],
            'lesson-4': [1105, 440],
            boss: [1460, 465],
        },
    },
    titles: {
        'play-1': { en: 'The rising dough', vi: 'Khối bột phồng' },
        'lesson-1': { en: 'How much, how many?', vi: 'Bao nhiêu?' },
        'play-2': { en: 'The tower of goods', vi: 'Tháp hàng' },
        'lesson-2': {
            en: 'A thing or the thing?',
            vi: 'Một cái hay đúng cái đó?',
        },
        'play-3': { en: 'As small as a finger', vi: 'Nhỏ bằng ngón tay' },
        'lesson-3': {
            en: 'Bigger, biggest, as big as',
            vi: 'To hơn, to nhất, to bằng',
        },
        'play-4': { en: 'The falling roof', vi: 'Mái chợ thấp dần' },
        'lesson-4': {
            en: 'Too much, enough, and a letter',
            vi: 'Quá, đủ, và lá thư',
        },
        boss: { en: 'The Blank Page', vi: 'Trang Giấy Trắng' },
    },
    chapters: {
        1: {
            title: { en: 'The rising dough', vi: 'Khối bột phồng' },
            load: () => import('./play-1'),
        },
        2: {
            title: { en: 'The tower of goods', vi: 'Tháp hàng' },
            load: () => import('./play-2'),
        },
        3: {
            title: { en: 'As small as a finger', vi: 'Nhỏ bằng ngón tay' },
            load: () => import('./play-3'),
        },
        4: {
            title: { en: 'The falling roof', vi: 'Mái chợ thấp dần' },
            load: () => import('./play-4'),
        },
        boss: {
            title: { en: 'The Blank Page', vi: 'Trang Giấy Trắng' },
            load: () => import('./play-boss'),
        },
    },
    lessons: {
        1: () => import('./lesson-1'),
        2: () => import('./lesson-2'),
        3: () => import('./lesson-3'),
        4: () => import('./lesson-4'),
    },
    ticket: 'item-ticket',
    spoken: async () => ({
        lines: (await import('./spoken')).lines,
        built: [],
    }),
};

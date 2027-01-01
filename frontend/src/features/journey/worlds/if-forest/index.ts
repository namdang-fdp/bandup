/** World 6. Script: `docs/journey/b1/6-rung-neu-nhu.md`. */
import type { World } from '../world';

export const ifForest: World = {
    id: 'if-forest',
    title: { en: 'The Forest of If', vi: 'Rừng Nếu Như' },
    quest: {
        en: 'Find the tree that cannot decide',
        vi: 'Tìm cái cây không quyết được',
    },
    island: {
        picture: 'if-forest/island',
        spots: {
            'play-1': [815, 685],
            'lesson-1': [428, 648],
            'play-2': [245, 538],
            'lesson-2': [570, 340],
            'play-3': [745, 485],
            'lesson-3': [1065, 632],
            'play-4': [1395, 378],
            'lesson-4': [1005, 342],
            boss: [875, 255],
        },
    },
    titles: {
        'play-1': { en: 'The rules of the forest', vi: 'Luật của rừng' },
        'lesson-1': { en: 'If this, then that', vi: 'Nếu thì' },
        'play-2': { en: "Mrs. Bay's garden", vi: 'Vườn bà Bảy' },
        'lesson-2': { en: 'If I were you', vi: 'Nếu tôi là' },
        'play-3': { en: 'Change last night', vi: 'Sửa lại đêm qua' },
        'lesson-3': { en: 'I wish I had', vi: 'Tiếc chuyện đã qua' },
        'play-4': { en: 'After Pip!', vi: 'Đuổi theo Pip' },
        'lesson-4': { en: 'The story of a choice', vi: 'Kể về một lựa chọn' },
        boss: { en: 'The Maybe Tree', vi: 'Cây Chần Chừ' },
    },
    chapters: {
        1: {
            title: { en: 'The Rules of the Forest', vi: 'Luật của rừng' },
            load: () => import('./play-1'),
        },
        2: {
            title: { en: "Mrs. Bay's Garden", vi: 'Vườn bà Bảy' },
            load: () => import('./play-2'),
        },
        3: {
            title: { en: 'Change Last Night', vi: 'Sửa lại đêm qua' },
            load: () => import('./play-3'),
        },
        4: {
            title: { en: 'After Pip!', vi: 'Đuổi theo Pip' },
            load: () => import('./play-4'),
        },
        boss: {
            title: { en: 'The Maybe Tree', vi: 'Cây Chần Chừ' },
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
        lines: [
            (await import('./play-1/voices')).voices,
            (await import('./play-2/voices')).voices,
            (await import('./play-3/voices')).voices,
            (await import('./play-4/voices')).voices,
            (await import('./play-boss/voices')).voices,
        ],
        // With a comma after the part with "If": they are among the lines.
        built: [],
    }),
};

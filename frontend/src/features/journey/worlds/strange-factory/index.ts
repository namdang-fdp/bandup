/** World 7. Script: `docs/journey/b1/7-nha-may-la.md`. */
import type { World } from '../world';

export const strangeFactory: World = {
    id: 'strange-factory',
    title: { en: 'The Strange Factory', vi: 'Nhà Máy Lạ' },
    quest: {
        en: 'Find out who changes the instructions',
        vi: 'Tìm xem ai sửa các tờ hướng dẫn',
    },
    island: {
        picture: 'strange-factory/island',
        spots: {
            'play-1': [330, 515],
            'lesson-1': [480, 620],
            'play-2': [840, 625],
            'lesson-2': [1190, 625],
            'play-3': [970, 500],
            'lesson-3': [640, 495],
            'play-4': [480, 400],
            'lesson-4': [850, 392],
            boss: [1237, 392],
        },
    },
    titles: {
        'play-1': { en: 'Check the goods', vi: 'Kiểm hàng' },
        'lesson-1': { en: 'Who does it, who gets it', vi: 'Được làm, bị làm' },
        'play-2': { en: 'Put the line in order', vi: 'Xếp lại dây chuyền' },
        'lesson-2': { en: 'It must be done', vi: 'Phải được làm, đã được làm' },
        'play-3': { en: 'Ask a robot', vi: 'Nhờ làm hộ' },
        'lesson-3': { en: 'Have it done', vi: 'Nhờ người khác làm' },
        'play-4': { en: 'After the little printer', vi: 'Đuổi theo xe in' },
        'lesson-4': { en: 'Same idea, other words', vi: 'Cùng ý, khác lời' },
        boss: { en: 'Reword', vi: 'Máy Đổi Lời' },
    },
    chapters: {
        1: {
            title: { en: 'Check the goods', vi: 'Kiểm hàng' },
            load: () => import('./play-1'),
        },
        2: {
            title: { en: 'Put the line in order', vi: 'Xếp lại dây chuyền' },
            load: () => import('./play-2'),
        },
        3: {
            title: { en: 'Ask a robot', vi: 'Nhờ làm hộ' },
            load: () => import('./play-3'),
        },
        4: {
            title: { en: 'After the little printer', vi: 'Đuổi theo xe in' },
            load: () => import('./play-4'),
        },
        boss: {
            title: { en: 'Reword', vi: 'Máy Đổi Lời' },
            load: () => import('./play-boss'),
        },
    },
    lessons: {
        1: () => import('./lesson-1'),
        2: () => import('./lesson-2'),
        3: () => import('./lesson-3'),
        4: () => import('./lesson-4'),
    },
    spoken: () => import('./spoken'),
};

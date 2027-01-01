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
            'play-1': [560, 615],
            'lesson-1': [905, 615],
            'play-2': [1245, 615],
            'lesson-2': [1230, 497],
            'play-3': [903, 497],
            'lesson-3': [573, 497],
            'play-4': [543, 395],
            'lesson-4': [892, 395],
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
    chapters: {},
    lessons: {},
};

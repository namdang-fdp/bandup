/** World 8. Script: `docs/journey/b1/8-dai-tuong-lai.md`. */
import type { World } from '../world';

export const tomorrowStation: World = {
    id: 'tomorrow-station',
    title: { en: 'Tomorrow Station', vi: 'Đài Tương Lai' },
    quest: {
        en: 'Put the news of tomorrow back together',
        vi: 'Ghép lại bản tin của ngày mai',
    },
    island: {
        picture: 'tomorrow-station/island',
        spots: {
            'play-1': [460, 625],
            'lesson-1': [620, 735],
            'play-2': [880, 745],
            'lesson-2': [1090, 680],
            'play-3': [1250, 590],
            'lesson-3': [1170, 525],
            'play-4': [1075, 430],
            'lesson-4': [1265, 375],
            boss: [1165, 245],
        },
    },
    titles: {
        'play-1': { en: "Tomorrow's square", vi: 'Quảng trường ngày mai' },
        'lesson-1': {
            en: 'Four ways to the future',
            vi: 'Bốn cách nói tương lai',
        },
        'play-2': { en: 'Join the news', vi: 'Nối tin' },
        'lesson-2': { en: 'The little words', vi: 'Từ nối' },
        'play-3': { en: "Thu's morning", vi: 'Buổi sáng của Thu' },
        'lesson-3': {
            en: 'What will you be doing?',
            vi: 'Lúc đó sẽ đang làm gì',
        },
        'play-4': { en: 'After Scribble!', vi: 'Đuổi theo Scribble' },
        'lesson-4': { en: 'Answer the question', vi: 'Trả lời đúng câu hỏi' },
        boss: { en: 'Scribble', vi: 'Quái Lạc Đề' },
    },
    chapters: {
        1: {
            title: { en: "Tomorrow's square", vi: 'Quảng trường ngày mai' },
            load: () => import('./play-1'),
        },
        2: {
            title: { en: 'Join the news', vi: 'Nối tin' },
            load: () => import('./play-2'),
        },
        3: {
            title: { en: "Thu's morning", vi: 'Buổi sáng của Thu' },
            load: () => import('./play-3'),
        },
        4: {
            title: { en: 'After Scribble!', vi: 'Đuổi theo Scribble' },
            load: () => import('./play-4'),
        },
        boss: {
            title: { en: 'Scribble', vi: 'Quái Lạc Đề' },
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
    spoken: () => import('./spoken'),
};

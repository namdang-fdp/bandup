/** World 5. It was there first, so its chapters and lessons lie outside this folder. */
import { chapters } from '../../street/chapters';
import type { World } from '../world';

const lesson = (n: number) => () =>
    import('../../data/lessons').then(({ LESSONS }) => ({
        lesson: LESSONS[n - 1],
    }));

export const detectiveTown: World = {
    id: 'detective-town',
    title: { en: 'Detective Town', vi: 'Thành Phố Thám Tử' },
    quest: { en: "Find Bu's birthday present", vi: 'Tìm quà sinh nhật của Bu' },
    island: {
        picture: 'island',
        spots: {
            'play-1': [163, 688],
            'lesson-1': [301, 611],
            'play-2': [451, 554],
            'lesson-2': [622, 561],
            'play-3': [786, 629],
            'lesson-3': [957, 646],
            'play-4': [1157, 611],
            'lesson-4': [1061, 478],
            boss: [1403, 437],
        },
        houses: [
            [252, 516],
            [361, 357],
            [421, 357],
            [470, 290],
            [619, 262],
            [640, 436],
            [770, 320],
            [788, 444],
            [849, 298],
            [897, 317],
            [932, 236],
            [980, 179],
            [1003, 420],
            [1054, 416],
        ],
        // The noodle stall, and the door of the Fox
        lamps: [
            [751, 437],
            [854, 437],
            [1247, 307],
            [1357, 306],
        ],
        // The theatre
        eyes: [
            [1244, 197],
            [1370, 191],
        ],
    },
    titles: {
        'play-1': { en: 'The missing parcel', vi: 'Gói hàng mất' },
        'lesson-1': { en: 'Calls and messages', vi: 'Gọi điện và nhắn tin' },
        'play-2': { en: 'Three suspects', vi: 'Ba nghi phạm' },
        'lesson-2': {
            en: 'Asking and describing',
            vi: 'Đặt câu hỏi, tả người',
        },
        'play-3': { en: 'What the street hides', vi: 'Cả xóm giấu gì' },
        'lesson-3': {
            en: 'Reporting what people said',
            vi: 'Kể lại lời người khác',
        },
        'play-4': { en: 'Breaking the stories', vi: 'Lật lời khai' },
        'lesson-4': {
            en: 'Working out the past',
            vi: 'Suy luận chuyện đã qua',
        },
        boss: { en: 'The Trickster Fox', vi: 'Cáo Bẫy' },
    },
    chapters,
    lessons: { 1: lesson(1), 2: lesson(2), 3: lesson(3), 4: lesson(4) },
    ticket: 'item-ticket',
    hat: true,
};

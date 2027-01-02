/** World 1. Script: `docs/journey/b1/1-con-doc-cua-bu.md`. */
import type { World } from '../world';

export const buHill: World = {
    id: 'bu-hill',
    title: { en: "Bu's Hill", vi: 'Con Dốc Của Bu' },
    quest: {
        en: 'Bring everything home before the rain',
        vi: 'Trả đồ về đúng nhà trước cơn mưa',
    },
    island: {
        picture: 'bu-hill/island',
        spots: {
            'play-1': [330, 740],
            'lesson-1': [700, 745],
            'play-2': [980, 665],
            'lesson-2': [640, 560],
            'play-3': [900, 480],
            'lesson-3': [620, 400],
            'play-4': [910, 315],
            'lesson-4': [730, 240],
            boss: [880, 155],
        },
    },
    titles: {
        'play-1': { en: 'Whose is this?', vi: 'Đồ của ai?' },
        'lesson-1': { en: 'Now or always?', vi: 'Lúc này hay luôn luôn?' },
        'play-2': { en: 'Hand in hand up the hill', vi: 'Chuyền tay lên dốc' },
        'lesson-2': { en: 'Who gets what?', vi: 'Đưa cái gì cho ai?' },
        'play-3': { en: 'The list in the truck', vi: 'Tờ danh sách trong xe' },
        'lesson-3': {
            en: 'Where, which way, what time?',
            vi: 'Ở đâu, đi lối nào, lúc mấy giờ?',
        },
        'play-4': { en: 'The real Bu, the false Bu', vi: 'Bu thật, Bu giả' },
        'lesson-4': {
            en: 'Questions and short answers',
            vi: 'Hỏi gì, đáp nấy',
        },
        boss: { en: 'The Parrot by Heart', vi: 'Vẹt Học Thuộc' },
    },
    chapters: {
        1: {
            title: { en: 'Whose is this?', vi: 'Đồ của ai?' },
            load: () => import('./play-1'),
        },
        2: {
            title: { en: 'Hand in hand up the hill', vi: 'Chuyền tay lên dốc' },
            load: () => import('./play-2'),
        },
        3: {
            title: { en: 'The list in the truck', vi: 'Tờ danh sách trong xe' },
            load: () => import('./play-3'),
        },
        4: {
            title: { en: 'The real Bu, the false Bu', vi: 'Bu thật, Bu giả' },
            load: () => import('./play-4'),
        },
        boss: {
            title: { en: 'The Parrot by Heart', vi: 'Vẹt Học Thuộc' },
            load: () => import('./play-boss'),
        },
    },
    // The same front as in the detective town: its own picture is still missing.
    ticket: 'item-ticket',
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
            lines: all.flatMap(({ lines }) => lines),
            built: all.flatMap(({ built }) => [...built]),
        };
    },
};

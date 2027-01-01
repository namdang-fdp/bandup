/** Every chapter you can play, by the end of its address: `/journey/detective-town/play/2`. */
import type { Text } from '../data/types';
import type { Chapter } from './chapter';

type Entry = {
    /** In the browser tab. */
    title: Text;
    /** Three.js and the chapter come only when somebody plays. */
    load: () => Promise<{ chapter: Chapter }>;
};

export const chapters: Partial<Record<string, Entry>> = {
    1: {
        title: { en: 'The Missing Parcel', vi: 'Gói hàng mất' },
        load: () => import('./play-1'),
    },
    2: {
        title: { en: 'Questions for Nam', vi: 'Hỏi cung Nam' },
        load: () => import('./play-2'),
    },
    3: {
        title: { en: 'What is the street hiding?', vi: 'Cả xóm giấu gì?' },
        load: () => import('./play-3'),
    },
    4: {
        title: { en: 'Ten Past Eight', vi: 'Tám giờ mười' },
        load: () => import('./play-4'),
    },
    boss: {
        title: { en: 'The Trickster Fox', vi: 'Cáo Bẫy' },
        load: () => import('./play-boss'),
    },
};

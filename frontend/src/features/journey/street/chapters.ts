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
    2: {
        title: { en: 'Questions for Nam', vi: 'Hỏi cung Nam' },
        load: () => import('./play-2'),
    },
    4: {
        title: { en: 'Ten Past Eight', vi: 'Tám giờ mười' },
        load: () => import('./play-4'),
    },
};

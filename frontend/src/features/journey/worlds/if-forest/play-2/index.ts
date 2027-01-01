'use client';

/** Chapter 2: three wishes, and a garden where you become what you imagine. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../kit/direct';
import type { Event } from '../kit/hand';
import { createEnding } from '../kit/result';
import { sound } from '../kit/sound';
import { fresh, store } from './game';
import { Clues, Hud } from './hud';
import { map } from './map';
import { createRun } from './run';
import { Scene } from './scene';
import { asks, ending, grammar, said } from './talk';

export const chapter = defineChapter({
    place: 'play-2',
    title: { en: "Mrs. Bay's Garden", vi: 'Vườn bà Bảy' },
    map,
    opening: said.hello,
    tip: {
        en: 'Hide in the flowers when Colonel turns around.',
        vi: 'Đại Tá sắp quay lại thì chui vào bụi hoa. Trong đó, câu bạn ghép sẽ thành thật.',
    },
    grammar,
    store,
    start: (emit: (event: Event) => void) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: createEnding(ending, Object.values(asks)),
});

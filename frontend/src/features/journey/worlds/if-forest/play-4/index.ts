'use client';

/** Chapter 4: after Pip, and over a rift on nothing but words. */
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
import { ending, grammar } from './talk';

export const chapter = defineChapter({
    place: 'play-4',
    title: { en: 'After Pip!', vi: 'Đuổi theo Pip' },
    map,
    tip: {
        en: 'Ask what somebody knows about a way, then look there yourself.',
        vi: 'Hỏi người ta biết gì về từng lối, rồi tới tận nơi mà so.',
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
    // No sentences of pieces here: what went wrong is in the notebook.
    Ending: createEnding(ending, []),
});

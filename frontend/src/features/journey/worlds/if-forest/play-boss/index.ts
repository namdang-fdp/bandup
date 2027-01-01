'use client';

/** The boss: a tree that has thought about every "if" for fifty years. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../kit/direct';
import type { Event } from '../kit/hand';
import { createEnding } from '../kit/result';
import { sound } from '../kit/sound';
import { film } from './film';
import { fresh, store } from './game';
import { Clues, Hud } from './hud';
import { map } from './map';
import { createRun } from './run';
import { Held, Scene } from './scene';
import { climbs, ending, grammar, regret } from './talk';

export const chapter = defineChapter({
    place: 'boss',
    title: { en: 'The Maybe Tree', vi: 'Cây Chần Chừ' },
    map,
    film,
    tip: {
        en: 'The tree always says before what will happen. Listen first, then run.',
        vi: 'Cái cây luôn báo trước chuyện sắp xảy ra. Nghe rồi hãy chạy.',
    },
    grammar,
    store,
    start: (emit: (event: Event) => void) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending: createEnding(ending, [...climbs, regret]),
});

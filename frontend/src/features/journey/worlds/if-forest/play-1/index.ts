'use client';

/** Chapter 1: the rules of the forest, and the first sentences with "If" that come true. */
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
import { asks, ASKS, ending, grammar } from './talk';

export const chapter = defineChapter({
    place: 'play-1',
    title: { en: 'The Rules of the Forest', vi: 'Luật của rừng' },
    map,
    film,
    tip: {
        en: 'Words on the signs are the puzzle: their meaning comes after the answer.',
        vi: 'Chữ tiếng Anh trên bảng là câu đố: làm đúng rồi mới hiện nghĩa.',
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
    Ending: createEnding(
        ending,
        ASKS.map((id) => asks[id]),
    ),
});

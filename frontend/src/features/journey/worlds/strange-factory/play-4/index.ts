'use client';

/** Chapter 4, After the little printer: a trail of paper, three belts, and what makes a machine sad. */
import { defineChapter } from '../../../street/chapter';
import { directWith } from '../kit/direct';
import { sound } from '../kit/sound';
import { grammar, tip } from './data';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun } from './run';
import { Held, Scene } from './scene';
import { fresh, store } from './state';

export const chapter = defineChapter({
    place: 'play-4',
    title: { en: 'After the little printer', vi: 'Đuổi theo xe in' },
    map,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct: (game) =>
        directWith(game, {
            hear: ({ type }) => {
                if (type !== 'hit') return;
                game.street.camera.shake();
                game.street.feel('surprised', 1.2);
            },
        }),
    sound,
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending,
});

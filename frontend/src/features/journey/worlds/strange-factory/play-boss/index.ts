'use client';

/** The boss, Reword: four rounds about the same idea in other words. */
import { defineChapter } from '../../../street/chapter';
import { directWith } from '../kit/direct';
import { sound } from '../kit/sound';
import { film, grammar, tip } from './data';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun } from './run';
import { Held, Scene } from './scene';
import { fresh, store } from './state';

export const chapter = defineChapter({
    place: 'boss',
    title: { en: 'Reword', vi: 'Máy Đổi Lời' },
    map,
    film,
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
                game.street.feel('surprised', 1);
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

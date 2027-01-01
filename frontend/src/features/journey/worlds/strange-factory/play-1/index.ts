'use client';

/** Chapter 1, Check the goods: a sign, a belt that gets faster, and four arms that must be stopped. */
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
    place: 'play-1',
    title: { en: 'Check the goods', vi: 'Kiểm hàng' },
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
                if (type === 'jam') game.street.feel('surprised', 2);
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

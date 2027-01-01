'use client';

/** Chapter 3, Ask a robot: where everybody was on Monday, four robots, and the one who writes. */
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
    place: 'play-3',
    title: { en: 'Ask a robot', vi: 'Nhờ làm hộ' },
    map,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct: (game) =>
        directWith(game, {
            hear: ({ type }) => {
                if (type !== 'vent') return;
                game.street.camera.shake();
                game.street.feel('surprised', 1.5);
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

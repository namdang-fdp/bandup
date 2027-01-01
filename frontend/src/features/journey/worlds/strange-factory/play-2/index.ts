'use client';

/** Chapter 2, Put the line in order: a torn plan, six machines to push, and Bolt with his lamp. */
import { defineChapter } from '../../../street/chapter';
import { directWith } from '../kit/direct';
import { sound } from '../kit/sound';
import { grammar, tip } from './data';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun } from './run';
import { Scene } from './scene';
import { fresh, store } from './state';

export const chapter = defineChapter({
    place: 'play-2',
    title: { en: 'Put the line in order', vi: 'Xếp lại dây chuyền' },
    map,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct: (game) =>
        directWith(game, {
            // He goes on without you.
            routine: ({ type }) => type === 'say',
            hear: (event) => {
                if (event.type === 'seen') game.street.feel('surprised', 1.5);
            },
        }),
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending,
});

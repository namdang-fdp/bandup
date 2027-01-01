'use client';

/** Chapter 1, Eighteen seconds in the tunnel: four people and three photos in the dark. */
import { defineChapter } from '../../../street/chapter';
import { timeTrain } from '..';
import { sound } from '../place/engine/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { film } from './data/film';
import { grammar, said, tip } from './data/talk';
import { direct } from './direct';
import { createRun, map } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-1',
    title: timeTrain.titles['play-1'],
    map,
    film,
    opening: [said.welcome],
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending: Result,
});

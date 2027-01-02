'use client';

/** Chapter 4, The torn page: a notebook in the wind, and signs to read on the run. */
import { defineChapter } from '../../../street/chapter';
import { timeTrain } from '..';
import { sound } from '../place/engine/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { grammar, tip } from './data/talk';
import { direct } from './direct';
import { createRun, map } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-4',
    title: timeTrain.titles['play-4'],
    map,
    opening: [],
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: Result,
});

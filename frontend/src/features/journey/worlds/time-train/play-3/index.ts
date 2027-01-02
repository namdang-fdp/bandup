'use client';

/** Chapter 3, Back to the cause: five links, and a race to stop them. */
import { defineChapter } from '../../../street/chapter';
import { timeTrain } from '..';
import { sound } from '../place/engine/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { grammar, said, tip } from './data/talk';
import { direct } from './direct';
import { createRun, map } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-3',
    title: timeTrain.titles['play-3'],
    map,
    opening: [said.back],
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

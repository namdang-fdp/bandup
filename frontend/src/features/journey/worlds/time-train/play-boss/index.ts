'use client';

/** The boss: an hourglass as high as the ceiling, and a minute nobody has ever seen. */
import { defineChapter } from '../../../street/chapter';
import { timeTrain } from '..';
import { sound } from '../place/engine/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { map } from './data/map';
import { grammar, tip } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'boss',
    title: timeTrain.titles.boss,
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
    Held,
    Hud,
    Clues,
    Ending: Result,
});

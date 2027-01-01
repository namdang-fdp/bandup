'use client';

/** Chapter 2, What has changed?: the photo of the last round, and a conductor. */
import { defineChapter } from '../../../street/chapter';
import { timeTrain } from '..';
import { sound } from '../place/engine/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { map } from './data/map';
import { grammar, said, tip } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-2',
    title: timeTrain.titles['play-2'],
    map,
    opening: [said.same],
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

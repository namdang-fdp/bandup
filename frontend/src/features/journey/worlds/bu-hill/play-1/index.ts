'use client';

/** Chapter 1, Whose is this?: six things in the wrong houses, and rain that climbs the hill. */
import { defineChapter } from '../../../street/chapter';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar, said, tip } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-1',
    title: { en: 'Whose is this?', vi: 'Đồ của ai?' },
    map,
    film,
    opening: [said.start],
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

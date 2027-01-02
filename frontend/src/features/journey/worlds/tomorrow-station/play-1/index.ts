'use client';

/** Chapter 1: a square full of people who get ready for the wrong day. */
import { defineChapter } from '../../../street/chapter';
import { directed } from '../kit/direct';
import { sound } from '../kit/sound';
import type { Emit } from '../kit/stage';
import { text } from '../kit/words';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar } from './data/talk';
import { createRun } from './engine/run';
import { restart, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-1',
    title: text("Tomorrow's square", 'Quảng trường ngày mai'),
    map,
    film,
    grammar,
    tip: text(
        'The loudspeaker tells what will happen tomorrow. Get things ready, then pull the hand of the big clock to see whether it worked.',
        'Loa đọc tin của ngày mai. Chuẩn bị cho đúng, rồi kéo kim đồng hồ lớn để xem trước ngày mai.',
    ),
    store,
    start: (emit: Emit) => createRun(store.load(), emit),
    restart,
    direct: (game) => directed(game),
    sound,
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending: Result,
});

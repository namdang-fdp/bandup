'use client';

/** The boss, Scribble: a storm of paper on the tower, and the nine o'clock news. */
import { defineChapter } from '../../../street/chapter';
import { directed } from '../kit/direct';
import { sound } from '../kit/sound';
import type { Emit } from '../kit/stage';
import { text } from '../kit/words';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar } from './data/talk';
import { createRun } from './engine/run';
import { restart, store } from './logic/game';

export const chapter = defineChapter({
    place: 'boss',
    title: text('Scribble', 'Quái Lạc Đề'),
    map,
    film,
    grammar,
    tip: text(
        'Three rounds, three cardboard shields. A bright stripe on the floor shows where a paper plane is going to fly. Without shields you practise three sentences, and go on where you were.',
        'Ba hiệp, ba tấm bìa làm khiên. Vệt sáng trên sàn báo trước chỗ máy bay giấy sắp bay qua. Hết khiên thì luyện ba câu rồi đánh tiếp đúng chỗ đó.',
    ),
    store,
    start: (emit: Emit) => createRun(store.load(), emit),
    restart,
    direct: (game) => directed(game, { routine: ['mission'] }),
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: Result,
});

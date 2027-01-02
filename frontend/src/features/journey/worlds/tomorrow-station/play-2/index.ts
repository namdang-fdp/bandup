'use client';

/** Chapter 2: the little words are gone, and somebody in the dark eats paper. */
import { defineChapter } from '../../../street/chapter';
import { directed } from '../kit/direct';
import { sound } from '../kit/sound';
import type { Emit } from '../kit/stage';
import { text } from '../kit/words';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { map } from './data/map';
import { grammar } from './data/talk';
import { createRun } from './engine/run';
import { restart, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-2',
    title: text('Join the news', 'Nối tin'),
    map,
    grammar,
    tip: text(
        'A shadow eats paper in the dark. While it chews you may go. When it stops, hide behind shelves and heaps. Listen to what it says: it tells where it goes next. Your radio (Q) calls it away.',
        'Cái bóng đang ăn giấy trong bóng tối. Nó nhai thì đi được, nó ngừng nhai thì nấp sau kệ hay chồng báo. Nghe nó lẩm bẩm để biết nó sắp đi đâu. Radio bỏ túi (Q) dụ được nó.',
    ),
    store,
    start: (emit: Emit) => createRun(store.load(), emit),
    restart,
    direct: (game) => directed(game),
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: Result,
});

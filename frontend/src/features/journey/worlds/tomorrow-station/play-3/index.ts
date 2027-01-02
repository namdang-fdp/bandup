'use client';

/** Chapter 3: an hour of tomorrow, to find the way for Thu. */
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
    place: 'play-3',
    title: text("Thu's morning", 'Buổi sáng của Thu'),
    map,
    grammar,
    tip: text(
        'Ask three people where they will be tomorrow. Then the big clock shows you tomorrow from 8:00 to 9:00: be there at the right time. Hold R and the time runs, Q goes 10 minutes back.',
        'Hỏi ba người xem sáng mai họ ở đâu. Rồi đồng hồ lớn cho bạn xem sáng mai từ 8:00 tới 9:00: tới đúng chỗ, đúng lúc. Giữ R cho giờ chạy nhanh, bấm Q để lùi 10 phút.',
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

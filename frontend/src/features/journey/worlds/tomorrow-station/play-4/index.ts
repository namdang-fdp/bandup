'use client';

/** Chapter 4: after Scribble, up the hill to the foot of the tower. */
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
    place: 'play-4',
    title: text('After Scribble!', 'Đuổi theo Scribble'),
    map,
    grammar,
    tip: text(
        'Your friends call which way is right. Hold Shift to run, Space jumps over heaps of paper. At a gate, read the question, catch the paper that answers it, and paste it on.',
        'Bạn bè sẽ gọi chỉ lối đúng. Giữ Shift để chạy, Space để nhảy qua xấp giấy. Tới cổng: đọc câu hỏi, bắt tờ giấy trả lời đúng rồi dán vào cổng.',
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

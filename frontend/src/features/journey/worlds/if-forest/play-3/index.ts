'use client';

/** Chapter 3: how the bridge fell, and how it did not. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../kit/direct';
import type { Event } from '../kit/hand';
import { createEnding } from '../kit/result';
import { sound } from '../kit/sound';
import { fresh, store } from './game';
import { Clues, Hud } from './hud';
import { map } from './map';
import { createRun } from './run';
import { Scene } from './scene';
import { ending, grammar, links, said, sorry } from './talk';

export const chapter = defineChapter({
    place: 'play-3',
    title: { en: 'Change Last Night', vi: 'Sửa lại đêm qua' },
    map,
    opening: said.short,
    tip: {
        en: 'Look at four things, then put each into the evening.',
        vi: 'Xem bốn món quanh trại, rồi xếp từng chuyện vào đúng giờ.',
    },
    grammar,
    store,
    start: (emit: (event: Event) => void) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: createEnding(ending, [
        ...Object.values(sorry),
        ...Object.values(links).map(({ ask }) => ask),
    ]),
});

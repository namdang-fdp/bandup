/** The smallest chapter there can be: find the key, then say where it was. Only tests know it. */
import { useEffect, useState } from 'react';
import type { Line } from '@/features/journey/data/types';
import {
    defineChapter,
    type HudProps,
    type Run,
    type StreetEvent,
    type StreetMap,
    type Target,
} from '@/features/journey/street/chapter';
import { WordBar } from '@/features/journey/street/components/word-bar';
import { ground, wallX, wallZ } from '@/features/journey/street/data/parts';
import { createWalker } from '@/features/journey/street/engine/walker';
import { createStore } from '@/features/journey/street/logic/save';
import {
    judge,
    sentence,
    type Question,
} from '@/features/journey/street/logic/sentence';
import { toPlace } from '@/features/town/kit/assemble';

const START = { x: 0, z: 0, face: 0, yaw: 0 };
const list = [
    ground(-5, 5, -3, 3),
    wallX(-5, 5, -3, 2),
    wallX(-5, 5, 3, 1),
    wallZ(-5, -3, 3, 2),
    wallZ(5, -3, 3, 2),
];
const map: StreetMap = {
    place: toPlace(list, START),
    groups: [{ key: 'always', list }],
    rooms: [],
    roofs: [],
    toys: [],
    puddles: [],
    sheets: [],
    crates: [],
    lamps: [],
    shines: [],
    middle: 0,
    dry: true,
};

const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });
const question: Question = {
    id: 'key',
    item: { en: 'the key', vi: 'chìa khoá' },
    why: { en: 'Tell them where it was.', vi: 'Nói xem nó ở đâu.' },
    meaning: 'Nó ở trên đường.',
    end: '.',
    pieces: ['on the road', 'It was'],
    answer: ['It was', 'on the road'],
    reply: bu('Good.', 'Tốt.'),
    wrong: [{ line: bu('What?', 'Hả?') }],
    page: 0,
};

const fresh = () => ({ v: 1, key: false, told: false, missed: 0 });
const store = createStore(fresh, 'sample');

type Event = StreetEvent | { type: 'found' };
function createRun(emit: (event: Event) => void) {
    let game = store.load();
    const walk = createWalker<Target>(map, emit, {
        at: START,
        *targets() {
            if (!game.key)
                yield { kind: 'key', x: 2, z: 0, y: 0.2, word: 'take' };
        },
        act() {
            game = { ...game, key: true };
            emit({ type: 'mission' });
            emit({ type: 'found' });
        },
    });
    return {
        walk,
        step(keys, dt) {
            walk.step(keys, dt);
            walk.look();
        },
        get goal() {
            if (game.told) return;
            return game.key
                ? { en: 'Say where it was', vi: 'Nói nó ở đâu' }
                : { en: 'Find the key', vi: 'Tìm chìa khoá' };
        },
        get busy() {
            return game.key && !game.told;
        },
        get done() {
            return game.told;
        },
        get isNew() {
            return !game.key;
        },
        save: () => store.save(game),
        say(pieces: readonly string[]) {
            const { right, reply } = judge(question, pieces);
            game = right
                ? { ...game, told: true }
                : { ...game, missed: game.missed + 1 };
            emit({ type: 'mission' });
            emit({ type: 'say', lines: [reply] });
            return { right, missed: game.missed };
        },
    } satisfies Run & { say: unknown };
}
type SampleRun = ReturnType<typeof createRun>;

function Hud({ game, covered }: HudProps<SampleRun>) {
    const { run, street } = game;
    const [asks, setAsks] = useState(run.busy);
    useEffect(() => street.listen(() => setAsks(run.busy)), [street, run]);
    if (!asks) return null;
    return (
        <WordBar
            question={question}
            covered={covered}
            onPick={() => {}}
            onAsk={(pieces) => {
                const { right, missed } = run.say(pieces);
                if (!right) return;
                game.built(sentence(question, pieces), missed);
                game.end();
            }}
        />
    );
}

export const chapter = defineChapter({
    place: 'play-1',
    title: { en: 'The Key', vi: 'Chìa khoá' },
    map,
    opening: [bu('My key!', 'Chìa khoá của mình!')],
    grammar: [],
    store,
    start: createRun,
    restart: () => store.save(fresh()),
    Scene: () => null,
    Hud,
    Clues: () => <p>A key</p>,
    Ending: ({ onAgain }) => <button onClick={onAgain}>The end</button>,
});

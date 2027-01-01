// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import { away, type Spot } from '@/features/journey/street/logic/spot';
import {
    isSafe,
    tileAt,
    tileOf,
} from '@/features/journey/worlds/if-forest/play-boss/arena';
import {
    fresh,
    SHIELDS,
    store,
    type Game,
} from '@/features/journey/worlds/if-forest/play-boss/game';
import { drills } from '@/features/journey/worlds/if-forest/play-boss/practice';
import { createRun } from '@/features/journey/worlds/if-forest/play-boss/run';
import {
    climbs,
    dangers,
    heard,
    partOf,
    regret,
    said,
    TOPICS,
    topics,
    type TopicId,
} from '@/features/journey/worlds/if-forest/play-boss/talk';
import { KNOTS, TREE } from '@/features/journey/worlds/if-forest/place/spots';
import { checkAsks, player } from './if-forest-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (game?: Partial<Game>) => {
    if (game) store.save({ ...fresh(), met: true, ...game });
    return player((emit) => createRun(store.load(), emit, createRandom(5)));
};
type Me = ReturnType<typeof begin>;

const ready = (me: Me) => {
    me.until(() => me.run.phase === 'rules');
    me.run.ready();
};
/** Where each of the three sentences sends you. */
const SAFE: readonly Spot[] = [
    { x: 63, z: -152 },
    KNOTS[1],
    { x: 59, z: -158.4 },
];
const WRONG: readonly Spot[] = [
    { x: 54, z: -152 },
    { x: 59, z: -150 },
    { x: 59, z: -148 },
];
const dodge = (me: Me, to: Spot) => {
    me.until(() => me.run.phase === 'hear');
    me.until(
        () => me.run.phase !== 'hear',
        () => (away(me.run.you, to) < 0.3 ? {} : me.towards(to, true)),
    );
};
const first = (me: Me) => {
    ready(me);
    for (const spot of SAFE) dodge(me, spot);
    me.until(() => me.run.game.round === 2);
};
/** Steps onto the bright tile, and waits there. */
const onBright = (me: Me) => {
    const { level, bright } = me.run;
    if (level === undefined || bright === undefined) return {};
    const { x } = tileAt(level, bright);
    return Math.abs(me.run.you.x - x) < 0.3
        ? {}
        : { x: Math.sign(x - me.run.you.x) };
};
const second = (me: Me, tries = false) => {
    ready(me);
    for (const ask of climbs.slice(me.run.game.step)) {
        me.until(
            () => me.asking?.id === ask.id,
            () => onBright(me),
        );
        if (tries) {
            me.say(ask.answer.slice(0, 2));
            me.wait(4);
        }
        me.say(tries ? ask.also![0] : ask.answer);
    }
    me.until(() => me.run.game.round === 3);
};
const hide = (me: Me) =>
    me.until(
        () => me.run.phase !== 'storm',
        () =>
            away(me.run.you, KNOTS[1]) < 0.5 ? {} : me.towards(KNOTS[1], true),
    );
const third = (me: Me) => {
    ready(me);
    if (!me.run.game.step) me.answer(regret);
    me.until(() => me.run.phase === 'ask' && me.run.game.step === 1);
    me.run.understand(heard.right);
    me.until(() => me.run.game.round === 4);
};
const tell = (me: Me) => {
    const { topic, step } = me.run.game;
    me.until(() => me.run.phase === 'ask');
    me.run.speak(partOf(topic!, step).at);
    expect(me.note?.right).toBe(true);
};
const fourth = (me: Me, topic: TopicId) => {
    ready(me);
    if (!me.run.game.topic) {
        me.until(() => me.run.phase === 'ask');
        me.run.choose(topic);
    }
    while (me.run.game.step < 5) tell(me);
};
const watch = (me: Me) => me.until(() => me.run.done, undefined, 120);

it('has sentences that can be right and wrong', () => {
    checkAsks([...climbs, regret]);
    for (const topic of TOPICS)
        topics[topic].parts.forEach(({ right, wrong }, i) => {
            const { options, at } = partOf(topic, i);
            expect(options).toHaveLength(2);
            expect(options[at]).toBe(right.en);
            expect(options[1 - at]).toBe(wrong);
        });
    // The right one is not always in the same place.
    expect(new Set([0, 1, 2, 3, 4].map((i) => partOf('trip', i).at)).size).toBe(
        2,
    );
});

it.each(TOPICS)('can be played to the end with %s', (topic) => {
    const me = begin();
    expect(me.run.isNew).toBe(true);
    first(me);
    second(me);
    third(me);
    fourth(me, topic);
    watch(me);
    expect(me.run.game).toMatchObject({ shields: SHIELDS, missed: {} });
    for (const { right } of topics[topic].parts)
        // Once to the tree, and once more while it blooms
        expect(
            me.events.filter(
                (event) =>
                    event.type === 'say' &&
                    event.lines.some(({ en }) => en === right.en),
            ),
        ).toHaveLength(2);
    expect(me.run.bloom).toBe(1);
    expect(me.said(said.letters.en)).toBe(true);
    expect(me.events.at(-1)).toEqual({ type: 'over' });
});

it('goes on after a reload, wherever that is', () => {
    const me = begin();
    const steps = [
        () => {
            ready(me);
            dodge(me, SAFE[0]);
        },
        () => {
            ready(me);
            dodge(me, SAFE[1]);
            dodge(me, SAFE[2]);
            me.until(() => me.run.game.round === 2);
        },
        () => {
            ready(me);
            me.answer(climbs[0]);
            me.until(() => me.run.game.step === 1);
        },
        () => second(me),
        () => {
            ready(me);
            me.answer(regret);
        },
        () => third(me),
        () => {
            ready(me);
            me.until(() => me.run.phase === 'ask');
            me.run.choose('friend');
            tell(me);
            tell(me);
        },
        () => {
            fourth(me, 'friend');
            me.until(() => me.run.game.open);
        },
        () => watch(me),
    ];
    for (const step of steps) {
        step();
        const before = { ...me.run.game, time: 0 };
        me.reload();
        expect({ ...me.run.game, time: 0 }).toEqual(before);
        me.wait(0.3);
    }
    expect(me.run.done).toBe(true);
});

describe('round 1', () => {
    it('knows where it is safe', () => {
        expect(isSafe('nuts', { x: TREE.x + 4, z: -152 })).toBe(true);
        expect(isSafe('nuts', { x: TREE.x - 4, z: -152 })).toBe(false);
        expect(isSafe('flood', KNOTS[0])).toBe(true);
        expect(isSafe('flood', { x: 59, z: -152 })).toBe(false);
        expect(isSafe('wind', { x: 59, z: -158 })).toBe(true);
        expect(isSafe('wind', { x: 59, z: -148 })).toBe(false);
    });
    it('costs a shield in the wrong place, and says the same again, with more time', () => {
        for (const [i, spot] of WRONG.entries()) {
            localStorage.clear();
            const me = begin({ step: i });
            ready(me);
            expect(me.run.hidesMeaning(dangers[i].line)).toBe(true);
            dodge(me, spot);
            expect(me.note?.text).toEqual(dangers[i].no);
            expect(me.run.game).toMatchObject({
                step: i,
                shields: SHIELDS - 1,
            });
            dodge(me, SAFE[i]);
            expect(me.note?.text).toEqual(dangers[i].why);
            expect(me.run.game.shields).toBe(SHIELDS - 1);
        }
    });
});

describe('round 2', () => {
    it('takes a shield for a wrong sentence, and lets you climb on', () => {
        const me = begin({ round: 2 });
        ready(me);
        me.until(() => me.asking);
        expect(me.say(['If', 'I am lighter']).right).toBe(false);
        expect(me.said(said.dream.en)).toBe(true);
        expect(me.run.game).toMatchObject({ step: 0, shields: 2 });
        me.wait(2, onBright(me));
        me.say(climbs[0].also![0]);
        me.until(
            () => me.asking?.id === 'tail',
            () => onBright(me),
        );
        // Up there, and not on the ground
        me.wait(1.5);
        expect(me.run.you.y).toBeGreaterThan(1.8);
    });
    it('drops nuts on the dark tiles only', () => {
        const me = begin({ round: 2 });
        ready(me);
        me.wait(40);
        expect(me.run.game.shields).toBeLessThan(SHIELDS);
        localStorage.clear();
        const other = begin({ round: 2 });
        ready(other);
        for (let i = 0; i < 1200; i++) other.step(onBright(other));
        expect(other.run.game.shields).toBe(SHIELDS);
        for (const level of [0, 1, 2])
            for (const tile of [0, 1, 2])
                expect(tileOf(level, tileAt(level, tile).x)).toBe(tile);
    });
    it('drops none for who plays without a limit', () => {
        const me = begin({ round: 2 });
        me.run.timed(false);
        ready(me);
        me.wait(40);
        expect(me.run.game.shields).toBe(SHIELDS);
    });
});

describe('leaves after a mistake', () => {
    it('miss who hides at a root', () => {
        const me = begin({ round: 3 });
        ready(me);
        me.until(() => me.asking);
        me.say(['I wish', 'I have']);
        expect(me.run.phase).toBe('storm');
        hide(me);
        expect(me.run.game.shields).toBe(SHIELDS);
        me.answer(regret);
    });
    it('hit who stands there, in both halves of round 3 and in round 4', () => {
        const me = begin({ round: 3, step: 1 });
        ready(me);
        for (const wrong of [0, 2]) {
            me.until(() => me.run.phase === 'ask');
            me.run.understand(wrong);
            expect(me.note?.text).toEqual(heard.no);
            me.until(() => me.run.phase !== 'storm');
        }
        expect(me.run.game.shields).toBe(SHIELDS - 2);
        localStorage.clear();
        const other = begin({ round: 4, topic: 'school' });
        ready(other);
        for (let step = 0; step < 5; step++) {
            other.until(() => other.run.phase === 'ask');
            const { at, why } = partOf('school', step);
            other.run.speak(1 - at);
            expect(other.note).toMatchObject({ right: false, text: why });
            expect(other.run.game.step).toBe(step);
            hide(other);
            tell(other);
        }
        expect(other.run.game.shields).toBe(SHIELDS);
    });
});

describe('without a shield', () => {
    it.each([1, 2, 3, 4] as const)(
        'you practise, and begin round %i again',
        (round) => {
            const all = drills(round);
            expect(all).toHaveLength(3);
            for (const drill of all) {
                expect(drill.why.length).toBeGreaterThan(10);
                if (drill.kind === 'choose')
                    for (const i of drill.right)
                        expect(drill.options[i]).toBeDefined();
                else {
                    expect(drill.orders).not.toContainEqual(drill.pieces);
                    expect(drill.pieces.toSorted()).toEqual(
                        drill.orders[0].toSorted(),
                    );
                }
            }
            const me = begin({ round, lost: true, shields: 0 });
            expect(me.run.phase).toBe('drill');
            me.run.practised();
            expect(me.run.game).toMatchObject({
                round,
                shields: SHIELDS,
                lost: false,
            });
            expect(me.run.phase).toBe('rules');
        },
    );
    it('comes after three hits, and keeps what is done', () => {
        const me = begin({ step: 2 });
        ready(me);
        for (let i = 0; i < 3; i++) dodge(me, WRONG[2]);
        expect(me.said(said.later.en)).toBe(true);
        me.until(() => me.run.phase === 'drill');
        expect(me.run.game).toMatchObject({ round: 1, step: 2, lost: true });
        me.reload();
        expect(me.run.phase).toBe('drill');
        me.run.practised();
        ready(me);
        dodge(me, SAFE[2]);
        me.until(() => me.run.game.round === 2);
    });
});

it('can be skipped once the flower opens', () => {
    const me = begin({ round: 4, step: 5, topic: 'trip', open: true });
    me.until(() => me.run.act);
    me.run.skip();
    expect(me.run.done).toBe(true);
});

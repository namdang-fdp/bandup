import type { Input } from '@/features/town/engine/player';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import { lookAt, stand } from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, within } from '../../../../street/logic/spot';
import { createAsker } from '../../place/ask';
import {
    between,
    bodyOf,
    faceTo,
    folk,
    type Folk,
    type FolkId,
    type WithFolk,
} from '../../place/folk';
import { funTargets } from '../../place/fun';
import type { ThingId } from '../../place/models';
import { createNotes } from '../../place/notes';
import { doorOf, roomArea, TERRACES } from '../../place/spots';
import {
    aside,
    goes,
    lies,
    map,
    people,
    strange,
    TANK_AT,
    WET,
} from '../data/map';
import {
    asked,
    asks,
    habitsOf,
    itemOf,
    items,
    looks,
    names,
    notMine,
    said,
    type AskId,
    type LookId,
    type Owner,
} from '../data/talk';
import {
    climb,
    hasLooked,
    isFree,
    isHome,
    isNew,
    needsAsk,
    RAIN,
    store,
    type Saved,
} from '../logic/game';

export type Event =
    | StreetEvent
    /** The panels have to draw again. */
    | { type: 'hud' }
    | { type: 'asked'; id: AskId }
    | { type: 'answered'; id: AskId; right: boolean }
    | { type: 'took'; id: ThingId }
    | { type: 'placed'; id: ThingId; right: boolean }
    | { type: 'fun'; id: string }
    | { type: 'held' }
    | { type: 'found' };

type Near = Target & {
    kind: 'look' | 'folk' | 'item' | 'spot' | 'cover' | 'fun';
    id: string;
};
/** Seconds after the first answer until it rains, and that it takes to cover something. */
const WAIT = 9;
const COVERING = 3;

const upper = (text: Text): Text => ({
    en: text.en.charAt(0).toUpperCase() + text.en.slice(1),
    vi: text.vi.charAt(0).toUpperCase() + text.vi.slice(1),
});

export function createRun(game: Saved, emit: (event: Event) => void) {
    const asker = createAsker(asks, game.missed);
    const notes = createNotes(() => emit({ type: 'hud' }));
    const folks = {} as Record<FolkId, Folk>;
    for (const [id, { seat, ...at }] of Object.entries(people) as [
        FolkId,
        (typeof people)[FolkId],
    ][])
        folks[id] = folk(at, at.y, 'stand', seat);
    if (game.asked.includes('chair'))
        Object.assign(folks.binh, aside, { seat: undefined });
    /** The one you talk to, and the one whose question is open. */
    let partner: FolkId | undefined;
    let held = 0;
    let waits = game.rain === undefined && game.asked.length ? 1 : 0;
    let covering = 0;
    /** Metres of keys while a question is open: then you want to go. */
    let leaves = 0;
    /** A thing slides off a wrong spot. */
    let slip: { id: ThingId; spot: number; left: number } | undefined;
    /** How often somebody shook their head at the thing you carry. */
    let refused = 0;
    const turnOf: Partial<Record<FolkId, number>> = {};
    let ending = game.end === 'done' ? 99 : 0;
    /** The sun comes out at the end: how much of the rain is left. */
    let clears = game.end === 'no' ? 1 : 0;
    let shakes: { who: FolkId; left: number } | undefined;
    let alarm = 1;
    const say = (lines: readonly Line[]) => emit({ type: 'say', lines });

    const isOut = ({ x, z }: { x: number; z: number }) =>
        !map.rooms.some(({ area }) => within(area, { x, z }));
    const rainAt = () => game.rain ?? RAIN.from;
    const rains = (spot: { x: number; z: number }) =>
        game.rain !== undefined &&
        clears > 0 &&
        spot.x < rainAt() &&
        isOut(spot);

    /** Who still uses something that was not asked about. */
    const opens = (who: FolkId) =>
        hasLooked(game)
            ? (Object.keys(asked) as AskId[]).find(
                  (id) => asked[id] === who && !game.asked.includes(id),
              )
            : undefined;
    const ownerOf = (id: ThingId): Owner => itemOf(id).owner;
    const isTold = (id: ThingId) => game.told.includes(id);

    function* targets(): Generator<Near> {
        if (!hasLooked(game)) {
            for (const { id } of looks)
                if (!game.looked.includes(id))
                    yield {
                        kind: 'look',
                        id,
                        ...strange[id],
                        over: 0.6,
                        word: { en: 'Look', vi: 'Xem' },
                        tells: true,
                    };
            return;
        }
        if (game.end !== 'no') return;
        const { carry } = game;
        for (const { id, name } of items) {
            const wet = game.cover[id] === 'wet';
            const at = carry === id ? walk.you : lies[id];
            if (wet && (carry === id || isFree(game, id)))
                yield {
                    kind: 'cover',
                    id,
                    x: at.x,
                    y: at.y,
                    z: at.z,
                    over: carry === id ? 1.5 : 0.8,
                    word: {
                        en: `Cover ${name.en}`,
                        vi: `Giữ để che bạt cho ${name.vi}`,
                    },
                    tells: true,
                    hold: { part: () => covering / COVERING },
                };
            else if (!carry && isFree(game, id))
                yield {
                    kind: 'item',
                    id,
                    ...at,
                    over: 0.7,
                    word: { en: `Carry ${name.en}`, vi: `Bê ${name.vi}` },
                    tells: true,
                };
        }
        if (carry && game.cover[carry] === 'wet') return;
        if (
            carry &&
            isTold(carry) &&
            within(roomArea(goes[carry].house), walk.you)
        )
            for (const [i, spot] of goes[carry].spots.entries())
                yield {
                    kind: 'spot',
                    id: String(i),
                    x: spot.reach?.x ?? spot.x,
                    y: spot.y,
                    z: spot.reach?.z ?? spot.z,
                    over: 0.5,
                    word: { en: 'Put it here', vi: 'Đặt ở đây' },
                    tells: true,
                };
        for (const who of Object.keys(people) as FolkId[]) {
            const open = opens(who);
            if (who === 'binh' && (carry || !open)) continue;
            const { x, y, z } = folks[who];
            const name = names[who];
            yield {
                kind: 'folk',
                id: who,
                x,
                y,
                z,
                over: 1.55,
                tells: true,
                word: carry
                    ? isTold(carry) && ownerOf(carry) === who
                        ? {
                              en: `Hear it again from ${name.en}`,
                              vi: `Nghe ${name.vi} dặn lại`,
                          }
                        : {
                              en: `Ask ${name.en} about it`,
                              vi: `Hỏi ${name.vi} xem có phải chủ không`,
                          }
                    : {
                          en: `Talk to ${name.en}`,
                          vi: `Nói chuyện với ${name.vi}`,
                      },
            };
        }
        if (!carry) for (const each of funTargets()) yield each as Near;
    }

    function face(who: FolkId) {
        partner = who;
        faceTo(walk.you, folks[who]);
    }
    function look(id: LookId) {
        game.looked.push(id);
        notes.show({
            kind: 'note',
            text: looks.find((each) => each.id === id)!.text,
        });
        emit({ type: 'mission' });
        if (!hasLooked(game)) return;
        say([said.guitar]);
        emit({ type: 'effect', name: 'strum', at: folks.sau });
    }
    function offer(who: Exclude<Owner, 'bu'>, id: ThingId) {
        const item = itemOf(id);
        face(who);
        if (item.owner === who) {
            const again = isTold(id);
            if (!again) {
                game.told.push(id);
                refused = 0;
                notes.show({
                    kind: 'right',
                    head: {
                        en: `It is ${names[who].en}'s`,
                        vi: `Đúng chủ rồi`,
                    },
                    quote: item.habit!.en,
                    text: item.because,
                });
                emit({ type: 'effect', name: 'ding', at: folks[who] });
            }
            say(again || !item.habit ? [item.place] : [item.habit, item.place]);
        } else {
            refused++;
            shakes = { who, left: 1.6 };
            const habits = habitsOf(who);
            const turn = (turnOf[who] = (turnOf[who] ?? -1) + 1);
            say([notMine[who], habits[turn % habits.length]]);
            notes.show({
                kind: 'wrong',
                head: {
                    en: `Not ${names[who].en}'s`,
                    vi: `Không phải của ${names[who].vi}`,
                },
                text: {
                    en: 'But listen to what they do every day: it tells you what is theirs.',
                    vi: `nhưng hãy nghe câu sau: việc ${names[who].vi} làm đều đều cho biết món nào mới là của ${names[who].vi}.`,
                },
            });
        }
        emit({ type: 'mission' });
    }
    function put(spot: number) {
        const id = game.carry!;
        const item = itemOf(id);
        const right = spot === 0;
        emit({ type: 'placed', id, right });
        if (right) {
            game.carry = undefined;
            game.placed.push(id);
            notes.show({
                kind: 'right',
                quote: item.place.en,
                text: {
                    en: item.there.en,
                    vi: `${item.place.vi} ${item.there.vi}`,
                },
            });
            if (isHome(game)) {
                game.end = 'call';
                say([said.home]);
            }
            emit({ type: 'mission' });
            return;
        }
        slip = { id, spot, left: 0.9 };
        notes.show({ kind: 'wrong', text: item.not[spot - 1] });
        say([item.place]);
    }
    function act(near: Near) {
        switch (near.kind) {
            case 'look':
                return look(near.id as LookId);
            case 'item':
                game.carry = near.id as ThingId;
                refused = 0;
                notes.hide();
                emit({ type: 'took', id: game.carry });
                emit({ type: 'mission' });
                return;
            case 'spot':
                return put(Number(near.id));
            case 'fun':
                return emit({ type: 'fun', id: near.id });
            case 'folk': {
                const who = near.id as FolkId;
                if (game.carry)
                    return offer(who as Exclude<Owner, 'bu'>, game.carry);
                const open = opens(who);
                face(who);
                if (open) {
                    asker.open(open, !game.asked.length);
                    leaves = 0;
                    notes.hide();
                    emit({ type: 'asked', id: open });
                    emit({ type: 'hud' });
                    return;
                }
                const habits = habitsOf(who);
                const turn = (turnOf[who] = (turnOf[who] ?? -1) + 1);
                if (habits.length) say([habits[turn % habits.length]]);
            }
        }
    }
    const walk = createWalker<Near>(map, emit, {
        at: map.place.spawn,
        solids: () => Object.values(folks).map((each) => bodyOf(each)),
        targets,
        act,
    });
    if (game.looked.length && game.end !== 'done') walk.put(doorOf(5), 0);

    function answer(pieces: readonly string[]) {
        const own = asker.now!;
        const result = asker.say(pieces);
        const { right, line, because, first } = result;
        emit({ type: 'answered', id: own.id, right });
        notes.show({
            kind: right
                ? 'right'
                : own.near?.some(({ says }) => says === result.said)
                  ? 'near'
                  : 'wrong',
            quote: result.said,
            text: because,
        });
        if (right) {
            const isFirst = !game.asked.length;
            game.asked.push(own.id);
            asker.close();
            const lines = [line];
            if (isFirst) {
                lines.push(said.who);
                waits = WAIT;
            } else if (first && game.rain !== undefined) {
                // Somebody holds a cover over the road
                if (!held) emit({ type: 'held' });
                held = RAIN.hold;
                lines.push(said.neighbour);
            }
            if (own.id === 'chair')
                Object.assign(folks.binh, aside, { seat: undefined });
            say(lines);
            emit({ type: 'mission' });
        } else say([line]);
        emit({ type: 'hud' });
        return { ...result, page: own.page };
    }

    /** The rain, and what it does to things that stand outside. */
    function pour(dt: number) {
        if (waits > 0 && !asker.now) {
            waits -= dt;
            if (waits <= 0) {
                game.rain = RAIN.from + 2;
                say([said.rain, said.cover]);
                emit({ type: 'effect', name: 'thunder', at: walk.you });
                emit({ type: 'hud' });
            }
        }
        if (game.rain === undefined) return;
        if (game.end !== 'no') {
            // The last roof gets wet too, and then the sun comes out.
            game.rain = Math.min(RAIN.to, game.rain + dt * 12);
            if (game.rain >= RAIN.to) clears = Math.max(0, clears - dt * 0.35);
            return;
        }
        const was = held;
        held = Math.max(0, held - dt);
        if (was && !held) emit({ type: 'hud' });
        // It waits while you think about a sentence without a limit.
        if (!asker.now || asker.limit)
            game.rain = climb(game.rain, dt, held > 0, asker.timed);
        for (const { id } of items) {
            if (game.cover[id] || game.placed.includes(id)) continue;
            const carried = game.carry === id;
            if (!carried && !isFree(game, id)) continue;
            if (!rains(carried ? walk.you : lies[id])) continue;
            game.cover[id] = 'wet';
            emit({ type: 'effect', name: 'splash', at: walk.you });
            emit({ type: 'hud' });
        }
    }

    const isWetNow = () => !!game.carry && game.cover[game.carry] === 'wet';
    const run = {
        walk,
        game,
        folks: folks as WithFolk['folks'],
        asker: asker as unknown as ReturnType<typeof createAsker>,
        notes,
        answer,
        get held() {
            return held > 0;
        },
        get rain() {
            return game.rain === undefined || clears <= 0
                ? undefined
                : game.rain;
        },
        /** Where the thing in Bu's paws slides to, or undefined. */
        get slip() {
            return slip;
        },
        isOut,
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            notes.step(time);
            if (asker.now && asker.step(time)) {
                notes.show({
                    kind: 'note',
                    head: { en: 'Time is up', vi: 'Hết giờ' },
                    text: {
                        en: 'No harm done. Take all the time you need now.',
                        vi: 'không sao cả. Giờ cứ ghép thong thả, không tính giờ nữa.',
                    },
                });
                emit({ type: 'hud' });
            }
            pour(time);
            if (slip && (slip.left -= time) <= 0) slip = undefined;
            if (shakes && (shakes.left -= time) <= 0) shakes = undefined;

            const moves = keys.x !== 0 || keys.z !== 0;
            const ends = game.end === 'fish' && ending > 0;
            if (asker.now) {
                leaves = moves ? leaves + time : 0;
                if (leaves > 0.45) {
                    asker.close();
                    emit({ type: 'hud' });
                }
                walk.step({ ...keys, x: 0, z: 0, jump: false, use: false }, dt);
            } else if (ends || ending > 50)
                walk.step(
                    { x: 0, z: 0, run: false, jump: false, use: false },
                    dt,
                );
            else
                walk.step(
                    slip ? { ...keys, x: 0, z: 0, use: false } : keys,
                    dt,
                    isWetNow() ? 0.5 : 1,
                );
            walk.look();

            const near = walk.near as Near | undefined;
            if (near?.kind === 'cover' && keys.hold) {
                covering += time;
                if (covering >= COVERING) {
                    covering = 0;
                    game.cover[near.id as ThingId] = 'covered';
                    emit({ type: 'effect', name: 'cloth', at: walk.you });
                    notes.show({
                        kind: 'note',
                        head: { en: 'Covered', vi: 'Che xong' },
                        text: {
                            en: 'It stays dry now, all the way home.',
                            vi: 'giờ món này không ướt nữa, cứ bê đi trong mưa cũng được.',
                        },
                    });
                    emit({ type: 'mission' });
                    walk.look();
                }
            } else covering = Math.max(0, covering - time * 2);

            const { you } = walk;
            // At home Bu remembers by itself where the chair stood.
            if (
                game.carry === 'chair' &&
                !isTold('chair') &&
                within(roomArea(5), you)
            ) {
                game.told.push('chair');
                say([itemOf('chair').place]);
                emit({ type: 'mission' });
            }
            if (
                game.end === 'call' &&
                away(you, folks.linh) < 3.2 &&
                Math.abs(you.y - TERRACES[7].h) < 0.5
            ) {
                game.end = 'fish';
                face('linh');
                notes.hide();
                say([said.fish]);
                emit({ type: 'mission' });
            }
            if (game.end === 'fish' && !ending && within(roomArea(5), you)) {
                ending = 0.01;
                faceTo(you, TANK_AT);
                emit({ type: 'found' });
            }
            if (ending > 0 && game.end === 'fish') {
                ending += time;
                if (ending > 5.5) {
                    game.end = 'done';
                    emit({ type: 'mission' });
                }
            }

            // People
            for (const [id, own] of Object.entries(folks) as [FolkId, Folk][]) {
                const asks_ = opens(id);
                own.act =
                    shakes?.who === id
                        ? 'shake'
                        : id === 'sau' && asks_
                          ? 'guitar'
                          : id === 'minh' && asks_ === 'pot'
                            ? 'stir'
                            : id === 'linh' && asks_
                              ? 'ears'
                              : id === 'sau' && held > 0
                                ? 'cover'
                                : 'stand';
                if (away(you, own) < 4 && Math.abs(you.y - own.y) < 1)
                    lookAt(own, you, dt);
                else stand(own, dt);
            }
            alarm -= time;
            if (alarm <= 0) {
                alarm = 2.6;
                if (opens('linh') && away(you, folks.linh) < 9)
                    emit({ type: 'effect', name: 'alarm', at: folks.linh });
                else if (opens('sau') && away(you, folks.sau) < 9 && !asker.now)
                    emit({ type: 'effect', name: 'strum', at: folks.sau });
            }
        },
        get goal(): Text {
            const n = game.placed.length;
            if (!hasLooked(game))
                return {
                    en: `See what is strange in Bu's house · ${game.looked.length}/${looks.length}`,
                    vi: `Xem trong nhà Bu có gì lạ · ${game.looked.length}/${looks.length}`,
                };
            if (game.end === 'call')
                return {
                    en: 'Linh is calling! Go up to number 7',
                    vi: 'Linh gọi kìa! Lên số 7 xem chuyện gì',
                };
            if (game.end !== 'no')
                return {
                    en: "The fish! Run to Bu's house, number 5",
                    vi: 'Cá! Chạy về nhà Bu, số 5',
                };
            const { carry } = game;
            if (asker.now)
                return {
                    en: 'Put the question together',
                    vi: 'Ghép câu để hỏi',
                };
            if (isWetNow())
                return {
                    en: `Hold E to cover ${itemOf(carry!).name.en}`,
                    vi: `Mưa rồi! Giữ E để che bạt cho ${itemOf(carry!).name.vi}`,
                };
            if (carry && isTold(carry)) {
                const { house } = goes[carry];
                if (carry === 'chair')
                    return {
                        en: 'Put the chair where Bu always sits',
                        vi: 'Đặt ghế đúng chỗ Bu luôn ngồi',
                    };
                return within(roomArea(house), walk.you)
                    ? {
                          en: `Put ${itemOf(carry).name.en} where you were told · E near somebody: hear it again`,
                          vi: `Đặt ${itemOf(carry).name.vi} đúng chỗ vừa nghe dặn`,
                      }
                    : {
                          en: `Into number ${house} with ${itemOf(carry).name.en}`,
                          vi: `Mang ${itemOf(carry).name.vi} vào nhà số ${house}, đặt đúng chỗ vừa nghe dặn`,
                      };
            }
            if (carry === 'chair')
                return {
                    en: "Carry the chair to Bu's house, number 5",
                    vi: 'Mang ghế về nhà Bu, số 5',
                };
            if (carry)
                return {
                    en: `Whose is ${itemOf(carry).name.en}? Ask from house to house · ${n}/6`,
                    vi: `${upper(itemOf(carry).name).vi} của ai? Mang tới từng nhà hỏi · ${n}/6`,
                };
            return {
                en: `Find the owner of every thing · ${n}/6`,
                vi: `Tìm chủ của từng món · ${n}/6`,
            };
        },
        get quest(): Text {
            if (!hasLooked(game))
                return {
                    en: 'Everybody got the wrong things',
                    vi: 'Cả xóm bị giao nhầm đồ',
                };
            if (game.end !== 'no')
                return {
                    en: 'Six things are home',
                    vi: 'Sáu món đã về đúng nhà',
                };
            if (game.carry && isTold(game.carry))
                return {
                    en: 'The owner said where it goes',
                    vi: 'Chủ món đồ đã dặn chỗ đặt',
                };
            return {
                en: 'Who uses it now is not the owner',
                vi: 'Người đang dùng chưa chắc là chủ',
            };
        },
        get mark(): Point | undefined {
            if (!hasLooked(game)) {
                const next = looks.find(({ id }) => !game.looked.includes(id))!;
                const at = strange[next.id];
                return { ...at, y: at.y + 0.6 };
            }
            const over = (who: FolkId) => ({
                x: folks[who].x,
                y: folks[who].y + 1.75,
                z: folks[who].z,
            });
            if (game.end === 'call') return over('linh');
            const home = (id: 1 | 3 | 5 | 7) => {
                const at = doorOf(id);
                return within(roomArea(id), walk.you)
                    ? undefined
                    : { ...at, y: at.y + 1.9 };
            };
            if (game.end !== 'no') return home(5);
            const { carry } = game;
            if (carry) {
                if (isWetNow()) return undefined;
                if (isTold(carry) || carry === 'chair')
                    return home(goes[carry].house);
                // After two wrong houses the right one is shown.
                return refused >= 2
                    ? over(ownerOf(carry) as FolkId)
                    : undefined;
            }
            const lying =
                items.find(({ id }) => isFree(game, id) && needsAsk(id)) ??
                items.find(
                    ({ id }) =>
                        isFree(game, id) &&
                        Object.keys(asked).length === game.asked.length,
                );
            if (lying) return { ...lies[lying.id], y: lies[lying.id].y + 1 };
            const next = (Object.keys(asked) as AskId[]).find(
                (id) => !game.asked.includes(id),
            );
            return next && over(asked[next]);
        },
        get busy() {
            return !!asker.now || ending > 0;
        },
        get done() {
            return game.end === 'done';
        },
        get isNew() {
            return isNew(game);
        },
        get shot() {
            if (ending > 0 && game.end !== 'no')
                return {
                    still: {
                        at: {
                            ...TANK_AT,
                            x: TANK_AT.x + 0.95,
                            y: TANK_AT.y + 0.3,
                        },
                        from: {
                            x: TANK_AT.x + 1.35,
                            y: TANK_AT.y + 1.5,
                            z: TANK_AT.z + 3.3,
                        },
                    },
                };
            if (asker.now && partner)
                return {
                    still: between(
                        walk.you,
                        folks[partner],
                        1,
                        isOut(walk.you) ? 0.75 : -0.35,
                    ),
                };
            return undefined;
        },
        get sky() {
            return rains(walk.you) ? { mood: WET } : undefined;
        },
        tune: 'morning',
        timed: (on: boolean) => asker.time(on),
        nudge: () => {
            if (!hasLooked(game)) return said.start;
            if (game.end !== 'no') return undefined;
            return said.who;
        },
        /** What only the right house makes clear. */
        hidesMeaning: ({ en }: Line) =>
            items.some(
                ({ id, habit, place }) =>
                    (habit?.en === en && !isTold(id)) ||
                    (place.en === en && !game.placed.includes(id)),
            ),
        things: () =>
            walk.near
                ? [
                      {
                          ...walk.near,
                          y: walk.near.y + (walk.near.over ?? 0),
                          size: 0.9,
                      },
                  ]
                : [],
        save: () => store.save(game),
        probe: (): object => ({
            game,
            asking: asker.now?.id,
            mark: run.mark,
            reason: notes.now?.text.vi,
            goal: run.goal.vi,
            held,
        }),
    } satisfies Run & Record<string, unknown>;
    return run;
}
export type HillRun = ReturnType<typeof createRun>;

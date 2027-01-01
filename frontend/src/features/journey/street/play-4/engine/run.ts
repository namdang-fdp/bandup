/** Everything that moves in the chapter, frame by frame. Knows nothing of drawing, sound or React. */
import type { Input } from '@/features/town/engine/player';
import { SUSPECTS, type Line, type Suspect } from '../../../data/types';
import type { Run, StreetEvent, Target } from '../../chapter';
import { inShop } from '../../data/street';
import { person, stand, turnTo, walkTo } from '../../engine/person';
import { createWalker } from '../../engine/walker';
import { count, limitOf, sentence, type Limit } from '../../logic/sentence';
import { angle, away, type Spot } from '../../logic/spot';
import {
    about,
    CALL,
    goals,
    KEYS,
    nudges,
    PAPER_AT,
    PARTS,
    questionOf,
    said,
    THINK,
    type QuestionId,
} from '../data/case';
import {
    AT_DOOR,
    map,
    NEXT_TO,
    resume,
    SCREEN_STAND,
    solids,
    things,
    TU,
    VENDOR,
} from '../data/map';
import { behind, DOOR, ENTRY, HIDES, STOPS, wayTo } from '../data/yard';
import * as listen from '../logic/call';
import * as rules from '../logic/case';
import { createNap } from '../logic/nap';
import { CAMERA_AT, minuteOf, wind, wound } from '../logic/tape';
import { blow, drift, hung, isHigh, type Bill } from '../logic/wind';
import { createScene } from './shadows';
import { SKIES } from './sky';

/** E shorter than this puts a paper down; longer, and the time goes on. */
const TAP = 0.22;
/** What a wrong paper costs: minutes back, in so many seconds. */
const SLIP = { minutes: 4, seconds: 0.8 };
/** The most it may take until the next question comes, whatever is said. */
const PATIENCE = 12;
/** Metres a second. */
const CALLER = { walk: 2.3, leaves: 2.6 };
/** The last picture: the back door, and two minutes to nine. */
const LAST = {
    from: { x: DOOR.x + 1.3, y: 2.1, z: 4.9 },
    at: { x: DOOR.x - 1.1, y: 2.3, z: DOOR.z },
};
/** You look at the shadow of somebody near the door, and at the parcel. */
const BY_DOOR: Spot = { x: -0.5, z: -1 };

type Near = Target &
    (
        | { kind: 'paper'; id: Suspect }
        | { kind: 'screen' }
        | { kind: 'gate' }
        | { kind: 'shadow'; id: Suspect }
    );

export type Event =
    | StreetEvent
    /** A paper goes into the notebook, and you read it. */
    | { type: 'paper'; id: Suspect }
    /** You are somewhere else now, or in another time. */
    | { type: 'cut'; to: 'past' | 'shadow' | 'now' | 'yard' | 'back' }
    /** What the tape says to a paper. */
    | { type: 'placed'; id: Suspect; result: 'fits' | 'breaks' | 'wrong' }
    /** The camera at Bu's door shows something. */
    | { type: 'camera' }
    | { type: 'note' }
    /** The time for an answer is over. */
    | { type: 'late' }
    /** The caller begins a line, or stops in the middle of it. */
    | { type: 'call'; line?: number }
    | { type: 'thunder' }
    | { type: 'meow' }
    | { type: 'over' };

export type CaseRun = ReturnType<typeof createRun>;

export function createRun(
    start: ReturnType<typeof rules.load>,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let game = start;
    const { culprit } = game;
    const questionNow = (id: QuestionId) => questionOf(culprit, id);

    /** Somebody says something. The game tells. */
    let talks = false;
    let timed = true;
    /** No flashes for somebody who asked for less motion. */
    let calm = false;
    let asking: QuestionId | undefined;
    let limit: Limit | undefined;
    /** Seconds until the next question, at most: usually when all is said. */
    let next: number | undefined;
    let over = game.segment === 'done';
    let told = { dark: false, high: false };

    /* On the street */
    const nap = createNap(random);
    let bill: Bill | undefined = game.papers.includes('hoa')
        ? undefined
        : hung();
    /** Turns the pages right now. */
    let reads = false;

    /* On the tape */
    let tape = wound(game.segment === 'past' ? 0 : CAMERA_AT);
    let picked: Suspect | undefined;
    let rewinds = false;
    /** Seconds that E is down. */
    let pressed: number | undefined;
    let slip: { to: number; left: number } | undefined;
    const scene = createScene(culprit);

    /* Behind the theatre */
    const caller = person(STOPS[game.part]);
    let watch = listen.arrives();
    /** Seconds he has seen you. */
    let watched = 0;
    /** How often he has asked at this place. */
    let asks = 0;
    let goesBack = false;
    let thunder = { next: 3, loud: 0, flash: 0 };

    function change(to: typeof game) {
        if (to === game) return;
        game = to;
        emit({ type: 'mission' });
    }
    const say = (lines: readonly Line[], from?: typeof VENDOR) =>
        emit({ type: 'say', lines, from });
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });

    const onTape = () =>
        game.segment === 'past' ||
        game.segment === 'think' ||
        (game.segment === 'gate' && next !== undefined);
    const left = () => SUSPECTS.filter((who) => !game.placed.includes(who));

    /* What E does */

    function* targets(): Generator<Near> {
        const { segment, papers } = game;
        if (segment === 'papers') {
            if (!papers.includes('tu'))
                yield {
                    kind: 'paper',
                    id: 'tu',
                    ...things.book,
                    word: {
                        en: 'Hold to turn the pages',
                        vi: 'Giữ để lật sổ',
                    },
                    tells: true,
                    hold: { part: () => nap.part, bad: () => nap.awake },
                };
            if (bill?.n === 0)
                yield {
                    kind: 'paper',
                    id: 'hoa',
                    ...things.bill,
                    word: 'take',
                };
            if (!papers.includes('nam'))
                yield {
                    kind: 'paper',
                    id: 'nam',
                    ...things.computer,
                    word: 'touch',
                };
            if (rules.foundAll(game))
                yield {
                    kind: 'screen',
                    ...things.screen,
                    word: { en: 'Turn it on', vi: 'Bật lên' },
                    tells: true,
                };
        }
        if (segment === 'past')
            for (const who of left()) {
                const at = scene.story(who, tape.time);
                if (at)
                    yield {
                        kind: 'shadow',
                        id: who,
                        x: at.x,
                        z: at.z,
                        y: 1.75,
                        word: { en: 'Put the paper here', vi: 'Đặt giấy' },
                        tells: true,
                    };
            }
        if (segment === 'gate' && !onTape())
            yield {
                kind: 'gate',
                ...things.gate,
                word: { en: 'Sneak in', vi: 'Lẻn vào' },
                tells: true,
            };
    }
    function act(near: Near) {
        if (near.kind === 'paper' && near.id === 'nam') {
            effect('blip');
            found('nam');
        } else if (near.kind === 'paper' && near.id === 'hoa' && bill) {
            bill = blow(bill);
            effect('rustle', near);
            say([said.bill], VENDOR);
        } else if (near.kind === 'screen') {
            change(rules.watchTape(game));
            tape = wound();
            picked = left()[0];
            emit({ type: 'cut', to: 'past' });
            say([said.past, said.act]);
        } else if (near.kind === 'gate') {
            change(rules.goBehind(game));
            walk.put(ENTRY, ENTRY.face);
            emit({ type: 'cut', to: 'yard' });
            say([said.hush]);
        }
    }
    function found(who: Suspect) {
        change(rules.find(game, who));
        emit({ type: 'paper', id: who });
        if (rules.foundAll(game)) say([said.all]);
        else if (who === 'hoa') say([said.got]);
    }

    /* Three papers */

    function search(holds: boolean, dt: number) {
        const at = walk.near?.kind === 'paper' && walk.near.id === 'tu';
        const { result, moved } = nap.step(holds && at, dt);
        reads = nap.reads;
        if (moved === 'stir') effect('snort', TU);
        if (result === 'page') effect('page');
        if (result === 'caught') {
            effect('jolt');
            say([said.who]);
        }
        if (result === 'done') found('tu');
    }
    function chaseBill(dt: number) {
        if (!bill) return;
        const { bill: to, result } = drift(bill, you, dt);
        bill = to;
        if (result === 'blown') {
            effect('rustle', bill.at);
            if (bill.n === 2) say([said.wind]);
        }
        if (result === 'landed' && isHigh(bill)) {
            walk.teach('Space');
            if (!told.high) say([said.up]);
            told = { ...told, high: true };
        }
        if (result !== 'caught') return;
        bill = undefined;
        effect('found');
        found('hoa');
    }
    function street(keys: Input & { hold?: boolean }, dt: number) {
        // Busy paws: Bu stays where it is.
        const input = reads ? { ...keys, x: 0, z: 0, jump: false } : keys;
        walk.step(input, dt);
        if (!game.papers.includes('tu')) search(!!keys.hold, dt);
        else reads = false;
        chaseBill(dt);
        if (!told.dark && inShop(you) && !game.papers.includes('nam')) {
            told = { ...told, dark: true };
            say([said.dark]);
        }
    }

    /* The tape */

    /** True in the one moment you let go of a short press. */
    function tapped(keys: Input & { hold?: boolean }, dt: number) {
        if (keys.use) pressed = 0;
        if (pressed === undefined) return false;
        if (keys.hold) {
            pressed += dt;
            return false;
        }
        const short = pressed <= TAP;
        pressed = undefined;
        return short;
    }
    function putDown() {
        const near = walk.near;
        if (near?.kind !== 'shadow' || !picked) return;
        const { game: to, result } = rules.place(
            game,
            picked,
            near.id,
            minuteOf(tape),
        );
        change(to);
        emit({ type: 'placed', id: near.id, result });
        if (result === 'wrong') {
            effect('static');
            slip = {
                to: Math.max(0, minuteOf(tape) - SLIP.minutes),
                left: SLIP.seconds,
            };
            say([to.lost % 2 ? said.noise : said.read]);
            return;
        }
        if (result === 'breaks') {
            effect('crack', near);
            scene.tear();
        } else effect('stamp', near);
        picked = left()[0];
        const line = result === 'breaks' ? said.breaks : said.fits;
        say(rules.placedAll(game) ? [line, said.look] : [line]);
    }
    function past(keys: Input & { hold?: boolean }, dt: number) {
        if (asking) return walk.wait(dt);
        walk.step({ ...keys, use: false }, dt);
        const before = minuteOf(tape);
        const tap = tapped(keys, dt);
        if (slip) {
            const k = Math.min(1, dt / slip.left);
            tape = wound(tape.time + (slip.to - tape.time) * k);
            slip.left -= dt;
            if (slip.left <= 0) {
                tape = wound(slip.to);
                slip = undefined;
            }
        } else {
            const on = pressed !== undefined && pressed > TAP;
            tape = wind(tape, rewinds ? -1 : on ? 1 : 0, dt);
            if (tap) putDown();
        }
        if (minuteOf(tape) !== before) effect('tick');
        const ready =
            rules.placedAll(game) &&
            tape.time === CAMERA_AT &&
            away(you, AT_DOOR) < AT_DOOR.reach;
        if (!ready) return;
        asking = 'camera';
        effect('static');
        emit({ type: 'camera' });
    }

    /** Next to somebody's shadow, at the minute of their paper, with the next thing to work out. */
    function think() {
        const id = rules.asked(game);
        if (!id || game.segment !== 'think') return leave();
        const who = about(culprit, id);
        scene.stage(id);
        tape = wound(id === 'two' ? CAMERA_AT : PAPER_AT[who](culprit));
        const spot = id === 'two' ? BY_DOOR : NEXT_TO[who];
        walk.put(spot, angle(spot, scene.focus(tape.time) ?? spot));
        ask(id);
        emit({ type: 'cut', to: 'shadow' });
        if (id === 'three') {
            emit({ type: 'note' });
            say([said.letter, said.twoClues]);
        }
    }
    /** Back to ten to nine, where you turned the camera on. */
    function leave() {
        walk.put(SCREEN_STAND, Math.PI);
        emit({ type: 'cut', to: 'now' });
        say([said.why, said.yard]);
    }

    function ask(id: QuestionId) {
        asking = id;
        limit = limitOf(questionNow(id), false, timed);
    }
    function wait(dt: number) {
        if (next !== undefined) {
            next -= dt;
            // All is said
            if (!talks || next <= 0) {
                next = undefined;
                if (game.segment === 'fill') ask(rules.asked(game)!);
                else if (!over) think();
            }
        }
        if (!asking || talks) return;
        const { limit: to, over: late } = count(limit, dt);
        limit = to;
        if (!late) return;
        emit({ type: 'late' });
        if (game.segment === 'fill') say([said.steps]);
        else {
            effect('static');
            say([said.slips]);
        }
    }

    /* The call */

    function heardYou(step: { run: boolean; wet: boolean }) {
        if (game.segment !== 'call' || next !== undefined) return;
        if (!listen.hearsYou(caller, you, step, thunder.loud > 0)) return;
        const to = listen.startle(watch);
        if (to === watch) return;
        if (watch.phase === 'talk') emit({ type: 'call' });
        watch = to;
        effect('notice', caller);
    }
    function storm(dt: number) {
        thunder.next -= dt;
        thunder.loud = Math.max(0, thunder.loud - dt);
        thunder.flash = Math.max(0, thunder.flash - dt);
        if (thunder.next > 0) return;
        const [least, most] = listen.TIMES.quiet;
        thunder = {
            loud: listen.TIMES.thunder,
            next: listen.TIMES.thunder + least + random() * (most - least),
            flash: 0.2,
        };
        emit({ type: 'thunder' });
    }
    function caught() {
        watched = 0;
        asks++;
        if (watch.phase === 'talk') emit({ type: 'call' });
        watch = { ...watch, phase: 'asks', left: listen.TIMES.asks };
        change({ ...game, seen: game.seen + 1 });
        effect('found');
        say([said.seen]);
    }
    function meow() {
        goesBack = asks > 1;
        watch = { ...watch, phase: 'eased', left: listen.TIMES.eased * 2 };
        emit({ type: 'meow' });
        say([said.meow, goesBack ? said.again : said.cat]);
    }
    /** He does not trust this corner: one place back, and that part again. */
    function goBack() {
        goesBack = false;
        asks = 0;
        change(rules.partBack(game));
        const { face, ...spot } = STOPS[game.part];
        Object.assign(caller, { ...spot, face });
        walk.put(game.part ? behind(game.part) : ENTRY, Math.PI / 2);
        watch = { ...listen.arrives(), phase: 'breath', left: 1.4 };
        emit({ type: 'cut', to: 'back' });
    }
    function endPart() {
        const to = rules.nextPart(game);
        if (to === game) {
            watch = { ...watch, left: 2.4 };
            say([said.repeat]);
            return;
        }
        asks = 0;
        change(to);
        if (to.segment === 'fill') {
            watch = { ...watch, phase: 'gone' };
            next = PATIENCE;
            say([said.gone]);
            return;
        }
        watch = listen.arrives();
        // A good moment to run
        thunder.next = Math.min(thunder.next, 0.7);
    }
    function moveCaller(dt: number) {
        const stop = STOPS[game.part];
        const { phase } = watch;
        if (phase === 'gone') {
            walkTo(caller, { x: DOOR.x, z: DOOR.z + 0.1 }, CALLER.leaves, dt);
            return true;
        }
        if (phase === 'walk') {
            const to = wayTo(game.part, caller);
            return walkTo(caller, to, CALLER.walk, dt) && to === stop;
        }
        const there = away(caller, stop) < 0.1;
        stand(caller, dt);
        const looks = phase === 'look' || phase === 'asks';
        // Over the shoulder, and a little to both sides
        const sweep = Math.sin(watch.left * 2.4) * 0.35;
        turnTo(
            caller,
            phase === 'asks'
                ? angle(caller, you)
                : looks
                  ? -Math.PI / 2 + sweep
                  : stop.face,
            looks ? 9 : 6,
            dt,
        );
        return there;
    }
    function spy(keys: Input & { hold?: boolean }, dt: number) {
        const frozen = watch.phase === 'asks' || watch.phase === 'eased';
        const still = { ...keys, x: 0, z: 0, jump: false, use: false };
        walk.step(frozen ? still : keys, dt);
        storm(dt);
        const there = moveCaller(dt);
        if (watch.phase === 'asks') {
            watch = { ...watch, left: watch.left - dt };
            if (watch.left <= 0 || keys.use) meow();
            return;
        }
        const before = watch;
        const { caller: to, event } = listen.tick(watch, game.part, there, dt);
        watch = to;
        if (before.phase === 'eased' && to.phase !== 'eased' && goesBack)
            return goBack();
        if (event === 'stir') effect('notice', caller);
        if (event === 'line')
            emit({ type: 'call', line: PARTS[game.part][to.line] });
        if (watch.phase === 'talk') {
            const line = PARTS[game.part][watch.line];
            const from = listen.wordsSaid(line, before.said);
            const until = listen.wordsSaid(line, watch.said);
            if (away(you, caller) < listen.HEAR)
                for (let word = from; word < until; word++)
                    game = rules.hear(game, line, word);
        }
        if (event === 'part') return endPart();
        watched = listen.sees(watch.phase, caller, you, HIDES)
            ? watched + dt
            : 0;
        if (watched >= listen.TIMES.seen) caught();
    }

    const walk = createWalker<Near>(
        map,
        (event) => {
            emit(event);
            if (event.type === 'step') heardYou(event);
            if (event.type === 'splash') heardYou({ run: false, wet: true });
        },
        {
            at: resume(game.segment, game.part),
            solids: () => [...solids],
            targets,
            act,
        },
    );
    const { you } = walk;
    if (game.segment === 'past') picked = left()[0];
    if (game.segment === 'think' || game.segment === 'fill') next = 0;
    if (game.segment === 'call' && game.part) {
        watch = { ...listen.arrives(), phase: 'breath', left: 2 };
        you.face = Math.PI / 2;
    }
    if (game.segment === 'fill') watch = { ...watch, phase: 'gone' };

    return {
        walk,
        you,
        culprit,
        scene,
        caller,
        get game() {
            return game;
        },
        get tape() {
            return tape;
        },
        get onTape() {
            return onTape();
        },
        get bill() {
            return bill;
        },
        /** Mr. Tu in his booth, tonight. */
        get nap() {
            return nap.phase;
        },
        get watch() {
            return watch;
        },
        get thunder() {
            return thunder.loud > 0;
        },
        get asking() {
            return asking;
        },
        get limit() {
            return limit;
        },
        /** The paper in your paws, on the tape. */
        get picked() {
            return game.segment === 'past' ? picked : undefined;
        },
        pick(who: Suspect) {
            if (left().includes(who)) picked = who;
        },
        rewind(on: boolean) {
            rewinds = on;
        },
        calm(on: boolean) {
            calm = on;
        },
        timed(on: boolean) {
            timed = on;
            if (!on) limit = undefined;
        },
        talks(on: boolean) {
            talks = on;
        },
        /** Bu says it. Returns whether it is right. */
        answer(pieces: readonly string[]) {
            const id = asking!;
            const question = questionNow(id);
            const result = rules.answer(game, id, pieces);
            const { right, reply } = result;
            const line: Line = {
                who: 'bu',
                en: (right && question.full?.en) || sentence(question, pieces),
                vi: right ? question.meaning : '',
            };
            change(result.game);
            if (!right) {
                scene.wrong(id, reply);
                // Once more, from the phone
                const key =
                    KEYS[
                        ['nine', 'theatre', 'door', 'candles', 'tell'].indexOf(
                            id,
                        )
                    ];
                say([line, reply, ...(key ? [CALL[key.line]] : [])]);
                return result;
            }
            asking = undefined;
            limit = undefined;
            scene.right(id);
            if (id === 'tell') {
                over = true;
                emit({ type: 'over' });
                say([line, reply]);
            } else if (game.segment === 'fill') {
                say([line]);
                ask(rules.asked(game)!);
            } else {
                next = PATIENCE;
                say([line, reply]);
            }
            return result;
        },
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            const { segment } = game;
            if (segment !== 'done') game = { ...game, time: game.time + time };
            wait(time);
            scene.step(time);
            if (segment === 'past') past(keys, time);
            else if (segment === 'think' || segment === 'fill' || onTape())
                walk.wait(time);
            else if (segment === 'call') spy(keys, time);
            else street(keys, time);
            if (segment === 'fill') moveCaller(time);
            walk.look();
        },

        // What the street reads
        get goal() {
            if (bill && bill.n > 0 && game.segment === 'papers')
                return goals.bill;
            if (asking === 'camera') return goals.camera;
            const goal =
                onTape() && game.segment === 'gate'
                    ? 'think'
                    : rules.goalOf(game);
            return goal && goals[goal];
        },
        get busy() {
            return (
                !!asking ||
                next !== undefined ||
                (game.segment === 'call' && watch.phase === 'asks')
            );
        },
        get done() {
            return game.segment === 'done';
        },
        get isNew() {
            return game.segment === 'papers' && !game.papers.length;
        },
        get shot(): Run['shot'] {
            if (over) return { still: LAST };
            const thinks = THINK.some((id) => id === asking);
            if (thinks || (onTape() && next !== undefined))
                return { talk: scene.focus(tape.time) };
            return {
                zoom: inShop(you) ? 0.8 : game.segment === 'call' ? 1.1 : 1,
            };
        },
        get pose() {
            const shows =
                (THINK.some((id) => id === asking) && scene.focus(tape.time)) ||
                undefined;
            return { shows, digs: reads };
        },
        get sky() {
            if (onTape())
                return tape.way === 1 && !slip ? SKIES.runs : SKIES.still;
            if (['call', 'fill', 'done'].includes(game.segment))
                return thunder.flash > 0 && !calm ? SKIES.flash : SKIES.yard;
            return inShop(you) ? SKIES.dark : undefined;
        },
        get tune() {
            if (onTape()) return 'tape';
            return game.segment === 'call' ? 'sneak' : undefined;
        },
        nudge() {
            const { segment, papers } = game;
            if (segment === 'papers') {
                if (rules.foundAll(game)) return nudges.tape;
                if (bill && bill.n > 0) return said.up;
                return papers.includes('tu') ? nudges.papers : nudges.book;
            }
            if (segment === 'past')
                return rules.placedAll(game) ? nudges.door : nudges.past;
            if (segment === 'gate') return nudges.gate;
            return nudges.call;
        },
        /** What the caller says stays English until you have worked it out. */
        hidesMeaning: (line: Line) => CALL.includes(line),
        save: () => rules.store.save(game),
        probe: () => ({
            game,
            asking,
            limit,
            tape: tape.time,
            picked,
            bill,
            nap: nap.phase,
            book: nap.part,
            caller: [caller.x, caller.z],
            watch,
            watched,
            thunder: thunder.loud > 0,
            talks,
            next,
        }),
    };
}

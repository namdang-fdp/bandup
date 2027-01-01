/** Everything that moves in chapter 1, frame by frame. Knows nothing of drawing, sound or React. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line, Text } from '../../../data/types';
import type { StreetEvent, Target } from '../../chapter';
import { VIEW } from '../../engine/view';
import { createWalker } from '../../engine/walker';
import { sentence, type Limit } from '../../logic/sentence';
import { angle, away, wrap, type Spot } from '../../logic/spot';
import {
    guides,
    map,
    PARCEL,
    PHOTO,
    resume,
    stacks,
    stands,
    THEATRE,
    zones,
    type BinId,
    type Zone,
} from '../data/map';
import { nudges, said, stepOf, type Guide, type StepId } from '../data/talk';
import { wrongOf, type Slip } from '../logic/chat';
import * as finder from '../logic/finder';
import * as rules from '../logic/game';
import * as air from '../logic/signal';

/** Seconds from the last answer to the lightning, and from there to the call of a neighbour. */
const STRIKE = { after: 2.6, call: 1.5, told: 4.2 };
/** The flash: two short lights with a dark moment between them. */
const FLASH = [0, 0.12, 0.2, 0.34];
const WHITE: MoodLight = {
    sky: '#b9b4f0',
    ambient: '#e6e2ff',
    ambientPower: 1.05,
    sun: '#ffffff',
    sunPower: 0.9,
    sunAt: [10, 16, 12],
    lamp: 1,
    stars: 0,
    paint: '#ffffff',
};
/** Seconds between two times that Bu complains. */
const SULK = 7;
/** Seconds the camera looks at the theatre. */
const GLANCE = 5.2;
/** Seconds from "what else is in that box?" to the lightning, and how long you see the prints. */
const HOOK = { after: 5, look: 3.4 };
/** At the prints, from Bu's door to where they go. */
const LAST = {
    from: { x: -0.5, y: 2.2, z: 2.1 },
    at: { x: 1.5, y: 0.2, z: -1.5 },
};

/** Bu steps aside there, so you see them. */
const ASIDE: Spot = { x: -0.5, z: -1.1 };

type Near = Target &
    ({ kind: 'bin'; id: BinId } | { kind: 'guide'; id: Guide });
export type Event =
    | StreetEvent
    /** Something on the phone is different. */
    | { type: 'phone' }
    /** The phone beeps. */
    | { type: 'beep' }
    | { type: 'strike' }
    | { type: 'matched' }
    /** All is found in the photo: to the theatre. */
    | { type: 'glance' }
    /** You have reported it. */
    | { type: 'reported' }
    | { type: 'prints' }
    | { type: 'over' };
export type ParcelRun = ReturnType<typeof createRun>;

export function createRun(
    start: rules.Game,
    emit: (event: Event) => void,
    calm = false,
) {
    let game = start;
    let timed = true;
    let part = rules.partOf(game);
    /** The signal you look for. It stays behind the game until lightning strikes. */
    let cluster = rules.clusterOf(game) ?? rules.LAST;
    let signal = air.search();
    /** How many bars the phone shows. */
    let bars = part === 'photo' ? 3 : 0;
    let beep = 0;
    let fooled = false;
    let online = false;
    let scolded = 0;
    let told = -Infinity;
    /** They have said where it is once: the next time it has its meaning too. */
    let heard = false;
    let again = false;
    let sulked = -Infinity;
    /** Seconds until lightning strikes, and until somebody calls. */
    let strikes: number | undefined;
    let calls: number | undefined;
    /** Seconds since the last lightning. */
    let flash = Infinity;
    let slip: Slip | undefined;
    /** What you say about the photo. */
    let asking: rules.Game['solved'][number] | undefined;
    /** The phone in front of your eyes. `lift` is how far it is up, from 0 to 1. */
    let view: finder.View = { yaw: PHOTO.yaw + 0.55, h: 1.4 };
    let lift = 0;
    let holds: BinId | undefined;
    let fitted = 0;
    let wrongBin = 0;
    let glance: number | undefined;
    let hook: number | undefined = part === 'hook' ? 0.5 : undefined;
    let prints = part === 'done';

    const at: Spot =
        part === 'chat'
            ? resume[cluster]
            : part === 'hook'
              ? ASIDE
              : part === 'photo'
                ? zones[3]
                : part === 'compare'
                  ? stands.blue
                  : resume[rules.LAST];

    const zone = (): Zone => zones[cluster];
    const shrinks = () => timed && game.solved.length > 0;
    function middle(): Spot {
        const { x, z, moves } = zone();
        const move =
            (signal.moves && moves?.[(signal.moves - 1) % moves.length]) ||
            undefined;
        return { x: x + (move?.x ?? 0), z: z + (move?.z ?? 0) };
    }
    const far = () =>
        you.y >= (zone().above ?? 0) ? away(you, middle()) : Infinity;

    /** You need the signal now. */
    const hunts = () =>
        (part === 'chat' || part === 'order') &&
        strikes === undefined &&
        glance === undefined;
    const connected = () =>
        hunts() && signal.phase === 'on' && calls === undefined;
    const current = (): StepId | undefined =>
        connected() ? rules.nextStep(game) : undefined;

    const save = () => emit({ type: 'mission' });
    const phone = () => emit({ type: 'phone' });

    const solids = (): Box[] =>
        Object.values(stacks).filter(
            ([x0, x1, z0, z1]) =>
                you.air < 0.26 &&
                !(you.x > x0 && you.x < x1 && you.z > z0 && you.z < z1),
        );

    function* targets(): Generator<Near> {
        const { guide } = zone();
        if (hunts() && guide && calls === undefined)
            yield {
                kind: 'guide',
                id: guide,
                ...guides[guide],
                y: 1.5,
                over: 0.4,
                word: 'talk',
            };
        if (part === 'photo')
            for (const id of ['blue', 'green'] as const)
                yield {
                    kind: 'bin',
                    id,
                    ...stands[id],
                    y: 1,
                    over: 0.4,
                    tells: true,
                    word: {
                        en: 'Hold up the phone',
                        vi: 'Giữ để giơ điện thoại',
                    },
                    hold: { part: () => lift },
                };
    }
    function call(guide: Guide) {
        told = walk.clock;
        again = heard;
        heard = true;
        const { x, y, z } = guides[guide];
        emit({
            type: 'say',
            lines: [said.calls[guide]],
            from: { x, y, z },
        });
    }

    const walk = createWalker<Near>(map, emit, {
        at,
        solids,
        targets,
        act: (near) => {
            if (near.kind === 'guide') call(near.id);
        },
    });
    const { you } = walk;
    if (part === 'compare') lift = 1;
    if (lift) view = { yaw: PHOTO.yaw, h: PHOTO.h };

    function strike() {
        strikes = undefined;
        flash = 0;
        signal = air.search();
        bars = 0;
        online = false;
        cluster = rules.clusterOf(game) ?? rules.LAST;
        slip = undefined;
        scolded = 0;
        heard = false;
        const tells = cluster === 1 || cluster === rules.LAST;
        if (zone().guide) calls = tells ? STRIKE.told : STRIKE.call;
        emit({ type: 'strike' });
        if (tells) emit({ type: 'say', lines: [said.struck] });
        phone();
    }

    function hunt(dt: number) {
        if (calls !== undefined) {
            calls -= dt;
            if (calls > 0) return;
            calls = undefined;
            call(zone().guide!);
        }
        const distance = far();
        const { signal: next, turn } = air.tick(
            signal,
            distance,
            shrinks(),
            dt,
        );
        signal = next;
        if (turn === 'cut') {
            game = { ...game, cuts: game.cuts + 1 };
            emit({ type: 'effect', name: 'fizz', at: you });
            if (walk.clock - sulked > SULK) {
                sulked = walk.clock;
                emit({
                    type: 'say',
                    lines: [signal.phase === 'dead' ? said.empty : said.left],
                });
            }
        }
        if (turn) {
            if (turn === 'on') {
                online = true;
                emit({ type: 'effect', name: 'online', at: you });
            }
            save();
            phone();
        }

        const { fake, guide, above } = zone();
        const there =
            signal.phase === 'hunt' && !!fake && away(you, fake) < fake.r;
        if (there && !fooled && guide) {
            emit({ type: 'effect', name: 'fizz', at: you });
            scolded = 0.9;
        }
        if (!there && fooled) scolded = 0;
        fooled = there;
        if (scolded > 0) {
            scolded -= dt;
            if (scolded <= 0 && guide && fooled)
                emit({
                    type: 'say',
                    lines: [said.scolds[guide]],
                    from: guides[guide],
                });
        }
        if (above && away(you, zone()) < 1.9) walk.teach('Space');

        const shown = air.bars(
            signal,
            above ? away(you, zone()) + 0.6 : distance,
            // One bar, and then it is gone.
            scolded > 0,
        );
        if (shown !== bars) {
            bars = shown;
            phone();
        }
        // Nearer and nearer, or nearly gone.
        beep -= dt;
        if (beep > 0) return;
        if (signal.phase === 'hunt') {
            beep = air.pause(above ? away(you, zone()) : distance);
            emit({ type: 'beep' });
        } else if (signal.phase === 'on' && shrinks() && signal.left < 0.35) {
            beep = 0.3 + signal.left * 1.4;
            emit({ type: 'effect', name: 'low', at: you });
        }
    }

    function photo(keys: Input & { hold?: boolean }, dt: number) {
        const near = walk.near?.kind === 'bin' ? walk.near.id : undefined;
        const up = part === 'photo' && keys.hold && near;
        if (up && !holds) {
            holds = up;
            wrongBin = 0;
            fitted = 0;
            you.face = PHOTO.yaw;
            emit({ type: 'effect', name: 'whoosh', at: you });
            phone();
        }
        if (!up && holds && part === 'photo') {
            holds = undefined;
            phone();
        }
        const wanted = Number(!!holds || part === 'compare' || !!glance);
        const before = lift;
        lift = calm
            ? wanted
            : Math.max(
                  0,
                  Math.min(1, lift + Math.sign(wanted - lift) * dt * 3),
              );
        if (Math.abs(wanted - lift) < 0.02) lift = wanted;
        if (before !== lift && (lift === 0 || lift === 1)) phone();
        if (part !== 'photo' || !holds || lift < 1) return;
        const moves = !!keys.x || !!keys.z;
        view = finder.aim(view, keys, PHOTO, dt);
        const right = holds === 'blue';
        beep -= dt;
        if (beep <= 0) {
            const good = right ? finder.fit(view, PHOTO) : 0.2;
            beep = 0.1 + (1 - good) * 0.9;
            emit({
                type: 'effect',
                name:
                    good > finder.CLOSE
                        ? 'focus3'
                        : good > 0.7
                          ? 'focus2'
                          : 'focus1',
                at: you,
            });
        }
        if (!right) {
            wrongBin += dt;
            if (wrongBin < 2.2 || wrongBin - dt >= 2.2) return;
            emit({ type: 'say', lines: [said.bin], from: ahead() });
            return;
        }
        const { held, done } = finder.keep(
            fitted,
            finder.fits(view, PHOTO),
            moves,
            dt,
        );
        fitted = held;
        if (!done) return;
        view = { yaw: PHOTO.yaw, h: PHOTO.h };
        game = rules.match(game);
        holds = undefined;
        turnPage();
        save();
        emit({ type: 'effect', name: 'shutter', at: you });
        emit({ type: 'matched' });
    }
    /** In front of the eyes, for a bubble while you look through the phone. */
    const ahead = () => ({
        x: you.x + Math.sin(view.yaw) * 4,
        y: view.h - 0.9,
        z: you.z + Math.cos(view.yaw) * 4,
    });

    /** The keys that lead there. */
    const towards = ({ x, z }: Spot) => ({
        x: Math.abs(x - you.x) > 0.15 ? Math.sign(x - you.x) : 0,
        z: Math.abs(z - you.z) > 0.15 ? Math.sign(z - you.z) : 0,
    });

    function turnPage() {
        part = rules.partOf(game);
        phone();
    }

    function ending(dt: number) {
        if (glance !== undefined) {
            glance -= dt;
            const k = calm ? 1 : Math.min(1, dt * 1.6);
            view = {
                yaw: view.yaw + wrap(angle(you, THEATRE) - view.yaw) * k,
                h: view.h + (1 - view.h) * k,
            };
            if (glance > 0) return;
            glance = undefined;
            strike();
        }
        if (hook === undefined) return;
        const was = hook;
        hook += dt;
        const passes = (time: number) => was < time && hook! >= time;
        if (passes(1)) emit({ type: 'reported' });
        if (passes(1 + HOOK.after)) {
            prints = true;
            flash = 0;
            you.face = angle(you, { x: 1.6, z: -1.7 });
            if (!walk.torch) walk.toggleTorch();
            phone();
            emit({ type: 'strike' });
            emit({ type: 'prints' });
        }
        if (passes(1 + HOOK.after + HOOK.look)) {
            hook = undefined;
            game = rules.finish(game);
            turnPage();
            save();
            emit({ type: 'over' });
        }
    }

    const lit = () =>
        !calm &&
        ((flash >= FLASH[0] && flash < FLASH[1]) ||
            (flash >= FLASH[2] && flash < FLASH[3]));
    const sky = { mood: WHITE };
    /** Towards the camera, so you see the phone. */
    const front = { x: 0, z: 0 };

    return {
        walk,
        you,
        get game() {
            return game;
        },
        get part() {
            return part;
        },
        get bars() {
            return bars;
        },
        get online() {
            return online;
        },
        get slip() {
            return slip;
        },
        /** What you are asked to write right now. */
        get now() {
            return asking ?? current();
        },
        /** Keeps what you have picked while there is no signal. */
        get waiting() {
            return hunts() ? rules.nextStep(game) : undefined;
        },
        /** The ring on the ground, or nothing. `near` is how well you see it, from 0 to 1. */
        get ring() {
            if (!hunts() || calls !== undefined || signal.phase === 'dead')
                return;
            const spot = middle();
            return {
                ...spot,
                y: zone().y,
                r: air.radius(signal),
                on: signal.phase === 'on',
                near: Math.max(0, 1 - away(you, spot) / 5.5),
            };
        },
        get limit(): Limit | undefined {
            return connected() && shrinks()
                ? { total: 1, left: signal.left }
                : undefined;
        },
        /** Through the phone. */
        get finder() {
            if (!lift) return;
            return {
                x: you.x,
                z: you.z,
                ...view,
                lift,
                /** The old picture lies over the new one. */
                ghost: part === 'photo' && !!holds && lift === 1,
                fit: holds === 'blue' ? finder.fit(view, PHOTO) : 0,
                /** Which keys help. None in front of the wrong bin. */
                leads: holds === 'blue' ? finder.leads(view, PHOTO) : undefined,
                near: glance !== undefined,
            };
        },
        /** The parcel lies there only in the photo. */
        parcel: PARCEL,
        get prints() {
            return prints;
        },
        timed(value: boolean) {
            timed = value;
        },
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            flash += time;
            if (part !== 'done') game = { ...game, time: game.time + time };
            const busy =
                lift > 0 ||
                part === 'compare' ||
                part === 'done' ||
                hook !== undefined;
            const still = { ...keys, x: 0, z: 0, jump: false, use: false };
            walk.step(
                hook !== undefined && !prints
                    ? { ...still, ...towards(ASIDE) }
                    : busy
                      ? still
                      : keys,
                dt,
            );
            if (strikes !== undefined) {
                strikes -= time;
                if (strikes <= 0) strike();
            } else if (hunts()) hunt(time);
            photo(keys, time);
            ending(time);
            walk.look();
        },
        /** You write something. Returns whether it was right. */
        write(id: StepId, pieces: readonly string[]) {
            const result = rules.answer(game, id, pieces);
            const step = stepOf(id);
            const { right, reply } = result;
            game = result.game;
            slip = right ? undefined : wrongOf(id, pieces, reply);
            save();
            if (rules.IN_PHOTO.some((each) => each === id)) {
                if (!right) {
                    phone();
                    return result;
                }
                asking = undefined;
                turnPage();
                // The last one is the theatre: the phone turns there by itself.
                if (part === 'order') {
                    glance = GLANCE;
                    emit({ type: 'glance' });
                }
                emit({
                    type: 'say',
                    lines: [
                        part === 'order'
                            ? said.lights
                            : {
                                  who: 'bu',
                                  en: sentence(step, pieces),
                                  vi: step.meaning,
                              },
                    ],
                    from: ahead(),
                });
                return result;
            }
            signal = air.answered(signal, right);
            if (right) {
                const lines: Line[] = [];
                if (step.from === 'bu' && step.meaning)
                    lines.push({
                        who: 'bu',
                        en: sentence(step, pieces),
                        vi: step.meaning,
                    });
                if (reply.who === 'bu') lines.push(reply);
                if (lines.length) emit({ type: 'say', lines });
                const next = rules.clusterOf(game);
                part = rules.partOf(game);
                if (part === 'hook') hook = -1;
                else if (next !== undefined && next !== cluster)
                    strikes = STRIKE.after;
            }
            phone();
            return result;
        },
        /** You have found something in the photo. */
        find(id: StepId) {
            if (part !== 'compare' || !rules.canAnswer(game, id)) return false;
            asking = id;
            slip = undefined;
            phone();
            return true;
        },
        leave() {
            asking = undefined;
            slip = undefined;
            phone();
        },

        // What the street reads
        /** Only where no neighbour tells you the way: that is for you to understand. */
        get mark() {
            const looks =
                signal.phase === 'hunt' &&
                strikes === undefined &&
                (part === 'chat' || part === 'order' || part === 'hook');
            if (!looks || hook !== undefined || zone().guide) return;
            const { x, z } = middle();
            return { x, y: 0.9, z };
        },
        get goal(): Text | undefined {
            if (part === 'done' || hook !== undefined) return;
            if (glance !== undefined) return;
            if (part === 'photo')
                return holds
                    ? {
                          en: 'Make both pictures one',
                          vi: 'Khớp hai tấm ảnh làm một',
                      }
                    : {
                          en: 'Stand where the driver stood',
                          vi: 'Đứng đúng chỗ tài xế đã đứng',
                      };
            if (part === 'compare') {
                const n = rules.IN_PHOTO.filter((id) =>
                    game.solved.includes(id),
                ).length;
                return {
                    en: `Find three things in the photo · ${n}/3`,
                    vi: `Tìm ba điều trong ảnh · ${n}/3`,
                };
            }
            if (connected() || strikes !== undefined)
                return part === 'order'
                    ? { en: 'Read your order', vi: 'Đọc đơn hàng' }
                    : {
                          en: 'Stay in the signal and write!',
                          vi: 'Đứng trong vùng sóng, nhắn cho kịp!',
                      };
            if (part === 'order')
                return {
                    en: 'Find a signal at your door to read your order',
                    vi: 'Tìm sóng trước cửa nhà để đọc đơn hàng',
                };
            return zone().guide
                ? {
                      en: 'A neighbour knows where the signal is now. Listen!',
                      vi: 'Nghe hàng xóm chỉ: sóng giờ ở đâu?',
                  }
                : {
                      en: 'No signal in the storm. Find the ring that has one',
                      vi: 'Bão làm mất sóng. Tìm vòng tròn có sóng',
                  };
        },
        get busy() {
            return (
                !!current() ||
                !!asking ||
                strikes !== undefined ||
                lift > 0 ||
                hook !== undefined
            );
        },
        get done() {
            return part === 'done';
        },
        get isNew() {
            return !game.solved.length;
        },
        get shot() {
            if (prints) return { still: LAST };
            return { zoom: connected() ? 0.86 : 1 };
        },
        get pose() {
            if (!connected() || you.speed > 0.8) return {};
            front.x = you.x + Math.sin(VIEW.yaw) * 2;
            front.z = you.z + Math.cos(VIEW.yaw) * 2;
            return { shows: front };
        },
        get sky() {
            return lit() ? sky : undefined;
        },
        nudge(): Line | undefined {
            if (part === 'photo') return nudges.photo;
            if (part === 'order') return nudges.door;
            const { guide } = zone();
            if (!guide) return nudges.beeps;
            // They say it again, aloud.
            if (walk.clock - told > 15) call(guide);
        },
        hidesMeaning: (line: Line) =>
            !again && Object.values<Line>(said.calls).includes(line),
        things: () =>
            connected() ? [{ ...you, y: you.y + 1.72, size: 0.3 }] : [],
        save: () => rules.store.save(game),
        probe: () => ({
            part,
            game,
            signal,
            bars,
            middle: middle(),
            cluster,
            step: asking ?? current(),
            view,
            lift,
            prints,
            striking: strikes !== undefined || calls !== undefined,
        }),
    };
}

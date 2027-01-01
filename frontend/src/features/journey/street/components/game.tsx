'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MathUtils, PCFShadowMap, type PerspectiveCamera } from 'three';
import { button, plate } from '@/features/town/components/plate';
import { voiceUrl } from '../../components/game';
import { NAMES } from '../../data/cast';
import type { Line } from '../../data/types';
import { createJourneySound } from '../../engine/sound';
import { loadMuted, saveMuted } from '../../logic/progress';
import {
    forks,
    nudges,
    questionOf,
    said as words,
    timeline,
    type ItemId,
} from '../play-2/data/mission';
import { inShop, items } from '../play-2/data/map';
import type { Event, Near } from '../play-2/engine/run';
import { createStreetSound } from '../engine/noise';
import { createStreet, type StreetState } from '../engine/state';
import { createTalk, type Said } from '../engine/talk';
import {
    fresh,
    goalOf,
    isPuzzle,
    guards,
    save,
    store,
    type Mission,
} from '../play-2/logic/mission';
import {
    loadMeanings,
    loadTimed,
    saveMeanings,
    saveTimed,
} from '../logic/save';
import { MOST_DOUBT, POSTS } from '../play-2/logic/shop';
import { placeBubble, tail, type Round } from '../logic/bubble';
import { Actors } from './actors';
import { Blocks } from './blocks';
import { Film } from './film';
import { Light } from './light';
import { Notebook, Slip } from './notebook';
import { Props } from './props';
import { Result } from '../play-2/components/result';
import { Eyes, HoldKey, Limit } from './watch';
import { Key, WordBar } from './word-bar';
import '../../components/journey.css';

/**
 * Pixels drawn for each one of the page: more than one, so small things keep their edges, and no
 * more than a laptop draws 60 times a second (measured at 1920 x 890 on its Intel chip).
 */
const PIXELS = 2_600_000;
const sharp = () =>
    MathUtils.clamp(Math.sqrt(PIXELS / (innerWidth * innerHeight)), 1, 2);
/** Metres above the floor, over his helmet. */
const OVER_NAM = 1.72;
/** Seconds without anything new before Bu thinks aloud. */
const NUDGE = 22;
/** Milliseconds you see only the theatre before the card with the case comes. */
const CARD = 1800;
/** Milliseconds you need to read a line, with its Vietnamese when that is shown. */
const reading = ({ en, vi }: Line, both: boolean) =>
    900 + en.length * 48 + (both ? vi.length * 16 : 0);

/** Something to read at the bottom: a new line of the evening, or what a call meant. */
type News = { n: number } & (
    | { kind: 'row'; row: (typeof timeline)[number] }
    | { kind: 'call'; line: Line }
);

function Ink({
    street,
    share,
    onShare,
}: {
    street: StreetState;
    share: number;
    onShare: (share: number) => void;
}) {
    useFrame(({ gl, scene, camera }, dt) => {
        street.ink.render(gl, scene, camera as PerspectiveCamera);
        const next = street.quality.next(dt);
        if (next !== share) onShare(next);
    }, 1);
    return null;
}

export function Game({ small }: { small: boolean }) {
    const [round, setRound] = useState(0);
    return (
        <Play
            key={round}
            small={small}
            onAgain={() => {
                save(fresh());
                setRound(round + 1);
            }}
        />
    );
}

type PlayProps = {
    /** The window is too small to play in, for now. */
    small: boolean;
    onAgain: () => void;
};

function Play({ small, onAgain }: PlayProps) {
    const t = useTranslations('journey.street');
    const [street] = useState(() =>
        createStreet(matchMedia('(prefers-reduced-motion: reduce)').matches),
    );
    const { run } = street;
    const [mission, setMission] = useState<Mission>(run.mission);
    const [sound] = useState(createJourneySound);
    const [noise] = useState(createStreetSound);
    const [muted, setMuted] = useState(loadMuted);
    const [near, setNear] = useState<Near>();
    const [asking, setAsking] = useState<ItemId>();
    const [picked, setPicked] = useState<number[]>([]);
    const [said, setSaid] = useState<Said>();
    const [slip, setSlip] = useState(false);
    const [open, setOpen] = useState<'notebook' | 'pause'>();
    /** The page the notebook opens at, until it was read. */
    const [help, setHelp] = useState<number>();
    const [taught, setTaught] = useState<Record<string, boolean>>({});
    const [teaching, setTeaching] = useState<'F' | 'Shift' | 'Space'>();
    const [moved, setMoved] = useState(false);
    const [share, setShare] = useState(1);
    const [done, setDone] = useState(mission.segment === 'done');
    const [film, setFilm] = useState(() => !store.sawFilm());
    /** Browsers play no sound before the first click or key. */
    const [allowed, setAllowed] = useState(
        () => navigator.userActivation?.hasBeenActive ?? false,
    );
    /** The camera is on its way to where you play. */
    const [flying, setFlying] = useState(false);
    const [meanings, setMeanings] = useState(loadMeanings);
    const [news, setNews] = useState<News>();
    const [hidden, setHidden] = useState(false);
    const [timed, setTimed] = useState(loadTimed);
    /** How often Nam has sent you out. */
    const [outs, setOuts] = useState(0);
    /** Where Nam said he goes, and whether you got the meaning of it already. */
    const plans = useRef<Record<string, 'said' | 'told'>>({});
    const busy = useRef(0);

    const [talk] = useState(() =>
        createTalk(
            (line) => {
                const url = voiceUrl(line.who, line.en);
                return url ? sound.say(url) : Promise.resolve();
            },
            (line) =>
                reading(line, loadMeanings() && !isPuzzle(run.mission, line)),
            (now) => {
                run.talks(!!now);
                setSaid(now);
            },
            (line) => {
                street.speak(line.who, 0.8 + line.en.length * 0.06);
                if (line.who === 'nam' && run.answered()) {
                    noise.play('jolt');
                    const last = run.mission.solved.at(-1);
                    const row = timeline.find(({ from }) => from === last);
                    if (row) {
                        noise.play('write');
                        setNews({ kind: 'row', row, n: run.clock });
                    }
                }
                const post = POSTS.find((each) => words.goes[each] === line);
                if (post) plans.current[post] ??= 'said';
                if (post || line === words.wait || line === words.guard)
                    run.resume();
                if (line === words.out) run.sendOut();
                if (line === words.start || line === words.ribbon)
                    street.feel('surprised', 1.6);
                if (line === words.why) {
                    street.rideOff();
                    noise.play('engine');
                    street.feel('thinks', 60);
                }
                if (line === words.lights) {
                    street.showTheatre();
                    // The card comes while Bu still wonders: nobody waits.
                    setTimeout(() => setDone(true), CARD);
                }
            },
        ),
    );

    const hear = useEffectEvent((event: Event) => {
        if (!isRoutine(event)) busy.current = run.clock;
        switch (event.type) {
            case 'say':
                if (event.from) street.feel('surprised', 1.1);
                void talk.play(event.lines, event.from);
                break;
            case 'near':
                setNear(event.near);
                break;
            case 'open':
                setAsking(event.item);
                setNews(undefined);
                setPicked([]);
                break;
            case 'doubt':
                if (event.caught) {
                    noise.play('jolt');
                    street.feel('surprised', 1.2);
                }
                if (event.level === MOST_DOUBT) setAsking(undefined);
                break;
            case 'out':
                setOuts(outs + 1);
                break;
            case 'arrived':
                if (plans.current[event.post] !== 'said') break;
                plans.current[event.post] = 'told';
                setNews({
                    kind: 'call',
                    line: words.goes[event.post],
                    n: run.clock,
                });
                break;
            case 'slip':
                setSlip(true);
                sound.effect('page');
                void talk.play([words.linked]);
                break;
            case 'mission':
                if (event.mission.fork > mission.fork)
                    setNews({
                        kind: 'call',
                        line: forks[mission.fork].call,
                        n: run.clock,
                    });
                setMission(event.mission);
                save(event.mission);
                if (event.mission.segment === 'shop') setSlip(false);
                // Found without the torch: no need to teach it any more.
                if (event.mission.slip && teaching === 'F')
                    setTeaching(undefined);
                break;
            case 'teach':
                setTeaching(event.key);
                break;
            case 'step':
                if (event.wet) noise.play('splash');
                else sound.effect('step');
                break;
            case 'splash':
                noise.play('splash');
                break;
            case 'toy':
                street.touch(event.id);
                if (event.toy !== 'vendor') noise.play(event.toy);
                break;
            case 'refuse':
                street.touch(event.id);
                noise.play('dog');
                break;
            case 'effect':
                noise.play(event.name);
                if (event.name === 'slam' || event.name === 'burst')
                    street.camera.shake();
                break;
            case 'chase':
                setAsking(undefined);
                noise.music('chase');
                break;
            case 'landed':
                setFlying(false);
                break;
            case 'caught':
                noise.music(undefined);
                sound.effect('clue');
                street.end();
                void talk.play([words.caught, words.why, words.lights]);
                break;
        }
    });
    useEffect(() => street.listen((event) => hear(event)), [street]);

    useEffect(() => {
        const start = () => {
            setAllowed(true);
            sound.start();
            sound.setMuted(loadMuted());
            sound.weather(1);
            noise.start();
            noise.setMuted(loadMuted());
            // You came back in the middle of the chase.
            if (run.fleeing && run.mission.segment === 'chase')
                noise.music('chase');
        };
        if (navigator.userActivation?.hasBeenActive) start();
        window.addEventListener('keydown', start, { once: true });
        window.addEventListener('pointerdown', start, { once: true });
        const keep = () => save(run.mission);
        window.addEventListener('pagehide', keep);
        return () => {
            window.removeEventListener('keydown', start);
            window.removeEventListener('pointerdown', start);
            window.removeEventListener('pagehide', keep);
            talk.stop();
            sound.dispose();
            noise.dispose();
            street.dispose();
        };
    }, [street, sound, noise, talk, run]);

    const still = !!open || small;
    const waits = still || film;
    useEffect(() => {
        street.pause(waits);
        talk.hold(waits);
        sound.hold(still);
        noise.hold(still);
    }, [street, talk, sound, noise, waits, still]);
    useEffect(() => run.timed(timed), [run, timed]);

    /** A new game opens with a look down the street. */
    function begin() {
        const { segment, slip } = run.mission;
        if (run.clock > 0 || segment !== 'trail' || slip) return;
        setFlying(true);
        street.intro();
        void talk.play([words.start]);
    }
    function endFilm() {
        store.keepFilm();
        sound.hush();
        noise.music(run.mission.segment === 'chase' ? 'chase' : undefined, 0.8);
        setFilm(false);
        begin();
    }

    const pick = (index: number) => {
        if (!asking) return;
        const { pieces, start } = questionOf(asking);
        if (index >= pieces.length) return;
        sound.effect('tap');
        setPicked((now) =>
            now.includes(index)
                ? now.filter((each) => each !== index)
                : // Only one ending fits behind what is said.
                  start
                  ? [index]
                  : [...now, index],
        );
    };
    function ask() {
        if (!asking || !picked.length) return;
        const { pieces, page } = questionOf(asking);
        const result = run.ask(
            asking,
            picked.map((index) => pieces[index]),
        );
        setPicked([]);
        sound.effect(result.right ? 'right' : 'tap');
        if (result.right) {
            setAsking(undefined);
            setHelp(undefined);
        } else if (result.help) setHelp(page);
    }

    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.repeat) return;
        const { code } = event;
        if (small) return;
        if (code === 'KeyT') toggleMeanings();
        if (film) {
            if (code === 'Escape') endFilm();
            return;
        }
        if (/^(Key[WASD]|Arrow)/.test(code)) {
            setMoved(true);
            setHidden(true);
            if (flying) street.camera.hurry();
        }
        if (teaching && code.startsWith(teaching === 'F' ? 'KeyF' : teaching))
            setTeaching(undefined);
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (code === 'KeyN' && !done) {
            setOpen(open === 'notebook' ? undefined : 'notebook');
            if (open === 'notebook') setHelp(undefined);
        } else if (code === 'Escape') {
            if (open) setOpen(undefined);
            else if (slip) setSlip(false);
            else if (!done) setOpen('pause');
        } else if (open || done) return;
        else if (code === 'KeyF') {
            run.toggleTorch();
            sound.effect('light');
        } else if (code === 'KeyE') {
            setTaught((now) => ({ ...now, E: true }));
            if (slip) setSlip(false);
        } else if (!asking) return;
        else if (digit) pick(Number(digit[1]) - 1);
        else if (code === 'Backspace') setPicked((now) => now.slice(0, -1));
        else if (code === 'Enter' || code === 'NumpadEnter') {
            event.preventDefault();
            ask();
        }
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);

    /** Slow things: the rain, and a word when you are stuck. */
    const look = useEffectEvent(() => {
        if (film) return;
        sound.weather(inShop(run.you) ? 0.35 : 1);
        if (waits || done || asking || said || !moved) return;
        if (run.clock - busy.current < NUDGE) return;
        busy.current = run.clock;
        void talk.play([nudgeFor(street)]);
    });
    useEffect(() => {
        const timer = setInterval(() => look(), 400);
        return () => clearInterval(timer);
    }, []);

    function toggleMeanings() {
        saveMeanings(!meanings);
        setMeanings(!meanings);
    }
    useEffect(() => {
        const show = ({ movementX, movementY }: MouseEvent) => {
            if (movementX || movementY) setHidden(false);
        };
        window.addEventListener('mousemove', show);
        return () => window.removeEventListener('mousemove', show);
    }, []);
    const clicks = asking || waits || done;
    const goal = done ? undefined : goalOf(mission, !!asking);

    function toggleMute() {
        sound.start();
        sound.setMuted(!muted);
        noise.setMuted(!muted);
        saveMuted(!muted);
        setMuted(!muted);
    }

    const label =
        near &&
        (near.kind === 'slip'
            ? 'take'
            : near.kind === 'gate'
              ? 'knock'
              : near.kind === 'item' || near.kind === 'lure'
                ? 'ring'
                : near.kind === 'toy' && near.toy === 'vendor'
                  ? 'talk'
                  : 'touch');

    return (
        <div
            className={`absolute inset-0 ${hidden && !clicks ? 'cursor-none **:cursor-none!' : ''}`}
        >
            <Canvas
                flat
                // Behind the film one picture is enough, so all is ready after it.
                frameloop={film ? 'demand' : 'always'}
                onCreated={() => film || begin()}
                shadows={{ type: PCFShadowMap, autoUpdate: false }}
                dpr={sharp() * share}
                gl={{ antialias: false }}
                camera={{ fov: 42, near: 0.5, far: 110 }}
            >
                <Actors street={street} holds={asking} />
                <Light street={street} />
                <Blocks street={street} />
                <Props street={street} />
                <Ink street={street} share={share} onShare={setShare} />
            </Canvas>

            {near && label && !asking && !open && !done && (
                <Pin
                    street={street}
                    // Over it, not on it
                    at={() => ({
                        ...near,
                        y:
                            near.y +
                            (near.kind === 'toy'
                                ? 0.55
                                : near.kind === 'item'
                                  ? 0.3
                                  : 0),
                    })}
                >
                    {near.kind === 'item' && near.id !== 'bell' ? (
                        <HoldKey street={street} id={near.id}>
                            {/* The bell needs no holding. */}
                            {mission.solved.every((id) => id === 'bell') &&
                                t('key.hold')}
                        </HoldKey>
                    ) : (
                        <span
                            className={`${plate} flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                        >
                            <Key>E</Key>
                            {(!taught.E || near.kind === 'lure') &&
                                t(`key.${label}`)}
                        </span>
                    )}
                </Pin>
            )}
            {mission.segment === 'shop' && !done && !film && (
                <Pin
                    street={street}
                    at={() => inShop(run.you) && { ...run.nam, y: OVER_NAM }}
                    written
                >
                    <Eyes street={street} />
                </Pin>
            )}
            {!moved && !flying && !done && !film && (
                <Pin street={street} at={() => ({ ...run.you, y: 1.9 })}>
                    <span
                        className={`${plate} flex items-center gap-1 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                    >
                        <Key>W</Key>
                        <Key>A</Key>
                        <Key>S</Key>
                        <Key>D</Key> {t('move')}
                    </span>
                </Pin>
            )}
            {teaching && !open && !done && (
                <Pin street={street} at={() => ({ ...run.you, y: 1.7 })}>
                    <span
                        className={`${plate} mb-9 flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                    >
                        <Key>{teaching}</Key>
                        {t(
                            teaching === 'F'
                                ? 'key.torch'
                                : teaching === 'Shift'
                                  ? 'key.run'
                                  : 'key.jump',
                        )}
                    </span>
                </Pin>
            )}
            {said && (
                <Bubble
                    key={said.n}
                    said={said}
                    street={street}
                    meaning={meanings && !isPuzzle(mission, said.line)}
                />
            )}
            {news && !asking && !open && !done && (
                <Notice
                    key={news.n}
                    news={news}
                    onDone={() => setNews(undefined)}
                />
            )}

            {slip && !open && (
                <div
                    data-written
                    className="animate-enter absolute bottom-5 left-5 z-10 max-w-sm"
                >
                    <Slip meaning={false} />
                </div>
            )}
            {asking && !open && (
                <WordBar
                    question={questionOf(asking)}
                    picked={picked}
                    onPick={pick}
                    onBack={() => setPicked((now) => now.slice(0, -1))}
                    onAsk={ask}
                >
                    <Limit street={street} />
                </WordBar>
            )}

            <div className="absolute inset-x-4 top-4 z-30 grid grid-cols-[1fr_auto_1fr] items-start gap-2.5 text-[#351d2d]">
                <Link
                    href="/journey/detective-town"
                    data-written
                    className={`${button} justify-self-start bg-[#fff4e6] text-[15px]`}
                >
                    {t('back')}
                </Link>
                <div role="status" className="text-center">
                    {goal && (
                        <p
                            key={`${goal} ${mission.solved.length}`}
                            data-written
                            className={`${plate} journey-flash bg-[#fbd452] px-4 pt-2 pb-2`}
                        >
                            <span className="block text-[13px] font-semibold">
                                {t('goal.case')}
                            </span>
                            <span className="mt-1 block text-lg leading-tight text-balance">
                                {t(`goal.${goal}`, {
                                    n: mission.solved.length,
                                })}
                            </span>
                        </p>
                    )}
                </div>
                <div
                    data-written
                    className="flex items-start gap-2.5 justify-self-end"
                >
                    <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => setOpen('notebook')}
                        className={`${button} flex items-center gap-2 text-[15px] whitespace-nowrap ${help === undefined ? 'bg-[#fff4e6]' : 'bg-[#fbd452] motion-safe:animate-bounce'}`}
                    >
                        <BookOpen className="size-4" />
                        {t('notebookKey')}
                    </button>
                    <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={toggleMeanings}
                        aria-pressed={meanings}
                        aria-label={t('meanings')}
                        title={t('meanings')}
                        className={`${button} text-[15px] whitespace-nowrap ${meanings ? 'bg-[#fbd452]' : 'bg-[#fff4e6]'}`}
                    >
                        VI (T)
                    </button>
                    <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={toggleMute}
                        aria-pressed={muted}
                        aria-label={muted ? t('soundOn') : t('soundOff')}
                        className={`${button} bg-[#fff4e6]`}
                    >
                        {muted ? (
                            <VolumeX className="size-4" />
                        ) : (
                            <Volume2 className="size-4" />
                        )}
                    </button>
                </div>
            </div>

            {outs > 0 && (
                <div
                    // Speech bubbles are counted too.
                    key={`out ${outs}`}
                    className="journey-blink pointer-events-none absolute inset-0 z-20 bg-[#1c1236]"
                />
            )}
            {open === 'notebook' && (
                <Notebook
                    mission={mission}
                    page={help}
                    onClose={() => {
                        setOpen(undefined);
                        setHelp(undefined);
                    }}
                />
            )}
            {open === 'pause' && (
                <div className="absolute inset-0 z-40 grid place-items-center bg-[#1c1236]/60">
                    <div
                        role="dialog"
                        aria-modal
                        aria-label={t('paused')}
                        className={`${plate} grid gap-4 bg-[#fff4e6] p-6 text-center text-[#351d2d]`}
                    >
                        <h2 className="text-2xl">{t('paused')}</h2>
                        <button
                            type="button"
                            autoFocus
                            onClick={() => setOpen(undefined)}
                            className={`${button} bg-[#ba4374] text-white`}
                        >
                            {t('resume')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                sound.hush();
                                setOpen(undefined);
                                setFilm(true);
                            }}
                            className={`${button} bg-white`}
                        >
                            {t('film.again')}
                        </button>
                        <button
                            type="button"
                            aria-pressed={!timed}
                            onClick={() => {
                                saveTimed(!timed);
                                setTimed(!timed);
                            }}
                            className={`${button} ${timed ? 'bg-white' : 'bg-[#fbd452]'}`}
                        >
                            {t('untimed')}
                            {!timed && ' ✓'}
                        </button>
                        <button
                            type="button"
                            onClick={onAgain}
                            className={`${button} bg-white`}
                        >
                            {t('restart')}
                        </button>
                    </div>
                </div>
            )}
            {done && <Result mission={mission} onAgain={onAgain} />}
            {process.env.NODE_ENV === 'development' && (
                <Probe street={street} asking={asking} />
            )}
            {film && (
                <Film
                    calm={street.calm}
                    held={small || !allowed}
                    meanings={meanings}
                    say={({ who, en }) => {
                        const url = voiceUrl(who, en);
                        if (url) void sound.say(url);
                    }}
                    onShot={({ rain }) => sound.weather(rain)}
                    onNoise={(name) => {
                        if (name === 'ring') sound.effect('ring');
                        else if (name === 'music') noise.music('film');
                        else if (name === 'quiet') noise.music(undefined, 0.01);
                        else noise.play(name);
                    }}
                    onDone={endFilm}
                />
            )}
            {film && !allowed && (
                <div className="absolute inset-0 z-50 grid place-content-center justify-items-center gap-6 bg-[#1c1236] text-center font-bold">
                    <p>
                        <span className="block text-2xl">
                            {t('film.place')}
                        </span>
                        <span className="text-7xl leading-tight">
                            {t('film.chapter')}
                        </span>
                    </p>
                    {/* The click itself is what the browser waits for. */}
                    <button
                        type="button"
                        autoFocus
                        className={`${button} bg-[#fbd452] px-8 pt-4 pb-3.5 text-2xl text-[#351d2d]`}
                    >
                        {t('film.start')}
                    </button>
                </div>
            )}
            {small && (
                <div className="absolute inset-0 z-50 grid place-content-center justify-items-center gap-5 bg-[#1c1236] p-6 text-center text-xl font-semibold text-balance">
                    <p role="alert">{t('small')}</p>
                    <Link
                        href="/journey/detective-town"
                        className="underline underline-offset-4"
                    >
                        {t('back')}
                    </Link>
                </div>
            )}
        </div>
    );
}

/** Goes on by itself, so it does not mean that you are getting anywhere. */
const isRoutine = (event: Event) =>
    event.type === 'step' ||
    event.type === 'near' ||
    event.type === 'arrived' ||
    (event.type === 'effect' && event.name === 'notice') ||
    (event.type === 'say' &&
        event.lines.length === 1 &&
        Object.values<Line>(words.goes).includes(event.lines[0]));

function nudgeFor({ run }: StreetState): Line {
    const { segment, slip } = run.mission;
    if (segment === 'trail')
        return slip ? nudges.gate : run.torch ? nudges.prints : nudges.dark;
    if (segment === 'shop')
        return guards(run.mission) ? words.guard : nudges.shop;
    return nudges.chase;
}

/** Keeps something written over a spot of the street. */
function Pin({
    street,
    at,
    written,
    children,
}: {
    street: StreetState;
    /** Nothing while it must not be seen. */
    at: () => { x: number; y: number; z: number } | false;
    /** Bubbles stay away from it. */
    written?: boolean;
    children: React.ReactNode;
}) {
    const box = useRef<HTMLDivElement>(null);
    const place = useEffectEvent(() => {
        const where = at();
        const spot = where && street.project(where);
        const own = box.current;
        if (!own) return;
        if (!spot) {
            own.style.visibility = 'hidden';
            return;
        }
        const half = own.offsetWidth / 2 + 8;
        const x = MathUtils.clamp(spot.x, half, innerWidth - half);
        const y = MathUtils.clamp(
            spot.y,
            own.offsetHeight + 70,
            innerHeight - 20,
        );
        own.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        own.style.visibility = 'visible';
    });
    useEffect(() => {
        let frame = 0;
        const follow = () => {
            place();
            frame = requestAnimationFrame(follow);
        };
        follow();
        return () => cancelAnimationFrame(frame);
    }, []);
    return (
        <div
            ref={box}
            data-written={written}
            className="pointer-events-none invisible absolute top-0 left-0 z-10 text-[#351d2d]"
        >
            {children}
        </div>
    );
}

/** Stays for a moment. A line of the evening then flies into the notebook. */
function Notice({ news, onDone }: { news: News; onDone: () => void }) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const done = useEffectEvent(onDone);
    useEffect(() => {
        const timer = setTimeout(() => done(), 4200);
        return () => clearTimeout(timer);
    }, []);
    return (
        <div className="pointer-events-none absolute inset-x-4 bottom-6 z-20 grid justify-items-center text-[#351d2d]">
            <div
                role="status"
                data-written
                className={`${plate} max-w-xl bg-[#fff4e6] px-4 py-3 text-center text-lg leading-snug ${news.kind === 'row' ? 'journey-note' : 'journey-pop'}`}
            >
                {news.kind === 'row' ? (
                    <>
                        <span className="mb-1 block text-sm text-[#ba4374]">
                            {t('added')} · {t('namSays')}
                        </span>
                        {news.row.time[locale]}: {news.row.text[locale]}
                    </>
                ) : (
                    <>
                        {news.line.en}
                        <span lang="vi" className="block font-medium">
                            {news.line.vi}
                        </span>
                    </>
                )}
            </div>
        </div>
    );
}

type BubbleProps = {
    said: Said;
    street: StreetState;
    /** Shows the Vietnamese too. */
    meaning: boolean;
};

/** As big as the heads are, in metres. Bu's ears may be covered, the face may not. */
const HEAD = 0.36;
function Bubble({ said, street, meaning }: BubbleProps) {
    const { line, from } = said;
    const { run } = street;
    const box = useRef<HTMLDivElement>(null);
    const point = useRef<SVGPathElement>(null);
    const last = useRef<number>(undefined);
    const place = useEffectEvent(() => {
        const own = box.current;
        if (!own) return;
        const round = (
            spot: { x: number; y: number; z: number } | undefined,
            size: number,
        ): Round | undefined => {
            const at = spot && street.project(spot);
            return at && { x: at.x, y: at.y, r: at.metre * size };
        };
        const bu = round(
            { ...run.you, y: run.you.y + run.you.air + 0.69 },
            HEAD,
        );
        const nam = round(street.namHead ?? run.nam, HEAD);
        // A neighbour: `from` is over the head.
        const other = from && round({ ...from, y: from.y - 0.58 }, HEAD);
        const speaker = from ? other : line.who === 'nam' ? nam : bu;
        if (!speaker) {
            own.style.visibility = 'hidden';
            return;
        }
        const seen = street.namHead ? [bu, nam, other] : [bu, other];
        const shop = inShop(run.you)
            ? Object.values(items).map((item) => round(item, 0.25))
            : [];
        const rect = placeBubble({
            bubble: { w: own.offsetWidth, h: own.offsetHeight },
            view: { w: innerWidth, h: innerHeight },
            speaker,
            faces: seen.filter((face) => !!face && face !== speaker) as Round[],
            // What Bu holds up, and what lies in the shop
            things: [
                run.close && round({ ...run.you, y: run.you.y + 1.72 }, 0.3),
                ...shop,
            ].filter((thing) => !!thing) as Round[],
            written: [...document.querySelectorAll('[data-written]')].map(
                (each) => {
                    const { left, right, top, bottom } =
                        each.getBoundingClientRect();
                    return { x0: left, x1: right, y0: top, y1: bottom };
                },
            ),
            last: last.current,
        });
        last.current = rect.spot;
        own.style.transform = `translate(${rect.x0}px, ${rect.y0}px)`;
        own.style.visibility = 'visible';
        point.current?.setAttribute('d', tail(rect, speaker));
    });
    useEffect(() => {
        let frame = 0;
        const follow = () => {
            place();
            frame = requestAnimationFrame(follow);
        };
        follow();
        return () => cancelAnimationFrame(frame);
    }, []);
    const color = line.who === 'bu' ? '#ffe3ee' : '#ffffff';
    return (
        <div
            ref={box}
            data-bubble={line.who}
            className="pointer-events-none invisible absolute top-0 left-0 z-10 w-max max-w-84 text-[#351d2d]"
        >
            <div className="journey-pop">
                <p
                    className={`${plate} px-3 pt-2 pb-2 text-lg leading-snug`}
                    style={{ background: color }}
                >
                    <span className="mr-1.5 text-sm text-[#ba4374]">
                        {NAMES[line.who]}
                    </span>
                    {line.en}
                    {meaning && line.vi && (
                        <span
                            lang="vi"
                            className="mt-0.5 block text-base leading-snug font-medium"
                        >
                            {line.vi}
                        </span>
                    )}
                </p>
                <svg
                    aria-hidden
                    className="absolute top-0 left-0 size-full overflow-visible"
                >
                    <path
                        ref={point}
                        fill={color}
                        stroke="#351d2d"
                        strokeWidth={2}
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        </div>
    );
}

/** Where everything is, for a script that plays with real keys. It cannot change anything. */
function Probe({ street, asking }: { street: StreetState; asking?: ItemId }) {
    const text = useRef<HTMLOutputElement>(null);
    const tell = useEffectEvent(() => {
        const { you, nam, mission, near, torch, clock } = street.run;
        if (text.current)
            text.current.value = JSON.stringify({
                x: you.x,
                z: you.z,
                air: you.air,
                nam: [nam.x, nam.z],
                near,
                torch,
                clock,
                asking,
                mission,
                watch: street.run.watch,
                doubt: street.run.doubt,
                box: street.run.box,
                limit: street.run.limit,
                searching: street.run.searching,
                watched: street.run.watched(),
                scene: street.scene,
                heads: [
                    { ...you, y: you.y + you.air + 0.69 },
                    street.namHead,
                ].map((head) => head && street.project(head)),
            });
    });
    useEffect(() => {
        const timer = setInterval(() => tell(), 50);
        return () => clearInterval(timer);
    }, []);
    return <output ref={text} data-street hidden />;
}

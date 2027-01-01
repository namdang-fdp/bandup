'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MathUtils, PCFShadowMap, type PerspectiveCamera } from 'three';
import { button, plate } from '@/features/town/components/plate';
import { hushDevice, sayOnDevice, voiceUrl } from '../../components/game';
import { VOICES } from '../../data/cast';
import type { Line } from '../../data/types';
import { createJourneySound } from '../../engine/sound';
import { finishPlace, keepBuilt } from '../../logic/places';
import { loadMuted, saveMuted } from '../../logic/progress';
import type {
    AnyEvent,
    Chapter,
    Game,
    News,
    Run,
    StreetEvent,
    Target,
    Teaching,
} from '../chapter';
import { createStreetSound } from '../engine/noise';
import { createStreet, type StreetState } from '../engine/state';
import { createTalk, type Said } from '../engine/talk';
import {
    loadMeanings,
    loadTimed,
    saveMeanings,
    saveTimed,
} from '../logic/save';
import { within } from '../logic/spot';
import { Actors } from './actors';
import { Blocks } from './blocks';
import { Bubble } from './bubble';
import { Film } from './film';
import { HoldKey, Key } from './key';
import { Light } from './light';
import { Notebook } from './notebook';
import { Notice } from './notice';
import { Obstacles } from './obstacles';
import { Pin } from './pin';
import { Toys } from './toys';
import { Weather } from './weather';
import '../../components/journey.css';

/**
 * Pixels drawn for each one of the page: more than one, so small things keep their edges, and no
 * more than a laptop draws 60 times a second (measured at 1920 x 890 on its Intel chip).
 */
const PIXELS = 2_600_000;
const sharp = () =>
    MathUtils.clamp(Math.sqrt(PIXELS / (innerWidth * innerHeight)), 1, 2);
/** Seconds without anything new before Bu thinks aloud. */
const NUDGE = 22;
/** Milliseconds you need to read a line, with its Vietnamese when that is shown. */
const reading = ({ en, vi }: Line, both: boolean) =>
    900 + en.length * 48 + (both ? vi.length * 16 : 0);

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

type GameProps = {
    chapter: Chapter;
    /** The window is too small to play in, for now. */
    small: boolean;
};

export function StreetGame({ chapter, small }: GameProps) {
    const [round, setRound] = useState(0);
    return (
        <Play
            key={round}
            chapter={chapter}
            small={small}
            onAgain={() => {
                chapter.restart();
                setRound(round + 1);
            }}
        />
    );
}

/** What the chapter says about itself, for the screen. */
const shownBy = ({ goal, busy = false, done }: Run) => ({ goal, busy, done });

function Play({
    chapter,
    small,
    onAgain,
}: GameProps & { onAgain: () => void }) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const { film: shots, store, title, Scene, Hud, Clues, Ending } = chapter;
    const [street] = useState(() =>
        createStreet(
            chapter,
            matchMedia('(prefers-reduced-motion: reduce)').matches,
        ),
    );
    const { run } = street;
    const { walk } = run;
    const [shown, setShown] = useState(() => shownBy(run));
    const [sound] = useState(createJourneySound);
    const [noise] = useState(() => createStreetSound(chapter.sound));
    const [muted, setMuted] = useState(loadMuted);
    const [near, setNear] = useState<Target>();
    const [said, setSaid] = useState<Said>();
    const [paper, setPaper] = useState<string>();
    const [open, setOpen] = useState<'notebook' | 'pause'>();
    /** The page the notebook opens at, until it was read. */
    const [help, setHelp] = useState<number>();
    const [taught, setTaught] = useState<Record<string, boolean>>({});
    const [teaching, setTeaching] = useState<Teaching>();
    const [moved, setMoved] = useState(false);
    const [share, setShare] = useState(1);
    const [ended, setEnded] = useState(run.done);
    const [film, setFilm] = useState(() => !!shots && !store.sawFilm());
    /** Browsers play no sound before the first click or key. */
    const [allowed, setAllowed] = useState(
        () => navigator.userActivation?.hasBeenActive ?? false,
    );
    /** The camera is on its way to where you play. */
    const [flying, setFlying] = useState(false);
    const [meanings, setMeanings] = useState(loadMeanings);
    const [news, setNews] = useState<{ news: News; n: number }>();
    const [hidden, setHidden] = useState(false);
    const [timed, setTimed] = useState(loadTimed);
    /** How often the picture went dark. */
    const [blinks, setBlinks] = useState(0);
    /** Bu only thinks it: no voice of the device. */
    const thought = useRef<Line>(undefined);
    /** When something happened last. */
    const last = useRef(0);

    /** With the made voice, or with that of the device until there is one. */
    function speak(line: Line): Promise<unknown> {
        const url = voiceUrl(line.who, line.en);
        if (chapter.unvoiced) hushDevice();
        if (url) return sound.say(url);
        const quiet =
            !chapter.unvoiced ||
            !VOICES[line.who] ||
            line === thought.current ||
            loadMuted();
        if (quiet) return Promise.resolve();
        // Some browsers have no voice and never say so.
        const late = new Promise((done) =>
            setTimeout(done, 2500 + line.en.length * 90),
        );
        return Promise.race([sayOnDevice(line), late]);
    }
    const [talk] = useState(() =>
        createTalk(
            speak,
            (line) =>
                reading(line, loadMeanings() && !run.hidesMeaning?.(line)),
            (now) => {
                run.talks?.(!!now);
                setSaid(now);
            },
            (line) => {
                street.speak(line.who, 0.8 + line.en.length * 0.06);
                director.line?.(line);
            },
        ),
    );
    const [game] = useState<Game>(() => ({
        street,
        run,
        sound,
        noise,
        say: (lines, from) => void talk.play(lines, from),
        tell: (news) => setNews(news && { news, n: walk.clock }),
        blink: () => setBlinks((n) => n + 1),
        end: () => setEnded(true),
        paper: setPaper,
        help: setHelp,
        knows: (key) => setTeaching((now) => (now === key ? undefined : now)),
        built: (text, misses) =>
            keepBuilt({ place: chapter.place, text, misses }),
    }));
    const [director] = useState(() => chapter.direct?.(game) ?? {});

    function refresh() {
        const now = shownBy(run);
        setShown((old) =>
            old.goal?.en === now.goal?.en &&
            old.busy === now.busy &&
            old.done === now.done
                ? old
                : now,
        );
    }
    const hear = useEffectEvent((any: AnyEvent) => {
        // Those of the chapter go past the cases below.
        const event = any as StreetEvent;
        if (!isRoutine(event) && !director.routine?.(event))
            last.current = walk.clock;
        switch (event.type) {
            case 'say':
                if (event.from) street.feel('surprised', 1.1);
                void talk.play(event.lines, event.from);
                break;
            case 'near':
                setNear(event.near);
                break;
            case 'mission':
                run.save();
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
                noise.play(event.toy);
                break;
            case 'effect':
                noise.play(event.name);
                if (event.name === 'slam' || event.name === 'burst')
                    street.camera.shake();
                break;
            case 'landed':
                setFlying(false);
                break;
        }
        director.hear?.(event);
        if (event.type !== 'step') refresh();
    });
    useEffect(() => street.listen((event) => hear(event)), [street]);

    const { place } = chapter;
    useEffect(() => {
        if (shown.done) finishPlace(place);
    }, [shown.done, place]);

    useEffect(() => {
        const start = () => {
            setAllowed(true);
            sound.start();
            sound.setMuted(loadMuted());
            sound.weather(street.map.dry ? 0 : 1);
            noise.start();
            noise.setMuted(loadMuted());
            // You came back in the middle of something.
            if (run.tune) noise.music(run.tune);
        };
        if (navigator.userActivation?.hasBeenActive) start();
        window.addEventListener('keydown', start, { once: true });
        window.addEventListener('pointerdown', start, { once: true });
        const keep = () => run.save();
        window.addEventListener('pagehide', keep);
        return () => {
            window.removeEventListener('keydown', start);
            window.removeEventListener('pointerdown', start);
            window.removeEventListener('pagehide', keep);
            talk.stop();
            hushDevice();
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
    useEffect(() => run.timed?.(timed), [run, timed]);

    /** A new game opens with a look down the street. */
    function begin() {
        if (walk.clock > 0 || !run.isNew) return;
        if (street.map.intro) {
            setFlying(true);
            street.intro();
        }
        if (chapter.opening) void talk.play(chapter.opening);
    }
    function endFilm() {
        store.keepFilm();
        sound.hush();
        noise.music(run.tune, 0.8);
        setFilm(false);
        begin();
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
        if (code === 'KeyN' && !ended) {
            setOpen(open === 'notebook' ? undefined : 'notebook');
            if (open === 'notebook') setHelp(undefined);
        } else if (code === 'Escape') {
            if (open) setOpen(undefined);
            else if (paper) setPaper(undefined);
            else if (!ended) setOpen('pause');
        } else if (open || ended) return;
        else if (code === 'KeyF') {
            walk.toggleTorch();
            sound.effect('light');
        } else if (code === 'KeyE') {
            setTaught((now) => ({ ...now, E: true }));
            setPaper(undefined);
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
        // A chapter may move on with the time alone.
        refresh();
        const { rooms, dry } = street.map;
        const inside = rooms.some(({ area }) => within(area, walk.you));
        sound.weather(dry ? 0 : inside ? 0.35 : 1);
        if (waits || ended || shown.busy || said || !moved) return;
        if (walk.clock - last.current < NUDGE) return;
        last.current = walk.clock;
        thought.current = run.nudge?.();
        if (thought.current) void talk.play([thought.current]);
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
    const clicks = shown.busy || waits || ended;
    const goal = ended ? undefined : shown.goal;

    function toggleMute() {
        sound.start();
        sound.setMuted(!muted);
        noise.setMuted(!muted);
        saveMuted(!muted);
        setMuted(!muted);
    }

    const word = (own: Target['word']) =>
        typeof own === 'string' ? t(`key.${own}`) : own[locale];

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
                <Actors street={street} />
                <Light street={street} />
                <Blocks street={street} />
                <Weather street={street} />
                <Obstacles street={street} />
                <Toys street={street} />
                <Scene street={street} />
                <Ink street={street} share={share} onShare={setShare} />
            </Canvas>

            {near && !shown.busy && !open && !ended && (
                <Pin
                    street={street}
                    // Over it, not on it
                    at={() => ({ ...near, y: near.y + (near.over ?? 0) })}
                >
                    {near.hold ? (
                        <HoldKey hold={near.hold} calm={street.calm}>
                            {(near.tells ?? !taught.E) && word(near.word)}
                        </HoldKey>
                    ) : (
                        <span
                            className={`${plate} flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                        >
                            <Key>E</Key>
                            {(near.tells ?? !taught.E) && word(near.word)}
                        </span>
                    )}
                </Pin>
            )}
            {!moved && !flying && !ended && !film && (
                <Pin street={street} at={() => ({ ...walk.you, y: 1.9 })}>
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
            {teaching && !open && !ended && (
                <Pin street={street} at={() => ({ ...walk.you, y: 1.7 })}>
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
            {Hud && (
                <Hud
                    game={game}
                    paper={paper}
                    covered={still}
                    off={film || ended}
                />
            )}
            {said && (
                <Bubble
                    key={said.n}
                    said={said}
                    street={street}
                    meaning={meanings && !run.hidesMeaning?.(said.line)}
                />
            )}
            {news && !shown.busy && !open && !ended && (
                <Notice
                    key={news.n}
                    news={news.news}
                    onDone={() => setNews(undefined)}
                />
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
                            key={goal.en}
                            data-written
                            className={`${plate} journey-flash bg-[#fbd452] px-4 pt-2 pb-2`}
                        >
                            <span className="block text-[13px] font-semibold">
                                {t('goal.case')}
                            </span>
                            <span className="mt-1 block text-lg leading-tight text-balance">
                                {goal[locale]}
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

            {blinks > 0 && (
                <div
                    // Speech bubbles are counted too.
                    key={`blink ${blinks}`}
                    className="journey-blink pointer-events-none absolute inset-0 z-20 bg-[#1c1236]"
                />
            )}
            {open === 'notebook' && (
                <Notebook
                    grammar={chapter.grammar}
                    page={help}
                    onClose={() => {
                        setOpen(undefined);
                        setHelp(undefined);
                    }}
                >
                    <Clues run={run} />
                </Notebook>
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
                        {shots && (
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
                        )}
                        {run.timed && (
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
                        )}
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
            {ended && <Ending run={run} onAgain={onAgain} />}
            {process.env.NODE_ENV === 'development' && (
                <Probe street={street} />
            )}
            {film && shots && (
                <Film
                    film={shots}
                    title={title[locale]}
                    calm={street.calm}
                    held={small || !allowed}
                    meanings={meanings}
                    say={(line) => void speak(line)}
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
                            {title[locale]}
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
const isRoutine = ({ type }: AnyEvent) => type === 'step' || type === 'near';

/** Where everything is, for a script that plays with real keys. It cannot change anything. */
function Probe({ street }: { street: StreetState }) {
    const text = useRef<HTMLOutputElement>(null);
    const tell = useEffectEvent(() => {
        const { walk } = street.run;
        const { you, near, torch, clock } = walk;
        if (text.current)
            text.current.value = JSON.stringify({
                x: you.x,
                z: you.z,
                air: you.air,
                near,
                torch,
                clock,
                ...street.run.probe?.(),
                scene: street.scene,
                heads: [
                    { ...you, y: you.y + you.air + 0.69 },
                    ...street.heads.values(),
                ].map((head) => head && street.project(head)),
            });
    });
    useEffect(() => {
        const timer = setInterval(() => tell(), 50);
        return () => clearInterval(timer);
    }, []);
    return <output ref={text} data-street hidden />;
}

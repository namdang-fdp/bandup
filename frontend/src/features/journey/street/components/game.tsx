'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MathUtils, PCFShadowMap, type PerspectiveCamera } from 'three';
import { button, plate } from '@/features/town/components/plate';
import { voiceUrl } from '../../components/game';
import { NAMES } from '../../data/cast';
import type { Line } from '../../data/types';
import { createJourneySound } from '../../engine/sound';
import { loadMuted, saveMuted } from '../../logic/progress';
import {
    nudges,
    questionOf,
    questions,
    said as words,
    type ItemId,
} from '../data/mission';
import { inShop, items } from '../data/map';
import type { Event, Near } from '../engine/run';
import { createStreetSound } from '../engine/noise';
import { createStreet, type StreetState } from '../engine/state';
import { createTalk, type Said } from '../engine/talk';
import { fresh, save, type Mission } from '../logic/mission';
import { Actors } from './actors';
import { Blocks } from './blocks';
import { Light } from './light';
import { Notebook, Slip } from './notebook';
import { Props } from './props';
import { Result } from './result';
import { Key, WordBar } from './word-bar';
import '../../components/journey.css';

/** Pixels drawn for each one of the page. */
const SHARP: [number, number] = [1, 1.25];
/** How far you may walk while you think about a question. */
const LEAVE = 3.4;
/** Seconds without anything new before Bu thinks aloud. */
const NUDGE = 22;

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

export function Game() {
    const [round, setRound] = useState(0);
    return (
        <Play
            key={round}
            onAgain={() => {
                save(fresh());
                setRound(round + 1);
            }}
        />
    );
}

function Play({ onAgain }: { onAgain: () => void }) {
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
    const busy = useRef(0);

    const [talk] = useState(() =>
        createTalk(
            (line) => {
                const url = voiceUrl(line.who, line.en);
                return url ? sound.say(url) : Promise.resolve();
            },
            setSaid,
            (line) => {
                street.speak(line.who, 0.8 + line.en.length * 0.06);
                if (line.who === 'nam' && run.answered()) noise.play('jolt');
                if (line === words.start || line === words.ribbon)
                    street.feel('surprised', 1.6);
                if (line === words.why) {
                    street.rideOff();
                    noise.play('engine');
                    street.feel('thinks', 60);
                }
            },
        ),
    );

    const hear = useEffectEvent((event: Event) => {
        if (event.type !== 'step' && event.type !== 'near')
            busy.current = run.clock;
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
                setPicked([]);
                break;
            case 'slip':
                setSlip(true);
                sound.effect('page');
                break;
            case 'mission':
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
                noise.chase(true);
                break;
            case 'caught':
                noise.chase(false);
                sound.effect('clue');
                street.end();
                void talk
                    .play([words.caught, words.why])
                    .then(() => setDone(true));
                break;
        }
    });
    useEffect(() => street.listen((event) => hear(event)), [street]);

    useEffect(() => {
        const start = () => {
            sound.start();
            sound.setMuted(loadMuted());
            sound.weather(1);
            noise.start();
            noise.setMuted(loadMuted());
            // You came back in the middle of the chase.
            if (run.fleeing && run.mission.segment === 'chase')
                noise.chase(true);
        };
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

    useEffect(() => {
        street.pause(!!open);
    }, [street, open]);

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
        if (/^(Key[WASD]|Arrow)/.test(code)) {
            setMoved(true);
            if (!moved && mission.segment === 'trail' && !mission.slip)
                void talk.play([words.start]);
        }
        if (teaching && code.startsWith(teaching === 'F' ? 'KeyF' : teaching))
            setTeaching(undefined);
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (code === 'KeyN' && !done) {
            setOpen(open === 'notebook' ? undefined : 'notebook');
            if (open === 'notebook') setHelp(undefined);
        } else if (code === 'Escape') {
            if (open) setOpen(undefined);
            else if (asking) setAsking(undefined);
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

    /** Slow things: leaving a question behind, and a word when you are stuck. */
    const look = useEffectEvent(() => {
        sound.weather(inShop(run.you) ? 0.35 : 1);
        if (asking) {
            const at = asking === 'ribbon' ? run.nam : items[asking];
            if (Math.hypot(run.you.x - at.x, run.you.z - at.z) > LEAVE)
                setAsking(undefined);
        }
        if (open || done || asking || said || !moved) return;
        if (run.clock - busy.current < NUDGE) return;
        busy.current = run.clock;
        void talk.play([nudgeFor(street)]);
    });
    useEffect(() => {
        const timer = setInterval(() => look(), 400);
        return () => clearInterval(timer);
    }, []);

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
              : near.kind === 'item'
                ? 'look'
                : near.kind === 'toy' && near.toy === 'vendor'
                  ? 'talk'
                  : 'touch');

    return (
        <>
            <Canvas
                flat
                shadows={{ type: PCFShadowMap, autoUpdate: false }}
                dpr={MathUtils.clamp(devicePixelRatio, ...SHARP) * share}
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
                    at={() =>
                        near.kind === 'item' && near.id === 'ribbon'
                            ? { x: run.nam.x, z: run.nam.z, y: 0.25 }
                            : // Over a toy, not on it
                              {
                                  ...near,
                                  y: near.y + (near.kind === 'toy' ? 0.55 : 0),
                              }
                    }
                >
                    <span
                        className={`${plate} flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                    >
                        <Key>E</Key>
                        {!taught.E && t(`key.${label}`)}
                    </span>
                </Pin>
            )}
            {!moved && !done && (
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
            {said && <Bubble key={said.n} said={said} street={street} />}

            {slip && !open && (
                <div className="animate-enter absolute bottom-5 left-5 z-10 max-w-sm">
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
                />
            )}

            <div className="absolute inset-x-4 top-4 z-30 flex items-start gap-2.5 text-[#351d2d]">
                <Link
                    href="/journey/detective-town"
                    className={`${button} bg-[#fff4e6] text-[15px]`}
                >
                    {t('back')}
                </Link>
                {mission.segment === 'shop' && (
                    <p
                        className={`${plate} bg-[#fbd452] px-3 pt-2.5 pb-2 text-[15px]`}
                    >
                        {t('found', { n: mission.solved.length })}
                    </p>
                )}
                <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setOpen('notebook')}
                    className={`${button} ml-auto flex items-center gap-2 text-[15px] ${help === undefined ? 'bg-[#fff4e6]' : 'bg-[#fbd452] motion-safe:animate-bounce'}`}
                >
                    <BookOpen className="size-4" />
                    {t('notebookKey')}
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
        </>
    );
}

function nudgeFor({ run }: StreetState): Line {
    const { segment, slip, solved } = run.mission;
    if (segment === 'trail')
        return slip ? nudges.gate : run.torch ? nudges.prints : nudges.dark;
    if (segment === 'shop')
        return solved.length >= questions.length - 1 && inShop(run.you)
            ? nudges.bag
            : nudges.shop;
    return nudges.chase;
}

/** Keeps something written over a spot of the street. */
function Pin({
    street,
    at,
    children,
}: {
    street: StreetState;
    at: () => { x: number; y: number; z: number };
    children: React.ReactNode;
}) {
    const box = useRef<HTMLDivElement>(null);
    const place = useEffectEvent(() => {
        const spot = street.project(at());
        const own = box.current;
        if (!own || !spot) return;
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
            className="pointer-events-none invisible absolute top-0 left-0 z-10 text-[#351d2d]"
        >
            {children}
        </div>
    );
}

function Bubble({ said, street }: { said: Said; street: StreetState }) {
    const t = useTranslations('journey.street');
    const [open, setOpen] = useState(false);
    const { line, from } = said;
    const { run } = street;
    const at = () => {
        if (from) return from;
        const who = line.who === 'nam' ? run.nam : run.you;
        return { x: who.x, z: who.z, y: 1.65 };
    };
    return (
        <Pin street={street} at={at}>
            <button
                type="button"
                aria-expanded={open}
                title={t('meaning')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setOpen(!open)}
                className={`${plate} journey-pop pointer-events-auto mb-2 block w-max max-w-76 cursor-pointer px-3 pt-2 pb-2 text-left text-lg leading-snug ${line.who === 'bu' ? 'bg-[#ffe3ee]' : 'bg-white'}`}
            >
                <span className="mr-1.5 text-sm text-[#ba4374]">
                    {NAMES[line.who]}
                </span>
                {line.en}
                {open && line.vi && (
                    <span lang="vi" className="block text-base font-medium">
                        {line.vi}
                    </span>
                )}
            </button>
        </Pin>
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
                scene: street.scene,
            });
    });
    useEffect(() => {
        const timer = setInterval(() => tell(), 50);
        return () => clearInterval(timer);
    }, []);
    return <output ref={text} data-street hidden />;
}

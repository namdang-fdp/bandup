'use client';

/** One lesson: a sentence of the chapter before, its rule, the exercises, the words. */
import { ArrowRight, Check, Map as MapIcon, Volume2, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Suspense, use, useEffect, useRef, useState } from 'react';
import { portrait } from '../data/cast';
import type { Lesson } from '../data/lesson';
import type { Line } from '../data/types';
import type { BuMood, Text } from '../data/types';
import { coverView, WORLD } from '../engine/camera';
import { openingLine } from '../logic/lesson';
import { standAt } from '../logic/map';
import { finishPlace, loadPlaces } from '../logic/places';
import { worldOf } from '../worlds';
import { addressOf, type World } from '../worlds/world';
import { Dialogue } from './dialogue';
import { InkButton, Meaning, paper, useGame, useSpeak } from './game';
import { Shell } from './shell';
import { Stage } from './stage';
import { TaskView } from './tasks';
import { cn } from '@/lib/utils';

/** Loaded once: `use` wants the same promise every time. */
const loaded = new Map<string, Promise<{ lesson: Lesson }>>();
function load(world: World, n: string) {
    const key = `${world.id}/${n}`;
    const next = loaded.get(key) ?? world.lessons[n]!();
    loaded.set(key, next);
    return next;
}

/** `id` is one of `WORLDS`, `n` one of its lessons. */
export function LessonPage({ id, n }: { id: string; n: string }) {
    const world = worldOf(id)!;
    return (
        <Shell>
            <Suspense>
                <Loaded world={world} n={n} />
            </Suspense>
        </Shell>
    );
}
function Loaded({ world, n }: { world: World; n: string }) {
    const { lesson } = use(load(world, n));
    return <Play world={world} lesson={lesson} n={n} />;
}

function Play({
    world,
    lesson,
    n,
}: {
    world: World;
    lesson: Lesson;
    n: string;
}) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const map = addressOf(world);
    const t = useTranslations('journey.lesson');
    const tTown = useTranslations('journey');
    const router = useRouter();
    const { sound, calm } = useGame();
    const { scene, rule, exercises, words } = lesson;
    const [{ line, misses }] = useState(() =>
        openingLine(lesson, loadPlaces(world.id).built),
    );
    /** The sentence, the rule, each exercise, the words. */
    const [step, setStep] = useState(0);
    const [feedback, setFeedback] = useState<'right' | 'wrong'>();
    /** A second miss says it again. */
    const [tries, setTries] = useState(0);
    const [mood, setMood] = useState<BuMood | 'talk'>('idle');
    const clock = useRef({ now: 0, since: 0 });
    const panel = useRef<HTMLElement>(null);
    const steps = exercises.length + 3;
    const exercise = exercises[step - 2];
    const title = world.titles[lesson.id][locale];

    useEffect(() => {
        standAt(world.id, lesson.id);
        sound.weather(scene.rain ? 0.4 : 0.1);
    }, [sound, world.id, lesson.id, scene.rain]);

    useEffect(() => {
        panel.current?.scrollTo({ top: 0 });
        // The bubble of the first step takes the focus itself.
        if (step) panel.current?.focus({ preventScroll: true });
    }, [step]);

    function feel(next: BuMood | 'talk') {
        clock.current.since = clock.current.now;
        setMood(next);
    }
    function next() {
        sound.hush();
        globalThis.speechSynthesis?.cancel();
        setFeedback(undefined);
        setTries(0);
        feel(step + 1 === steps - 1 ? 'celebrate' : 'idle');
        setStep(step + 1);
    }

    return (
        <div className="absolute inset-0 flex flex-col sm:landscape:flex-row">
            <Stage
                scene={{
                    kind: 'level',
                    background: `/journey/${scene.background}.webp`,
                    rain: !!scene.rain,
                    actors: scene.actors.map((a) => ({
                        key: a.who,
                        image: portrait(
                            a.who,
                            a.who === line.who ? (line.pose ?? a.pose) : a.pose,
                        ),
                        x: a.x * WORLD.w,
                        y: a.y * WORLD.h,
                        height: a.size * WORLD.h,
                    })),
                }}
                view={(size) =>
                    coverView(size, scene.actors.length ? 0.48 : scene.bu!.x)
                }
                bu={(now) => {
                    clock.current.now = now;
                    const { x, y, size } = scene.bu!;
                    return {
                        x: x * WORLD.w,
                        y: y * WORLD.h,
                        height: size * WORLD.h,
                        pose: {
                            mood,
                            t: calm
                                ? 0
                                : Math.max(0, now - clock.current.since),
                        },
                    };
                }}
                className="h-[30%] min-h-0 shrink-0 sm:landscape:h-auto sm:landscape:flex-1"
            />
            <section
                ref={panel}
                tabIndex={-1}
                aria-label={t('step', { n: step + 1, all: steps })}
                data-step={step}
                className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain border-t-[3px] border-[#3b1d4f] bg-[#2a1745] outline-none sm:landscape:w-[30rem] sm:landscape:flex-none sm:landscape:border-t-0 sm:landscape:border-l-[3px]"
            >
                <div className="mx-auto grid w-full max-w-xl flex-1 content-start gap-4 p-3 pb-6 sm:landscape:px-5 sm:landscape:pt-16">
                    <h1 className="font-heading text-lg leading-tight font-extrabold text-[#fff6e6]">
                        {tTown('map.kind.lesson', { n })} · {title}
                    </h1>
                    <div aria-hidden className="flex gap-1">
                        {Array.from({ length: steps }, (_, i) => (
                            <span
                                key={i}
                                className={cn(
                                    'h-2 flex-1 rounded-full bg-white/20',
                                    i < step && 'bg-[#4fd08a]',
                                    i === step && 'bg-[#fbd452]',
                                )}
                            />
                        ))}
                    </div>
                    {step === 0 && (
                        <>
                            {misses > 0 && (
                                <p className="font-bold text-[#ffd36b]">
                                    {t('missed', { n: misses })}
                                </p>
                            )}
                            <div className="pt-4">
                                <Dialogue
                                    lines={[line]}
                                    onLine={() =>
                                        feel(
                                            line.who === 'bu' ? 'talk' : 'idle',
                                        )
                                    }
                                    onDone={next}
                                />
                            </div>
                        </>
                    )}
                    {step === 1 && <Rule rule={rule} onDone={next} />}
                    {exercise && (
                        <div
                            key={exercise.id}
                            data-task={exercise.id}
                            className={cn(
                                paper,
                                'animate-enter grid gap-3 p-4',
                            )}
                        >
                            {exercise.read && (
                                <>
                                    <p lang="vi" className="font-bold">
                                        {exercise.read.ask}
                                    </p>
                                    <div className="rounded-xl bg-white p-3 text-sm font-semibold">
                                        {exercise.read.from.map((text) => (
                                            <Meaning
                                                key={text.en}
                                                text={text}
                                                className="py-0.5"
                                            />
                                        ))}
                                    </div>
                                </>
                            )}
                            {exercise.hear && (
                                <Hear
                                    line={exercise.hear}
                                    shown={feedback === 'right'}
                                />
                            )}
                            <TaskView
                                task={exercise}
                                done={feedback === 'right'}
                                onAnswer={(right) => {
                                    sound.start();
                                    sound.effect(right ? 'right' : 'wrong');
                                    setFeedback(right ? 'right' : 'wrong');
                                    setTries(tries + 1);
                                    feel(right ? 'happy' : 'confused');
                                }}
                            />
                        </div>
                    )}
                    {step === steps - 1 && (
                        <Words
                            words={words}
                            onDone={() => {
                                finishPlace(world.id, lesson.id);
                                sound.effect('win');
                                router.push(map);
                            }}
                        />
                    )}
                </div>
                {feedback && (
                    <div
                        key={tries}
                        role="status"
                        data-feedback={feedback}
                        className={cn(
                            'animate-enter sticky bottom-0 flex items-center gap-2 px-4 py-3 font-bold',
                            feedback === 'right'
                                ? 'bg-[#bff0c8] text-[#14532d]'
                                : 'bg-[#ffd0d4] text-[#7f1230]',
                        )}
                    >
                        {feedback === 'right' ? (
                            <Check aria-hidden className="size-6 shrink-0" />
                        ) : (
                            <X aria-hidden className="size-6 shrink-0" />
                        )}
                        <p className="flex-1">
                            {feedback === 'right' && (
                                <span className="block">{tTown('right')}</span>
                            )}
                            <span
                                lang="vi"
                                className={
                                    feedback === 'right' ? 'font-medium' : ''
                                }
                            >
                                {exercise?.why}
                            </span>
                        </p>
                        {feedback === 'right' && (
                            <InkButton
                                tone="pink"
                                data-play="next"
                                autoFocus
                                onClick={next}
                                className="flex items-center gap-1"
                            >
                                {tTown('next')}
                                <ArrowRight aria-hidden className="size-4" />
                            </InkButton>
                        )}
                    </div>
                )}
            </section>
            <InkButton
                tone="night"
                data-play="map"
                aria-label={t('map')}
                onClick={() => router.push(map)}
                className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-2 z-20 px-3"
            >
                <MapIcon aria-hidden className="size-5" />
            </InkButton>
        </div>
    );
}

/** Only the sound, until you are right or nothing can read it aloud. */
function Hear({ line, shown }: { line: Line; shown: boolean }) {
    const t = useTranslations('journey');
    const speak = useSpeak();
    const [silent, setSilent] = useState(false);
    return (
        <div className="grid gap-2">
            <InkButton
                data-play="hear"
                onClick={async () => setSilent(!(await speak(line)))}
                className="flex items-center gap-2 justify-self-start"
            >
                <Volume2 aria-hidden className="size-5" />
                {t('lesson.listen')}
            </InkButton>
            {silent && (
                <p role="status" className="text-sm font-bold text-[#7a4f8f]">
                    {t('noVoice')}
                </p>
            )}
            {(shown || silent) && (
                <Meaning text={line} className="text-lg font-bold" />
            )}
        </div>
    );
}

function Rule({ rule, onDone }: { rule: Lesson['rule']; onDone: () => void }) {
    const t = useTranslations('journey.lesson');
    return (
        <div className={cn(paper, 'animate-enter grid gap-3 p-4')}>
            <h2 className="font-heading text-xl font-extrabold">{t('rule')}</h2>
            {rule.text.map((text) => (
                <p
                    key={text}
                    lang="vi"
                    className="leading-relaxed font-semibold"
                >
                    {text}
                </p>
            ))}
            <div className="grid gap-2">
                {rule.pair.map((text, i) => (
                    <div
                        key={text.en}
                        className={cn(
                            'rounded-xl border-l-[6px] bg-white p-3',
                            i ? 'border-[#1d7a72]' : 'border-[#e8468c]',
                        )}
                    >
                        <Meaning text={text} className="text-lg font-bold" />
                    </div>
                ))}
            </div>
            <InkButton
                tone="pink"
                data-play="next"
                onClick={onDone}
                className="justify-self-end"
            >
                {t('try')}
            </InkButton>
        </div>
    );
}

function Words({ words, onDone }: { words: Text[]; onDone: () => void }) {
    const t = useTranslations('journey');
    const speak = useSpeak();
    const [silent, setSilent] = useState(false);
    return (
        <div className={cn(paper, 'animate-enter grid gap-3 p-4')}>
            <h2 className="font-heading text-xl font-extrabold">
                {t('lesson.words')}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
                {words.map(({ en, vi }) => (
                    <li key={en}>
                        <InkButton
                            data-play="word"
                            aria-label={t('lesson.hear', { word: en, vi })}
                            onClick={async () =>
                                setSilent(!(await speak({ who: 'bu', en })))
                            }
                            className="flex w-full items-center gap-2"
                        >
                            <span className="flex-1">
                                <span lang="en" className="block">
                                    {en}
                                </span>
                                <span
                                    lang="vi"
                                    className="block text-sm font-semibold text-[#7a4f8f]"
                                >
                                    {vi}
                                </span>
                            </span>
                            <Volume2 aria-hidden className="size-5 shrink-0" />
                        </InkButton>
                    </li>
                ))}
            </ul>
            {silent && (
                <p role="status" className="text-sm font-bold text-[#7a4f8f]">
                    {t('noVoice')}
                </p>
            )}
            <InkButton
                tone="pink"
                data-play="finish"
                onClick={onDone}
                className="justify-self-end"
            >
                {t('lesson.finish')}
            </InkButton>
        </div>
    );
}

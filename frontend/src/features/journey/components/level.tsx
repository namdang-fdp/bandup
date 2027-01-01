'use client';

/**
 * Inside one place: people talk, the player plays, a clue is pinned, a question is
 * left hanging. On the boss, three shields; without them the Fox laughs and Bu
 * practises the round that was lost.
 */
import { ArrowRight, Check, Shield, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type {
    BuMood,
    Clue,
    Level,
    Line,
    Pose,
    Suspect,
    Task,
} from '../data/types';
import { WORLD, coverView, type Size } from '../engine/camera';
import type { StageBu, StageScene } from '../engine/stage';
import { DeskView } from './desks';
import { Dialogue } from './dialogue';
import { InkButton, Meaning, paper, useGame } from './game';
import { Stage } from './stage';
import { TaskView, type Answer } from './tasks';
import { cn } from '@/lib/utils';

type Phase =
    | 'intro'
    | 'warmup'
    | 'explain'
    | 'play'
    | 'reply'
    | 'hook'
    | 'clue'
    | 'lost'
    | 'practice';

type Acting = {
    poses: Record<string, Pose>;
    lit: string[];
    hop: number;
    shake: number;
    mood: BuMood | 'talk';
    since: number;
};

export function LevelView({
    level,
    clues,
    onDone,
}: {
    level: Level;
    clues: Record<string, Clue>;
    /** With the ids of the questions missed. */
    onDone: (wrong: string[]) => void;
}) {
    const t = useTranslations('journey');
    const { sound, calm } = useGame();
    const [phase, setPhase] = useState<Phase>('intro');
    const [at, setAt] = useState(0);
    const [solved, setSolved] = useState<Task[]>([]);
    const [done, setDone] = useState(false);
    const [reply, setReply] = useState<Line[]>([]);
    const [feedback, setFeedback] = useState<'right' | 'wrong'>();
    const [shields, setShields] = useState(3);
    /** Which round of the boss was lost. */
    const [lost, setLost] = useState(0);
    /** Counts fights, so a new one starts clean. */
    const [fight, setFight] = useState(0);
    const wrong = useRef(new Set<string>());
    const warmupMissed = useRef(false);
    const panel = useRef<HTMLDivElement>(null);
    const clock = useRef(0);
    /** Where a narrow screen looks: at whoever speaks, from 0 to 1 across. */
    const gaze = useRef<{ to?: number; at?: number }>({});
    const [acting, setActing] = useState<Acting>({
        poses: {},
        lit: [],
        hop: 0,
        shake: 0,
        mood: 'idle',
        since: 0,
    });

    const boss = level.desk.type === 'trial';
    const warming = phase === 'warmup';
    const list = warming ? level.warmup!.tasks : level.tasks;
    const task =
        phase === 'practice'
            ? level.practice?.[lost]
            : phase === 'play' || phase === 'warmup' || phase === 'reply'
              ? list[at]
              : undefined;
    const talking = phase === 'intro' || phase === 'hook';
    // Desks made of cards to read get half of a wide screen.
    const cards =
        level.desk.type === 'documents' || level.desk.type === 'board';
    // These need the height of a phone more than the scene does.
    const tall = task?.type === 'letter' || (boss && phase === 'play');

    useEffect(() => {
        sound.weather(level.scene.rain ? 0.6 : 0.15);
    }, [sound, level]);

    useEffect(() => {
        panel.current?.scrollTo({ top: 0 });
    }, [phase, at]);

    const act = (change: Partial<Acting>) =>
        setActing((a) => ({ ...a, since: clock.current, ...change }));

    function onLine(line: Line) {
        gaze.current.to =
            line.who === 'bu'
                ? level.scene.bu?.x
                : level.scene.actors.find((a) => a.who === line.who)?.x;
        setActing((a) => ({
            ...a,
            since: clock.current,
            mood: line.bu ?? (line.who === 'bu' ? 'talk' : 'idle'),
            poses: line.pose ? { ...a.poses, [line.who]: line.pose } : a.poses,
            hop: line.who === 'bu' ? a.hop : a.hop + 1,
        }));
    }

    function advance() {
        setFeedback(undefined);
        setDone(false);
        setReply([]);
        act({ mood: 'idle' });
        if (phase === 'practice') return startFight();
        if (warming) {
            if (at + 1 < list.length) return setAt(at + 1);
            setAt(0);
            // All three at first go: no explanation needed.
            return setPhase(warmupMissed.current ? 'explain' : 'play');
        }
        setSolved((s) => (task ? [...s, task] : s));
        if (at + 1 < level.tasks.length) {
            setAt(at + 1);
            setPhase('play');
        } else if (level.hook.length) setPhase('hook');
        else finish();
    }

    function finish() {
        if (level.clues.length) {
            sound.effect('clue');
            act({ mood: 'celebrate' });
            setPhase('clue');
        } else onDone([...wrong.current]);
    }

    function startFight() {
        setShields(3);
        setAt(0);
        setSolved([]);
        setFight((f) => f + 1);
        setPhase('play');
    }

    const onAnswer: Answer = (right, then) => {
        if (done || !task) return;
        sound.start();
        if (!right) {
            sound.effect('wrong');
            wrong.current.add(task.id);
            warmupMissed.current ||= warming;
            setFeedback('wrong');
            act({ mood: 'confused', shake: acting.shake + 1 });
            if (boss && phase === 'play') {
                setShields(shields - 1);
                if (shields <= 1) {
                    sound.effect('lose');
                    setLost(at);
                    setFeedback(undefined);
                    act({
                        mood: 'sad',
                        poses: { ...acting.poses, fox: 'laugh' },
                    });
                    setPhase('lost');
                }
            }
            return;
        }
        sound.effect(task.type === 'sort' ? 'stamp' : boss ? 'light' : 'right');
        setDone(true);
        setFeedback('right');
        setReply(then ?? task.reply ?? []);
        const light =
            task.type === 'match'
                ? task.light
                : task.type === 'evidence'
                  ? task.suspect
                  : undefined;
        act({
            mood: 'happy',
            hop: acting.hop + 1,
            lit: light ? [...acting.lit, light] : acting.lit,
        });
    };

    function onward() {
        if (reply.length && phase !== 'reply') {
            setFeedback(undefined);
            setPhase('reply');
            return;
        }
        advance();
    }

    const scene: StageScene = {
        kind: 'level',
        background: `/journey/${level.scene.background}.webp`,
        rain: !!level.scene.rain,
        actors: level.scene.actors.map((a) => ({
            key: a.who,
            image: `/journey/${a.who}-${acting.poses[a.who] ?? a.pose}.webp`,
            x: a.x * WORLD.w,
            y: a.y * WORLD.h,
            height: a.size * WORLD.h,
            dim: a.dim && !acting.lit.includes(a.who as Suspect),
            hop: acting.hop,
            shake: acting.shake,
        })),
    };

    const bu = (now: number): StageBu | null => {
        clock.current = now;
        const home = level.scene.bu;
        if (!home) return null;
        return {
            x: home.x * WORLD.w,
            y: home.y * WORLD.h,
            height: home.size * WORLD.h,
            pose: { mood: acting.mood, t: Math.max(0, now - acting.since) },
        };
    };

    /** A wide screen shows everybody; a narrow one turns to the speaker. */
    const view = (size: Size) => {
        const home = level.scene.focus ?? 0.5;
        const wide = coverView(size, home);
        const xs = level.scene.actors.map((a) => a.x);
        if (level.scene.bu) xs.push(level.scene.bu.x);
        const fits = xs.every(
            (x) =>
                x * WORLD.w > wide.x + 130 &&
                x * WORLD.w < wide.x + wide.w - 130,
        );
        const to = fits || !talking ? home : (gaze.current.to ?? home);
        gaze.current.at ??= to;
        gaze.current.at += (to - gaze.current.at) * (calm ? 1 : 0.07);
        return coverView(size, gaze.current.at);
    };

    const explain = level.warmup?.explain ?? [];
    const quiet = talking || phase === 'lost';

    return (
        <div
            className={cn(
                'absolute inset-0 flex flex-col',
                !quiet && 'lg:flex-row',
            )}
        >
            <Stage
                scene={scene}
                view={view}
                bu={bu}
                className={cn(
                    'min-h-0 transition-[height] duration-500',
                    quiet
                        ? 'flex-1'
                        : cn(
                              'shrink-0 lg:h-auto lg:flex-1',
                              tall ? 'h-[22%]' : 'h-[34%]',
                          ),
                )}
            />
            <section
                ref={panel}
                aria-label={level.title.en}
                className={cn(
                    'relative min-h-0 overflow-y-auto overscroll-contain border-[#3b1d4f] bg-[#2a1745] p-3',
                    quiet
                        ? 'max-h-[60%] shrink-0 border-t-[3px]'
                        : cn(
                              'flex-1 lg:flex-none lg:border-l-[3px] lg:p-5',
                              cards ? 'lg:w-1/2' : 'lg:w-[30rem]',
                          ),
                )}
            >
                <div
                    className={cn(
                        'mx-auto grid gap-3 pt-3',
                        cards ? 'max-w-2xl' : 'max-w-xl',
                        quiet ? 'pb-1 lg:max-w-2xl' : 'pb-6 lg:pt-14',
                    )}
                >
                    {phase === 'intro' && (
                        <Dialogue
                            key="intro"
                            lines={level.intro}
                            onLine={onLine}
                            onDone={() => {
                                act({ mood: 'idle' });
                                setPhase(level.warmup ? 'warmup' : 'play');
                            }}
                        />
                    )}
                    {phase === 'hook' && (
                        <Dialogue
                            key="hook"
                            lines={level.hook}
                            onLine={onLine}
                            onDone={finish}
                        />
                    )}
                    {phase === 'explain' && (
                        <div
                            className={cn(
                                paper,
                                'animate-enter grid gap-3 p-4',
                            )}
                        >
                            <h2 className="font-heading text-xl font-extrabold">
                                {t('explain')}
                            </h2>
                            {explain.map((e) => (
                                <div
                                    key={e.en}
                                    className="rounded-xl bg-white p-3"
                                >
                                    <p lang="en" className="font-bold">
                                        {e.en}
                                    </p>
                                    <p
                                        lang="vi"
                                        className="text-sm font-semibold text-[#7a4f8f]"
                                    >
                                        {e.vi}
                                    </p>
                                </div>
                            ))}
                            <InkButton
                                tone="pink"
                                data-play="next"
                                onClick={() => setPhase('play')}
                                className="justify-self-end"
                            >
                                {t('gotIt')}
                            </InkButton>
                        </div>
                    )}
                    {(task || (boss && !talking && phase !== 'lost')) && (
                        <div key={fight} className="grid gap-3">
                            {!warming && phase !== 'practice' && (
                                <DeskView
                                    level={level}
                                    desk={level.desk}
                                    task={task}
                                    solved={solved}
                                    done={done}
                                    onAnswer={onAnswer}
                                    shields={shields}
                                />
                            )}
                            {(warming || phase === 'practice') && (
                                <p className="font-heading w-fit rounded-full bg-[#ffd36b] px-3 py-0.5 text-sm font-extrabold text-[#3b1d4f]">
                                    {warming
                                        ? t('warmup', { n: at + 1 })
                                        : t('practice')}
                                </p>
                            )}
                            {phase === 'reply' ? (
                                <Dialogue
                                    key={task!.id}
                                    lines={reply}
                                    onLine={onLine}
                                    onDone={advance}
                                />
                            ) : (
                                task && (
                                    <div
                                        key={task.id}
                                        data-task={task.id}
                                        data-type={task.type}
                                        className={cn(
                                            paper,
                                            'animate-enter grid gap-3 p-4',
                                        )}
                                    >
                                        <TaskView
                                            task={task}
                                            onAnswer={onAnswer}
                                            done={done}
                                        />
                                    </div>
                                )
                            )}
                        </div>
                    )}
                    {phase === 'lost' && (
                        <div
                            className={cn(
                                paper,
                                'animate-enter grid justify-items-center gap-3 p-5 text-center',
                            )}
                        >
                            <h2 className="font-heading text-2xl font-extrabold">
                                {t('lost.title')}
                            </h2>
                            <Meaning
                                text={{
                                    en: 'Ha ha! So close, detective. Come back when your guard is stronger.',
                                    vi: 'Ha ha! Suýt nữa thì được, thám tử. Luyện thêm rồi quay lại nhé.',
                                }}
                                className="text-center text-lg font-bold"
                            />
                            <p className="font-semibold text-[#7a4f8f]">
                                {t('lost.round', { n: lost + 1 })}
                            </p>
                            <InkButton
                                tone="pink"
                                data-play="next"
                                onClick={() => {
                                    act({
                                        mood: 'think',
                                        poses: {
                                            ...acting.poses,
                                            fox: 'smirk',
                                        },
                                    });
                                    setDone(false);
                                    setFeedback(undefined);
                                    setPhase('practice');
                                }}
                            >
                                {t('lost.practise')}
                            </InkButton>
                        </div>
                    )}
                </div>
                {feedback && task && phase !== 'reply' && (
                    <div
                        role="status"
                        data-feedback={feedback}
                        className={cn(
                            'animate-enter sticky bottom-0 -mx-3 -mb-3 flex items-center gap-2 px-4 py-3 font-extrabold lg:-mx-5 lg:-mb-5',
                            feedback === 'right'
                                ? 'bg-[#bff0c8] text-[#14532d]'
                                : 'bg-[#ffd0d4] text-[#7f1230]',
                        )}
                    >
                        {feedback === 'right' ? (
                            <Check className="size-6" />
                        ) : boss && phase === 'play' ? (
                            <Shield className="size-6" />
                        ) : (
                            <X className="size-6" />
                        )}
                        <span className="flex-1">
                            {feedback === 'right'
                                ? t('right')
                                : boss && phase === 'play'
                                  ? t('shieldLost', { n: shields })
                                  : t('wrong')}
                        </span>
                        {feedback === 'right' && (
                            <InkButton
                                tone="pink"
                                data-play="next"
                                autoFocus
                                onClick={onward}
                                className="flex items-center gap-1"
                            >
                                {t('next')}
                                <ArrowRight className="size-4" />
                            </InkButton>
                        )}
                    </div>
                )}
            </section>
            {phase === 'clue' && (
                <ClueFound
                    clues={level.clues.map((id) => clues[id])}
                    onDone={() => onDone([...wrong.current])}
                />
            )}
        </div>
    );
}

/** The new clues, big, before they go to the board. */
function ClueFound({ clues, onDone }: { clues: Clue[]; onDone: () => void }) {
    const t = useTranslations('journey');
    const [leaving, setLeaving] = useState(false);
    const { calm } = useGame();
    return (
        <div
            role="dialog"
            aria-modal
            aria-label={t('clue')}
            className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-[#160a2a]/80 p-4"
        >
            <div className="grid w-full max-w-md justify-items-center gap-4">
                <h2 className="font-heading animate-enter text-3xl font-extrabold text-[#ffd36b]">
                    {t('clue')}
                </h2>
                <div
                    className={cn(
                        'flex flex-wrap justify-center gap-3',
                        leaving && 'journey-fly',
                    )}
                >
                    {clues.map((clue, i) => (
                        <div
                            key={clue.id}
                            className={cn(
                                paper,
                                'journey-pop grid justify-items-center gap-1 p-3 text-center',
                                clues.length > 1 ? 'w-40' : 'w-64',
                            )}
                            style={{
                                animationDelay: `${i * 160}ms`,
                                rotate: `${i % 2 ? 2 : -2}deg`,
                            }}
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={`/journey/${clue.image}.webp`}
                                alt=""
                                className="h-24 w-full object-contain"
                            />
                            <p
                                lang="en"
                                className="font-heading font-extrabold"
                            >
                                {clue.title.en}
                            </p>
                            <Meaning
                                text={clue.text}
                                className="text-center text-sm font-semibold"
                            />
                        </div>
                    ))}
                </div>
                <InkButton
                    tone="pink"
                    data-play="next"
                    autoFocus
                    onClick={() => {
                        if (calm) return onDone();
                        setLeaving(true);
                        setTimeout(onDone, 550);
                    }}
                >
                    {t('pin')}
                </InkButton>
            </div>
        </div>
    );
}

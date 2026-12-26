'use client';

import {
    Captions,
    CaptionsOff,
    Check,
    Mic,
    MicOff,
    Timer,
    WifiOff,
    X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { Bu } from '@/components/bu';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { Session } from '../api/speaking';
import { useRoom, type RoomControls } from '../hooks/use-room';
import { clockText, useSeconds } from '../hooks/use-seconds';
import { isOpen, useSession } from '../hooks/use-sessions';
import type { Card as CardState } from '../room/protocol';
import { canDraw } from '../stage/support';
import type { StageHandle } from '../stage/stage';
import { usePreferences } from '../utils/preferences';
import { Meter } from './meter';

// Only this page loads three.
const Stage = dynamic(
    () => import('../stage/stage').then(({ Stage }) => Stage),
    { ssr: false },
);
const FOLDER = '/speaking/exam';
const panel =
    'bg-card/90 supports-backdrop-filter:bg-card/80 rounded-3xl shadow-lg backdrop-blur-xl';

/** The way to the result, or into the room while the session is open. */
export function Room({
    id,
    next,
}: {
    id: string;
    /** Where to go afterwards. A mock exam goes on somewhere else than to the result. */
    next?: string;
}) {
    const result = next ?? `/speaking/${id}`;
    const t = useTranslations('speaking');
    const router = useRouter();
    const session = useSession(id, false);
    const over = session.data && !isOpen(session.data);
    // Someone comes back with an old link, or with the back button.
    const [entered, setEntered] = useState(false);
    useEffect(() => {
        if (over && !entered) router.replace(result);
    }, [over, entered, router, result]);
    return (
        <OpenPage
            bare
            query={session}
            back={{ href: '/speaking', text: t('title') }}
        >
            {(data) =>
                over && !entered ? null : (
                    <OpenRoom
                        session={data}
                        next={result}
                        exit={next ?? '/speaking'}
                        onEnter={() => setEntered(true)}
                    />
                )
            }
        </OpenPage>
    );
}

function OpenRoom({
    session,
    next,
    exit,
    onEnter,
}: {
    session: Session;
    next: string;
    /** For who leaves without a result: too early, or without a connection. */
    exit: string;
    onEnter: () => void;
}) {
    const t = useTranslations('speaking.room');
    const text = useExamText();
    const router = useRouter();
    const room = useRoom(session.id);
    const { state, started } = room;
    const { captions, setCaptions } = usePreferences();
    const [leaving, setLeaving] = useState(false);
    const model = session.examiner?.modelUrl ?? null;

    // The stage is asked for once: later links to the same file would load it again.
    const [drawn, setDrawn] = useState<'loading' | 'ready' | 'none'>(() =>
        model && canDraw() ? 'loading' : 'none',
    );
    const [face] = useState(model);
    const [share, setShare] = useState(0);
    const [still] = useState(
        () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    const stage = useRef<StageHandle>(null);
    const greeted = useRef(false);
    const phase = state?.phase;
    useEffect(() => {
        const goodbye = phase === 'ENDED' && state?.reason === 'COMPLETED';
        if ((phase === 'SAYING' && !greeted.current) || goodbye) {
            greeted.current = true;
            stage.current?.play('greet');
        }
    }, [phase, state?.reason]);
    const onReady = useCallback((handle: StageHandle) => {
        stage.current = handle;
        setDrawn('ready');
    }, []);
    const onFail = useCallback(() => setDrawn('none'), []);

    useKeys(room, () => setLeaving(true));

    const showText = captions || state?.line?.audio === null;
    return (
        <main className="relative flex h-svh flex-col overflow-clip bg-[#d9cdbf]">
            <Image
                src={`${FOLDER}/still.webp`}
                alt=""
                fill
                priority
                sizes="100vw"
                className={cn(
                    'object-cover contrast-[1.06] saturate-[1.12]',
                    drawn === 'none' ? 'scale-105 blur-md' : '',
                )}
            />
            {drawn !== 'none' && (
                <div
                    className={cn(
                        'absolute inset-0 contrast-[1.06] saturate-[1.12] transition-opacity duration-700 motion-reduce:duration-0',
                        drawn === 'ready' ? '' : 'opacity-0',
                    )}
                >
                    <Stage
                        folder={FOLDER}
                        model={face}
                        cue={room.cue}
                        still={still}
                        onShare={setShare}
                        onReady={onReady}
                        onFail={onFail}
                    />
                </div>
            )}
            {drawn === 'none' && (
                <div className="absolute inset-x-0 top-[13%] flex justify-center md:top-[18%]">
                    <Bu className="h-[24svh] max-h-72 md:h-[34svh]" />
                </div>
            )}

            <header className="relative z-10 flex flex-wrap items-center gap-2 p-3 md:p-4">
                <Button
                    variant="outline"
                    size="icon"
                    className="border-transparent shadow-lg"
                    aria-label={t('leave')}
                    onClick={() => setLeaving(true)}
                >
                    <X className="size-5" />
                </Button>
                <div className={cn(panel, 'min-w-0 rounded-full px-5 py-2.5')}>
                    <h1 className="truncate font-sans text-base font-extrabold">
                        {session.testTitle}
                    </h1>
                </div>
                <div className="ml-auto flex items-center gap-2">
                    {!!state && state.parts.length > 1 && (
                        <ol
                            className={cn(
                                panel,
                                'flex gap-1 rounded-full p-1.5 max-md:hidden',
                            )}
                        >
                            {state.parts.map(({ number, code }) => {
                                const now = state.part?.number ?? 0;
                                return (
                                    <li
                                        key={number}
                                        aria-current={
                                            number === now ? 'step' : undefined
                                        }
                                        className={cn(
                                            'flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold',
                                            number < now &&
                                                'bg-success-soft text-success',
                                            number === now &&
                                                'bg-skill-speaking text-white',
                                        )}
                                    >
                                        {number < now && (
                                            <Check
                                                aria-label={t('partDone')}
                                                className="size-4"
                                            />
                                        )}
                                        {text.part(code, false)}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                    <Clock
                        // An exam counts its parts, practice only the whole session.
                        end={state?.ends.part ?? state?.ends.session ?? null}
                        label={t(state?.ends.part ? 'partLeft' : 'sessionLeft')}
                    />
                    <Button
                        variant="outline"
                        size="icon"
                        className="border-transparent shadow-lg"
                        aria-pressed={captions}
                        aria-label={t('captions')}
                        onClick={() => setCaptions(!captions)}
                    >
                        {captions ? (
                            <Captions className="size-5" />
                        ) : (
                            <CaptionsOff className="size-5" />
                        )}
                    </Button>
                </div>
            </header>

            <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-end gap-3 p-3 md:p-4">
                {state?.part?.card && phase !== 'ENDED' && (
                    <TaskCard card={state.part.card} />
                )}
                <div className="mx-auto grid w-full max-w-3xl gap-3">
                    <Troubles room={room} />
                    {started && state && phase !== 'ENDED' && (
                        <Talk room={room} showText={showText} />
                    )}
                </div>
            </div>

            {!started && phase !== 'ENDED' && !stopped(room) && (
                <Door
                    session={session}
                    room={room}
                    loading={drawn === 'loading'}
                    share={share}
                    onStart={() => {
                        onEnter();
                        void room.start();
                    }}
                />
            )}
            <Finish session={session} room={room} next={next} />

            <AlertDialog open={leaving} onOpenChange={setLeaving}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('leaveTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(started ? 'leaveText' : 'leaveEarly')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('stay')}</AlertDialogCancel>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                setLeaving(false);
                                // Also before the start: the room is free for the next session at once.
                                const told = room.leave();
                                if (!started || !told) router.push(exit);
                            }}
                        >
                            {t('leaveNow')}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </main>
    );
}

const stopped = ({ trouble }: RoomControls) =>
    trouble === 'gone' || trouble === 'replaced';

/** Space is the big button, Escape is the door. */
function useKeys(room: RoomControls, onLeave: () => void) {
    const { begin, done, started, state } = room;
    const phase = state?.phase;
    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement;
            // A button that has the focus is pressed by the same key.
            if (
                event.repeat ||
                target.closest('button, a, input, [role=alertdialog]')
            )
                return;
            if (event.key === 'Escape') onLeave();
            if (event.key !== ' ' || !started) return;
            event.preventDefault();
            if (phase === 'PREPARING') begin();
            if (phase === 'LISTENING') done();
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    });
}

function Clock({ end, label }: { end: number | null; label: string }) {
    const seconds = useSeconds(end);
    if (seconds === null) return null;
    return (
        <p
            role="timer"
            aria-label={label}
            className={cn(
                panel,
                'flex h-11 items-center gap-2 rounded-full px-4 font-mono text-lg font-bold tabular-nums',
                seconds <= 30 && 'text-destructive',
            )}
        >
            <Timer aria-hidden className="size-5" />
            {clockText(seconds)}
        </p>
    );
}

/** What the learner has to talk about. */
function TaskCard({ card }: { card: CardState }) {
    const t = useTranslations('speaking.room');
    const known = ['Situation', 'Topic', 'Your topic'].includes(card.title);
    return (
        <section
            aria-label={t('card')}
            className={cn(
                panel,
                'max-h-[32svh] w-full overflow-y-auto p-5 md:absolute md:top-0 md:left-4 md:max-h-[calc(100%-11rem)] md:w-[21rem]',
            )}
        >
            <h2 className="text-muted-foreground font-sans text-sm font-extrabold">
                {known ? t(`cardTitle.${card.title as 'Topic'}`) : card.title}
            </h2>
            <div lang="en" className="mt-2 grid gap-3 font-semibold">
                <p className="text-pretty whitespace-pre-line">{card.text}</p>
                {card.options.length > 0 && (
                    <ol className="grid gap-2">
                        {card.options.map((option, i) => (
                            <li
                                key={option}
                                className="flex gap-3 rounded-2xl border-2 px-3 py-2.5"
                            >
                                <span className="border-input grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs font-extrabold">
                                    {i + 1}
                                </span>
                                {option}
                            </li>
                        ))}
                    </ol>
                )}
                {card.ideas.length > 0 && (
                    <ul className="marker:text-skill-speaking grid list-disc gap-1.5 pl-5">
                        {card.ideas.map((idea) => (
                            <li key={idea}>{idea}</li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

/** What is said, whose turn it is, and the one button that matters. */
function Talk({ room, showText }: { room: RoomControls; showText: boolean }) {
    const t = useTranslations('speaking.room');
    const { state, begin, done, level } = room;
    const { phase, line, heard, ends, mode } = state!;
    const left = useSeconds(ends.phase);
    const silence = useSeconds(ends.silence);
    const listening = phase === 'LISTENING';
    const preparing = phase === 'PREPARING';
    return (
        <div className={cn(panel, 'grid gap-3 p-4 md:px-6 md:py-5')}>
            {showText && line && (
                <p
                    lang="en"
                    className="max-h-[22svh] overflow-y-auto text-lg leading-snug font-bold text-pretty"
                >
                    <span className="sr-only">{t('examinerSays')} </span>
                    {line.text}
                </p>
            )}
            {mode === 'PRACTICE' && (listening || heard) && (
                <p
                    lang="en"
                    className="bg-skill-speaking-soft max-h-[16svh] overflow-y-auto rounded-2xl px-4 py-2.5 font-semibold empty:hidden"
                >
                    {heard}
                </p>
            )}
            <div className="flex min-h-13 items-center gap-4">
                <span
                    className={cn(
                        'grid size-11 shrink-0 place-items-center rounded-full transition-colors',
                        listening
                            ? 'bg-skill-speaking text-white'
                            : 'bg-muted text-muted-foreground',
                    )}
                >
                    {listening ? (
                        <Meter level={level} className="h-5 gap-[3px] *:w-1" />
                    ) : (
                        <MicOff aria-hidden className="size-5" />
                    )}
                </span>
                <div className="min-w-0 flex-1">
                    <p role="status" className="font-extrabold">
                        {t(`phase.${phase}`)}
                    </p>
                    {(listening || preparing) && (
                        <p className="text-muted-foreground text-sm font-semibold tabular-nums">
                            {listening && silence !== null
                                ? t('silence', { seconds: silence })
                                : left !== null &&
                                  t(preparing ? 'prepareLeft' : 'answerLeft', {
                                      time: clockText(left),
                                  })}
                        </p>
                    )}
                </div>
                {(listening || preparing) && (
                    <Button
                        size="lg"
                        onClick={preparing ? begin : done}
                        className="max-md:px-5"
                    >
                        {t(preparing ? 'begin' : 'done')}
                        <kbd className="rounded-md bg-white/20 px-1.5 py-0.5 font-sans text-xs max-md:hidden">
                            {t('space')}
                        </kbd>
                    </Button>
                )}
            </div>
        </div>
    );
}

function Troubles({ room }: { room: RoomControls }) {
    const t = useTranslations('speaking.room');
    const mic = useTranslations('speaking.mic');
    const { trouble, micProblem, retryMic, started, state } = room;
    if (state?.phase === 'ENDED') return null;
    return (
        <div aria-live="polite" className="grid gap-3 empty:hidden">
            {trouble === 'lost' && (
                <p
                    className={cn(
                        panel,
                        'flex items-center gap-3 px-5 py-3 font-bold',
                    )}
                >
                    <WifiOff aria-hidden className="text-warning size-5" />
                    {t('lost')}
                </p>
            )}
            {started && micProblem && (
                <div className={cn(panel, 'flex items-center gap-3 p-3')}>
                    <div className="min-w-0 flex-1">
                        <FormError>{mic(`problem.${micProblem}`)}</FormError>
                    </div>
                    <Button variant="outline" onClick={() => void retryMic()}>
                        {t('retryMic')}
                    </Button>
                </div>
            )}
        </div>
    );
}

/** Over the whole room, before it begins and after it is over. */
function Curtain({ children }: { children: ReactNode }) {
    return (
        <div className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-[#351d2d]/35 p-4">
            <div className="bg-card grid w-full max-w-md justify-items-center gap-4 rounded-3xl p-7 text-center shadow-lg">
                {children}
            </div>
        </div>
    );
}

function Door({
    session,
    room,
    loading,
    share,
    onStart,
}: {
    session: Session;
    room: RoomControls;
    loading: boolean;
    share: number;
    onStart: () => void;
}) {
    const t = useTranslations('speaking.room');
    const mic = useTranslations('speaking.mic');
    const { micProblem } = room;
    const [pressed, setPressed] = useState(false);
    const waiting = !room.state;
    return (
        <Curtain>
            <h2 className="text-3xl">{t('readyTitle')}</h2>
            <p className="text-muted-foreground font-semibold text-pretty">
                {t(session.mode === 'EXAM' ? 'readyExam' : 'readyPractice')}
            </p>
            {loading && (
                <div className="grid w-full gap-2">
                    <Progress
                        value={share * 100}
                        aria-label={t('loading')}
                        className="bg-muted *:bg-skill-speaking h-2"
                    />
                    <p className="text-muted-foreground text-sm font-semibold">
                        {t('loading')}
                    </p>
                </div>
            )}
            {micProblem && (
                <FormError>{mic(`problem.${micProblem}`)}</FormError>
            )}
            <MorphButton
                size="lg"
                className="w-full"
                disabled={loading || waiting}
                phase={pressed && !micProblem ? 'busy' : 'idle'}
                busyLabel={t('asking')}
                onClick={() => {
                    setPressed(true);
                    onStart();
                }}
            >
                <Mic aria-hidden className="size-5" />
                {t('start')}
            </MorphButton>
            <p className="text-muted-foreground text-sm font-semibold text-pretty">
                {t('keys')}
            </p>
        </Curtain>
    );
}

/** Milliseconds to read the last words before the result opens. */
const PAUSE = 2_500;

function Finish({
    session,
    room,
    next,
}: {
    session: Session;
    room: RoomControls;
    next: string;
}) {
    const t = useTranslations('speaking.room');
    const router = useRouter();
    const reason = room.state?.reason;
    const refunded = reason === 'BUSY' || reason === 'FAILED';
    const open =
        (reason && !refunded) || (room.trouble === 'gone' && !refunded);
    useEffect(() => {
        if (!open) return;
        const timer = setTimeout(() => router.replace(next), PAUSE);
        return () => clearTimeout(timer);
    }, [open, router, next]);
    if (room.trouble === 'replaced')
        return (
            <Curtain>
                <h2 className="text-2xl">{t('replacedTitle')}</h2>
                <p className="text-muted-foreground font-semibold">
                    {t('replacedText')}
                </p>
                <Button onClick={() => location.reload()}>
                    {t('comeBack')}
                </Button>
            </Curtain>
        );
    if (!reason && room.trouble !== 'gone') return null;
    return (
        <Curtain>
            <h2 className="text-2xl">
                {reason ? t(`end.${reason}.title`) : t('goneTitle')}
            </h2>
            <p className="text-muted-foreground font-semibold text-pretty">
                {reason ? t(`end.${reason}.text`) : t('goneText')}
            </p>
            <Button asChild>
                {refunded ? (
                    <Link href={`/speaking?test=${session.testId}`}>
                        {t('back')}
                    </Link>
                ) : (
                    <Link href={next} replace>
                        {t('result')}
                    </Link>
                )}
            </Button>
        </Curtain>
    );
}

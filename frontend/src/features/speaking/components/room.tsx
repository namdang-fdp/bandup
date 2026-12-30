'use client';

import { Mic, Timer, TriangleAlert, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Fragment,
    type ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { Bu } from '@/components/bu';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { HelpTip } from '@/components/help-tip';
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
import { isOpen, useRefreshSession, useSession } from '../hooks/use-sessions';
import type { Card as CardState } from '../room/protocol';
import { canDraw } from '../stage/support';
import type { StageHandle } from '../stage/stage';
import { usePlace } from '../queue/use-place';
import { WaitingRoom } from '../queue/waiting-room';
import { usePreferences } from '../utils/preferences';
import { folderOf } from '../utils/rooms';
import { topicOf } from '../utils/topic';
import { Dock } from './room-dock';
import { glass, SelfView, Talked } from './room-panels';

// Only this page loads three.
const Stage = dynamic(
    () => import('../stage/stage').then(({ Stage }) => Stage),
    { ssr: false },
);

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
                    <Place
                        key={id}
                        session={data}
                        exam={next}
                        next={result}
                        exit={next ?? '/speaking'}
                        onEnter={() => setEntered(true)}
                    />
                )
            }
        </OpenPage>
    );
}

/** The queue comes first, unless there is a place. */
function Place({
    exam,
    ...room
}: Omit<Parameters<typeof OpenRoom>[0], 'onTurnedAway'> & { exam?: string }) {
    const place = usePlace(room.session);
    return place.inside ? (
        <OpenRoom {...room} onTurnedAway={place.turnAway} />
    ) : (
        <WaitingRoom
            session={room.session}
            place={place}
            exit={room.exit}
            exam={exam}
        />
    );
}

function OpenRoom({
    session,
    next,
    exit,
    onEnter,
    onTurnedAway,
}: {
    session: Session;
    next: string;
    /** For who leaves without a result: too early, or without a connection. */
    exit: string;
    onEnter: () => void;
    /** There was no place after all. True when the room itself said so. */
    onTurnedAway: (busy: boolean) => void;
}) {
    const t = useTranslations('speaking.room');
    const text = useExamText();
    const router = useRouter();
    const room = useRoom(session.id, onTurnedAway);
    const { state, started } = room;
    const { captions, close } = usePreferences();
    const folder = folderOf(session.room);
    const [talking, setTalking] = useState(false);
    const [camera, setCamera] = useState(false);
    const [cameraFailed, setCameraFailed] = useState(false);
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
                src={`${folder}/still.webp`}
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
                        folder={folder}
                        model={face}
                        cue={room.cue}
                        still={still}
                        close={close}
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

            {/* Text on it stays readable in every room. */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-linear-to-b from-[#2a1622]/35 via-transparent via-25% to-[#2a1622]/30"
            />
            <header className="relative z-10 flex items-center gap-2 p-3 md:p-4">
                <button
                    type="button"
                    aria-label={t('leave')}
                    onClick={() => setLeaving(true)}
                    className={cn(
                        glass,
                        'focus-visible:ring-ring/60 grid size-11 shrink-0 place-items-center rounded-full outline-none hover:bg-[#2a1622]/90 focus-visible:ring-[3px]',
                    )}
                >
                    <X aria-hidden className="size-5" />
                </button>
                <div
                    className={cn(
                        glass,
                        'flex h-11 min-w-0 items-center gap-3 rounded-full px-4',
                    )}
                >
                    <h1 className="truncate font-sans text-base font-extrabold text-white max-md:hidden">
                        {topicOf(session.testTitle ?? '')}
                    </h1>
                    {!!state && state.parts.length > 0 && (
                        <Parts
                            count={state.parts.length}
                            now={state.parts.findIndex(
                                ({ number }) => number === state.part?.number,
                            )}
                            text={
                                state.part
                                    ? text.part(state.part.code, false)
                                    : ''
                            }
                        />
                    )}
                </div>
                <Clock
                    // An exam counts its parts, practice only the whole session.
                    end={state?.ends.part ?? state?.ends.session ?? null}
                    label={t(state?.ends.part ? 'partLeft' : 'sessionLeft')}
                />
            </header>
            {camera && started && (
                <SelfView
                    onFail={() => {
                        setCamera(false);
                        setCameraFailed(true);
                    }}
                />
            )}

            <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-end gap-3 p-3 pt-0 md:p-4 md:pt-0">
                {state?.part?.card && phase !== 'ENDED' && (
                    <TaskCard card={state.part.card} />
                )}
                {talking && state && phase !== 'ENDED' && (
                    <Talked talk={state.talk} camera={camera} />
                )}
                <div className="mx-auto grid w-full max-w-3xl gap-3">
                    <Troubles room={room} />
                    {cameraFailed && (
                        <Trouble
                            text={t('cameraFailed')}
                            button={t('close')}
                            onClick={() => setCameraFailed(false)}
                        />
                    )}
                    {started && state && phase !== 'ENDED' && (
                        <>
                            {showText && !talking && (
                                <Subtitles
                                    line={state.line?.text}
                                    heard={
                                        state.mode === 'PRACTICE'
                                            ? state.heard
                                            : ''
                                    }
                                />
                            )}
                            <Dock
                                room={room}
                                drawn={drawn === 'ready'}
                                talking={talking}
                                onTalking={setTalking}
                                camera={camera}
                                onCamera={(on) => {
                                    setCameraFailed(false);
                                    setCamera(on);
                                }}
                            />
                        </>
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
    const { begin, done, repeat, muted, mute, started, state } = room;
    const phase = state?.phase;
    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement;
            if (
                event.repeat ||
                target.closest(
                    'input, [role=alertdialog], [role=dialog], [role=listbox]',
                )
            )
                return;
            // A button that has the focus is pressed by the same key.
            if (event.key === ' ' && target.closest('button, a')) return;
            if (event.key === 'Escape') onLeave();
            if (!started || event.ctrlKey || event.metaKey || event.altKey)
                return;
            const key = event.key.toLowerCase();
            if (key === 'm') mute(!muted);
            if (key === 'r' && phase === 'LISTENING') repeat();
            if (key !== ' ') return;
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
                glass,
                'ml-auto flex h-11 shrink-0 items-center gap-2 rounded-full px-4 font-mono text-lg font-bold tabular-nums',
                seconds <= 30 && 'text-sun',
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
                'bg-card max-h-[28svh] w-full overflow-y-auto rounded-3xl p-5 shadow-lg md:absolute md:top-0 md:left-4 md:max-h-[calc(100%-11rem)] md:w-[21rem]',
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

/** What the examiner says, and what was understood of the answer. */
function Subtitles({ line, heard }: { line?: string; heard: string }) {
    const t = useTranslations('speaking.room');
    if (!line) return null;
    return (
        <div
            lang="en"
            className={cn(
                glass,
                'mx-auto grid max-h-[30svh] w-fit max-w-2xl gap-2 overflow-y-auto rounded-3xl px-5 py-3.5 text-center',
            )}
        >
            <p className="text-lg leading-snug font-bold text-balance md:text-xl">
                <span className="sr-only">{t('examinerSays')} </span>
                {line}
            </p>
            {heard && (
                <p className="leading-snug font-semibold text-balance text-white/75">
                    <span className="sr-only">{t('youSaid')} </span>
                    {heard}
                </p>
            )}
        </div>
    );
}

/** One dot for each part. */
function Parts({
    count,
    now,
    text,
}: {
    count: number;
    now: number;
    text: string;
}) {
    return (
        <p className="flex shrink-0 items-center gap-2 text-sm font-extrabold">
            {text}
            {count > 1 && (
                <span aria-hidden className="flex gap-1">
                    {Array.from({ length: count }, (_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'h-1.5 rounded-full transition-[width,background-color] duration-300',
                                i === now
                                    ? 'bg-sun w-5'
                                    : i < now
                                      ? 'w-1.5 bg-white'
                                      : 'w-1.5 bg-white/35',
                            )}
                        />
                    ))}
                </span>
            )}
        </p>
    );
}

function Trouble({
    text,
    button,
    onClick,
}: {
    text: string;
    button?: string;
    onClick?: () => void;
}) {
    return (
        <div
            className={cn(
                glass,
                'mx-auto flex w-fit max-w-full items-center gap-3 rounded-3xl py-2.5 pr-3 pl-4 font-bold',
            )}
        >
            <TriangleAlert aria-hidden className="text-sun size-5 shrink-0" />
            <p className="min-w-0 flex-1">{text}</p>
            {button && (
                <Button variant="outline" size="sm" onClick={onClick}>
                    <span className="text-foreground">{button}</span>
                </Button>
            )}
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
            {trouble === 'lost' && <Trouble text={t('lost')} />}
            {started && micProblem && (
                <Trouble
                    text={mic(`problem.${micProblem}`)}
                    button={t('retryMic')}
                    onClick={() => void retryMic()}
                />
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
            {session.mode === 'EXAM' && (
                <p className="text-muted-foreground font-semibold text-pretty">
                    {t('readyExam')}
                </p>
            )}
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
            <p className="text-muted-foreground flex items-center gap-1.5 text-sm font-semibold max-md:hidden">
                {t('keys')}
                <HelpTip about={t('keys')}>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
                        {(['space', 'r', 'm', 'esc'] as const).map((key) => (
                            <Fragment key={key}>
                                <dt className="font-extrabold">
                                    {t(`key.${key}.name`)}
                                </dt>
                                <dd>{t(`key.${key}.text`)}</dd>
                            </Fragment>
                        ))}
                    </dl>
                </HelpTip>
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
    const refresh = useRefreshSession(session.id);
    const closed = !!reason || room.trouble === 'gone';
    useEffect(() => {
        if (closed) refresh();
    }, [closed, refresh]);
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
                    <Link href={`/speaking/new?test=${session.testId}`}>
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

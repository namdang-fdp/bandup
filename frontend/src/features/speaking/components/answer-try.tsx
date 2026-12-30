import { LoaderCircle, Mic, Square, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import {
    useRecorder,
    type Recording,
} from '@/features/practice/hooks/use-recorder';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Answer, Tries, Try } from '../api/speaking';
import { clockText, useSeconds } from '../hooks/use-seconds';
import { useSendTry } from '../hooks/use-tries';
import { usePreferences } from '../utils/preferences';
import { Meter } from './meter';
import { Clip, usePlayer } from './result-player';
import { Spoken } from './spoken';

/** Says one question again, and shows both times side by side. */
export function AnswerTry({
    sessionId,
    answer,
    tries: { available, maxTries, tries },
    blocked,
    onSpeaking,
}: {
    sessionId: string;
    answer: Answer;
    tries: Tries;
    /** Another question is being said right now. */
    blocked: boolean;
    onSpeaking: (on: boolean) => void;
}) {
    const t = useTranslations('speaking.result.answers');
    const problems = useTranslations('speaking.mic.problem');
    const message = useErrorMessage();
    const player = usePlayer();
    const recorder = useRecorder({
        seconds: answer.answerSeconds,
        answer: true,
        device: usePreferences(({ micId }) => micId),
    });
    const send = useSendTry(sessionId, answer.turn);
    const [quiet, setQuiet] = useState(false);

    const mine = tries.filter(({ turn }) => turn === answer.turn);
    const heard = mine.filter(({ status }) => status === 'SUCCEEDED');
    const last = mine.at(-1);
    const left =
        maxTries - mine.filter(({ status }) => status !== 'FAILED').length;
    const waiting = last?.status === 'QUEUED';
    const { phase, problem } = recorder;

    // Also when it ends by itself: the time is up, or the microphone is gone.
    const tell = useRef(onSpeaking);
    useEffect(() => {
        tell.current = onSpeaking;
    });
    const speaking = phase !== 'idle';
    useEffect(() => {
        if (!speaking) return;
        tell.current(true);
        return () => tell.current(false);
    }, [speaking]);

    function done({ wav, url, voice }: Recording) {
        // Both times are heard from the server.
        URL.revokeObjectURL(url);
        setQuiet(!voice);
        if (voice) send.mutate(wav);
    }
    function start() {
        player.pause();
        setQuiet(false);
        send.reset();
        void recorder.start(done);
    }

    const { error } = send;
    // Without an answer the recording is still here, and the same one can go again.
    const lost =
        error instanceof ApiError &&
        (error.status === null || error.status >= 500) &&
        error.code !== 'SPEAKING_UNAVAILABLE';
    let trouble: string | null = null;
    if (problem === 'lost') trouble = t('micLost');
    else if (problem) trouble = problems(problem);
    else if (quiet) trouble = t('quiet');
    else if (error) trouble = message(error);
    else if (last?.status === 'FAILED') trouble = t('failed');

    let action: React.ReactNode;
    if (phase === 'recording')
        action = (
            <Speaking
                levels={recorder.levels}
                seconds={answer.answerSeconds}
                onStop={recorder.stop}
                onCancel={recorder.cancel}
            />
        );
    else if (waiting || send.isPending)
        action = (
            <p
                role="status"
                className="flex min-h-11 items-center gap-2.5 font-bold"
            >
                <LoaderCircle
                    aria-hidden
                    className="text-skill-speaking size-5 animate-spin motion-reduce:animate-none"
                />
                {t(waiting ? 'listening' : 'sending')}
            </p>
        );
    else if (left <= 0)
        action = (
            <p className="text-muted-foreground font-semibold">
                {t('used', { count: maxTries })}
            </p>
        );
    else
        action = (
            <div className="flex flex-wrap items-center gap-3">
                {lost && (
                    <Button onClick={() => send.mutate(send.variables!)}>
                        {t('resend')}
                    </Button>
                )}
                <MorphButton
                    variant={lost ? 'outline' : 'default'}
                    phase={phase === 'asking' ? 'busy' : 'idle'}
                    busyLabel={t('asking')}
                    disabled={!available || blocked}
                    onClick={start}
                >
                    <Mic aria-hidden />
                    {t('again')}
                </MorphButton>
                <span className="text-muted-foreground text-sm font-semibold">
                    {available ? t('left', { count: left }) : t('closed')}
                </span>
            </div>
        );
    return (
        <>
            {heard.length > 0 && <Compare answer={answer} heard={heard} />}
            <div className="grid gap-3 border-t pt-5 print:hidden">
                {action}
                <FormError>{trouble}</FormError>
            </div>
        </>
    );
}

/** The microphone is on. */
function Speaking({
    levels,
    seconds,
    onStop,
    onCancel,
}: {
    levels: number[];
    seconds: number;
    onStop: () => void;
    onCancel: () => void;
}) {
    const t = useTranslations('speaking.result.answers');
    const [end] = useState(() => performance.now() + seconds * 1000);
    const left = useSeconds(end)!;
    const now = useRef(0);
    useEffect(() => {
        // A voice is far below the loudest sound there can be.
        now.current = Math.min(1, (levels.at(-1) ?? 0) * 5);
    }, [levels]);
    const level = useCallback(() => now.current, []);
    return (
        <div className="bg-skill-speaking-soft flex items-center gap-2 rounded-2xl p-3 sm:gap-3 sm:px-4">
            <Meter level={level} className="text-skill-speaking" />
            <span
                role="timer"
                aria-label={t('timeLeft')}
                className={cn(
                    'text-lg font-extrabold tabular-nums',
                    left <= 10 && 'text-destructive',
                )}
            >
                {clockText(left)}
            </span>
            <Button autoFocus onClick={onStop} className="ml-auto px-4">
                <Square aria-hidden className="fill-current" />
                {t('stopTalking')}
            </Button>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('cancel')}
                onClick={onCancel}
            >
                <X aria-hidden />
            </Button>
        </div>
    );
}

/** The first time and a later one. The newest is shown until another is chosen. */
function Compare({ answer, heard }: { answer: Answer; heard: Try[] }) {
    const t = useTranslations('speaking.result.answers');
    const all = useTranslations('speaking.result');
    const [chosen, setChosen] = useState<string>();
    const now = heard.find(({ id }) => id === chosen) ?? heard.at(-1)!;
    const sides = [
        { name: t('before'), sound: answer },
        { name: t('after'), sound: now },
    ];
    const measures = [answer.measures, now.measures];
    const rows = [
        {
            name: all('pace'),
            values: measures.map((item) => item?.wordsPerMinute),
        },
        {
            name: all('pauses'),
            values: measures.map((item) => item?.longPauses),
        },
        {
            name: t('weak'),
            values: measures.map((item) => item?.weakWords.length),
        },
    ];
    return (
        <section
            aria-live="polite"
            className="grid break-inside-avoid gap-4 rounded-2xl border p-4 sm:p-5"
        >
            {heard.length > 1 && (
                <div className="flex flex-wrap gap-2 print:hidden">
                    {heard.map(({ id }, i) => (
                        <Button
                            key={id}
                            size="sm"
                            variant={id === now.id ? 'secondary' : 'ghost'}
                            aria-pressed={id === now.id}
                            onClick={() => setChosen(id)}
                        >
                            {t('try', { number: i + 1 })}
                        </Button>
                    ))}
                </div>
            )}
            <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2">
                {sides.map(({ name, sound }) => (
                    <div
                        key={name}
                        className="grid content-start gap-2 md:grid-rows-[auto_1fr_auto]"
                    >
                        <h5 className="font-sans text-base font-extrabold">
                            {name}
                        </h5>
                        <Spoken
                            phrases={sound.phrases}
                            url={sound.recordingUrl}
                        />
                        {sound.recordingUrl && sound.seconds !== null && (
                            <Clip
                                url={sound.recordingUrl}
                                seconds={sound.seconds}
                                label={`${name}: ${answer.question}`}
                            />
                        )}
                    </div>
                ))}
            </div>
            <table className="w-full tabular-nums">
                <caption className="sr-only">{t('measure')}</caption>
                <thead>
                    <tr className="text-muted-foreground text-sm">
                        <td />
                        {sides.map(({ name }) => (
                            <th
                                key={name}
                                scope="col"
                                className="w-20 pb-1 text-right font-bold sm:w-28"
                            >
                                {name}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ name, values }) => (
                        <tr key={name} className="border-t">
                            <th
                                scope="row"
                                className="py-2 text-left font-semibold"
                            >
                                {name}
                            </th>
                            {values.map((value, i) => (
                                <td
                                    key={i}
                                    className="py-2 text-right text-lg font-extrabold"
                                >
                                    {value ?? '–'}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            {(now.improved || now.missing) && (
                <dl className="grid gap-3">
                    {[
                        { name: t('improved'), text: now.improved },
                        { name: t('lacks'), text: now.missing },
                    ].map(
                        ({ name, text }) =>
                            text && (
                                <div key={name}>
                                    <dt className="font-extrabold">{name}</dt>
                                    <dd className="font-medium text-pretty">
                                        {text}
                                    </dd>
                                </div>
                            ),
                    )}
                </dl>
            )}
        </section>
    );
}

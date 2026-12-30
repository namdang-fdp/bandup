import {
    AudioLines,
    Check,
    Info,
    Mic,
    Minus,
    Pause,
    Play,
    Replace,
    SkipForward,
    Square,
    TriangleAlert,
    X,
} from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import Link from 'next/link';
import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { MediaScreen } from '@/components/exam/media-screen';
import {
    spanOf,
    useSentencePlayer,
    type SentencePlayer,
} from '@/components/exam/use-sentence-player';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type {
    ClipDetail,
    OpenSentence,
    SpokenSentence,
} from '../api/listening';
import { useModelLevels, type ModelSound } from '../hooks/use-model-levels';
import { isPlain, useKeys } from '../hooks/use-keys';
import type { Takes } from '../hooks/use-takes';
import {
    markWords,
    soundToFix,
    type Mark,
    type MarkedWord,
} from '../utils/speech';
import { scoreLook, SentenceTitle } from './sentence-title';
import { ButtonKey } from './shortcuts';
import { barCount, Waveform } from './waveform';

/** A recording that is one sentence. */
const whole = [{ startMs: null, endMs: null }];

/** One sentence to repeat: say it, see which words were off, and hear both versions. */
export function Shadowing({
    sentence: { index, text, words, translation },
    earlier,
    takes: { takes, recorder, off, limitedUntil, record, score },
    model,
    sound,
    autoFocus,
    onNext,
    list,
}: {
    sentence: OpenSentence;
    /** The scores of earlier visits. */
    earlier: ClipDetail['sentences'][number]['shadowing'];
    takes: Takes;
    /** Missing when only the whole recording can be played. */
    model?: SentencePlayer;
    sound: ModelSound;
    autoFocus: boolean;
    onNext?: () => void;
    list: string;
}) {
    const t = useTranslations('practice.shadowing');
    const common = useTranslations('practice.dictation');
    const format = useFormatter();
    const message = useErrorMessage();
    const { phase, levels, problem } = recorder;
    const idle = phase === 'idle';
    const take = takes[index];
    const result = take?.result?.heard ? take.result : undefined;
    const { marked, extra } = markWords(result?.words ?? []);
    const fix = result && soundToFix(result);
    const modelLevels = useModelLevels(sound, !!model && !!take);
    const mine = useSentencePlayer({
        url: take?.url ?? '',
        sentences: whole,
        index: 0,
        // It is in this page, so its link does not run out.
        renew: () => {},
        // As it was said, whatever the speed of the model.
        startRate: 1,
    });

    // Also catches the keys of a headset, and the player of a whole recording.
    const onPlay = useEffectEvent(({ target }: Event) => {
        for (const media of document.querySelectorAll<HTMLMediaElement>(
            'audio, video',
        ))
            if (!idle || media !== target) media.pause();
    });
    useEffect(() => {
        const listen = (event: Event) => onPlay(event);
        // Playing does not bubble.
        document.addEventListener('play', listen, true);
        return () => document.removeEventListener('play', listen, true);
    }, []);

    const speak = useRef<HTMLButtonElement>(null);
    const [grab] = useState(autoFocus);
    useEffect(() => {
        if (grab) speak.current?.focus();
    }, [grab]);

    const line = useRef<HTMLUListElement>(null);
    function press() {
        if (phase === 'recording') return recorder.stop();
        // It has to be read aloud, so not from under the buttons.
        line.current!.scrollIntoView({ block: 'nearest' });
        document
            .querySelectorAll<HTMLMediaElement>('audio, video')
            .forEach((media) => media.pause());
        record(index, text);
    }
    // Works while recording too: it stops.
    useKeys((event) =>
        isPlain(event, 'r') ? () => speak.current?.click() : undefined,
    );
    const playWord = (at: number) => mine.play(spanOf(marked, at));

    let unscored: string | undefined;
    if (off) unscored = t('off');
    else if (limitedUntil)
        unscored = t('limited', {
            time: format.dateTime(limitedUntil, {
                hour: '2-digit',
                minute: '2-digit',
            }),
        });
    let note: string | undefined;
    if (take?.result && !result) note = t('unheard');
    else if (unscored) note = undefined;
    else if (take && !take.voice && !take.result && !take.scoring)
        note = t('silent');

    let error: string | undefined;
    if (problem) error = t(`mic.${problem === 'lost' ? 'failed' : problem}`);
    else if (take?.error)
        error =
            take.error instanceof ApiError && take.error.code === 'SPEECH_BUSY'
                ? t('busy')
                : message(take.error);

    return (
        <>
            <SentenceTitle index={index} count={words.length}>
                {earlier && !result && (
                    <p className="ml-auto flex flex-wrap gap-2">
                        <Pill className={scoreLook(earlier.lastScore)}>
                            {t('last', { score: earlier.lastScore })}
                        </Pill>
                        {earlier.bestScore > earlier.lastScore && (
                            <Pill className="bg-muted">
                                {t('best', { score: earlier.bestScore })}
                            </Pill>
                        )}
                    </p>
                )}
            </SentenceTitle>
            <div role="status" className="empty:hidden">
                {idle && unscored && <Note>{unscored}</Note>}
            </div>
            <ul
                ref={line}
                className="flex scroll-mt-32 scroll-mb-40 flex-wrap gap-2"
            >
                {words.map((word, i) => (
                    <li key={i}>
                        <SpokenTile
                            word={word}
                            spoken={marked[i]}
                            disabled={!idle}
                            onPlay={() => playWord(i)}
                        />
                    </li>
                ))}
            </ul>
            {extra.length > 0 && (
                <p className="text-muted-foreground text-sm font-semibold">
                    {t('extra')}{' '}
                    <span lang="en">
                        {extra.map((word) => word.text).join(', ')}
                    </span>
                </p>
            )}
            {translation && (
                <p lang="vi" className="text-muted-foreground font-semibold">
                    {translation}
                </p>
            )}

            {idle && fix && (
                <section
                    aria-label={t('fix')}
                    className="bg-destructive-soft flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl px-4 py-3 font-semibold"
                >
                    <div className="min-w-0 flex-1 basis-64">
                        <p>
                            <strong lang="en" className="text-lg">
                                {words[fix.wordIndex].text.replace(
                                    /\p{P}+$/u,
                                    '',
                                )}
                            </strong>{' '}
                            {fix.heard && (
                                <>
                                    {t('youSaid')}{' '}
                                    <Ipa className="text-destructive font-extrabold">
                                        {fix.heard}
                                    </Ipa>
                                    ,{' '}
                                </>
                            )}
                            {t('shouldBe')}{' '}
                            <Ipa className="text-success font-extrabold">
                                {fix.ipa}
                            </Ipa>
                        </p>
                        <p>{t(`tips.${fix.tip}`)}</p>
                    </div>
                    <div className="flex gap-2">
                        {model && (
                            <Button
                                variant="outline"
                                aria-label={t('playModel')}
                                onClick={() => model.play()}
                            >
                                <Play aria-hidden="true" />
                                {t('model')}
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            aria-label={t('playWord')}
                            onClick={() => playWord(fix.wordIndex)}
                        >
                            <Play aria-hidden="true" />
                            {t('mine')}
                        </Button>
                    </div>
                </section>
            )}

            {phase === 'recording' && (
                <div className="flex items-center gap-3">
                    <span className="bg-destructive size-3 shrink-0 rounded-full" />
                    {/* Runs to the left, like a tape. */}
                    <Waveform
                        levels={[
                            ...Array<number>(barCount).fill(0),
                            ...levels,
                        ].slice(-barCount)}
                        className="bg-skill-speaking"
                    />
                </div>
            )}
            {idle && take && (
                <div className="grid gap-1">
                    <MediaScreen kind="AUDIO" {...mine.media} />
                    {model && modelLevels && (
                        <Sound
                            name={t('model')}
                            label={t('playModel')}
                            player={model}
                        >
                            <Waveform
                                levels={modelLevels}
                                className="bg-info"
                            />
                        </Sound>
                    )}
                    <Sound name={t('mine')} label={t('playMine')} player={mine}>
                        <Waveform
                            levels={take.levels}
                            className="bg-skill-speaking"
                        />
                    </Sound>
                </div>
            )}

            {idle && result && <Scores result={result} />}

            {/* In reach while the result is longer than the screen. */}
            <div className="bg-card sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t px-4 pt-3 max-md:pb-3 md:-mx-6 md:px-6 md:pb-3">
                <div role="status" className="basis-full empty:hidden">
                    {idle && result && (
                        <span className="sr-only">
                            {t('scored', { score: result.score! })}
                        </span>
                    )}
                    {phase === 'recording' && (
                        <p className="font-semibold">{t('listening')}</p>
                    )}
                    {idle && note && <Note>{note}</Note>}
                </div>
                {idle && error && (
                    <div className="basis-full">
                        <FormError>{error}</FormError>
                    </div>
                )}

                <MorphButton
                    ref={speak}
                    aria-keyshortcuts="R"
                    phase={
                        phase === 'asking' || take?.scoring ? 'busy' : 'idle'
                    }
                    busyLabel={t(phase === 'asking' ? 'asking' : 'scoring')}
                    onClick={press}
                >
                    {phase === 'recording' ? (
                        <Square aria-hidden="true" fill="currentColor" />
                    ) : (
                        <Mic aria-hidden="true" />
                    )}
                    {t(
                        phase === 'recording'
                            ? 'stop'
                            : take
                              ? 'again'
                              : 'speak',
                    )}
                    <ButtonKey>R</ButtonKey>
                </MorphButton>
                {idle &&
                    take &&
                    !take.result &&
                    !take.scoring &&
                    !off &&
                    !limitedUntil && (
                        <Button
                            variant="outline"
                            onClick={() => void score(index, take)}
                        >
                            <AudioLines aria-hidden="true" />
                            {t('score')}
                        </Button>
                    )}
                {idle && !take && (
                    <p className="text-muted-foreground flex-1 basis-40 text-sm font-semibold">
                        {t('hint')}
                    </p>
                )}
                <Button
                    variant="outline"
                    className="ml-auto max-sm:size-11 max-sm:p-0"
                    onClick={onNext}
                    asChild={!onNext}
                >
                    {onNext ? (
                        <Onward text={common('next')} />
                    ) : (
                        <Link href={list}>
                            <Onward text={common('others')} />
                        </Link>
                    )}
                </Button>
            </div>
        </>
    );
}

/** Only a sign on a phone, where the row has to hold the microphone too. */
function Onward({ text }: { text: string }) {
    return (
        <>
            <SkipForward aria-hidden="true" className="sm:hidden" />
            <span className="max-sm:sr-only">{text}</span>
        </>
    );
}

function Note({ children }: { children: ReactNode }) {
    return (
        <p className="bg-warning-soft flex gap-2 rounded-2xl px-4 py-3 font-semibold">
            <Info
                aria-hidden="true"
                className="text-warning mt-0.5 size-5 shrink-0"
            />
            {children}
        </p>
    );
}

function Pill({
    className,
    children,
}: {
    className: string;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'rounded-full px-3 py-1 text-sm font-extrabold tabular-nums',
                className,
            )}
        >
            {children}
        </span>
    );
}

function Ipa({
    className,
    children,
}: {
    className: string;
    children: ReactNode;
}) {
    return (
        <span lang="en-fonipa" className={className}>
            /{children}/
        </span>
    );
}

/** One of the two recordings, with its own button. */
function Sound({
    name,
    label,
    player: { playing, play, stop },
    children,
}: {
    name: string;
    label: string;
    player: SentencePlayer;
    children: ReactNode;
}) {
    const t = useTranslations('practice.audio');
    return (
        <div className="flex items-center gap-2 sm:gap-3">
            <Button
                size="icon"
                variant="ghost"
                aria-label={playing ? `${t('pause')}: ${name}` : label}
                onClick={() => (playing ? stop() : play())}
                className="size-11 shrink-0"
            >
                {playing ? (
                    <Pause aria-hidden="true" />
                ) : (
                    <Play aria-hidden="true" />
                )}
            </Button>
            <span
                aria-hidden="true"
                className="text-muted-foreground w-11 shrink-0 text-sm font-bold"
            >
                {name}
            </span>
            {children}
        </div>
    );
}

const looks: Record<Mark, string> = {
    GOOD: 'bg-success-soft text-success',
    FAIR: 'bg-warning-soft text-warning',
    MISPRONOUNCED: 'bg-destructive-soft text-destructive',
    REPLACED: 'bg-destructive-soft text-destructive',
    OMITTED: 'text-muted-foreground border-2 border-dashed',
};
const icons = {
    GOOD: Check,
    FAIR: TriangleAlert,
    MISPRONOUNCED: X,
    REPLACED: Replace,
    OMITTED: Minus,
};

/** A word of the sentence. Once it was said, pressing it plays that part of the recording. */
function SpokenTile({
    word: { text, ipa },
    spoken,
    disabled,
    onPlay,
}: {
    word: OpenSentence['words'][number];
    spoken?: MarkedWord;
    disabled: boolean;
    onPlay: () => void;
}) {
    const t = useTranslations('practice.shadowing');
    const Icon = spoken && icons[spoken.mark];
    const audible = !!spoken && spoken.startMs !== null;
    const Tag = audible ? 'button' : 'span';
    return (
        <Tag
            data-mark={spoken?.mark}
            {...(audible && {
                type: 'button',
                title: t('playWord'),
                disabled,
                onClick: onPlay,
            })}
            className={cn(
                'focus-visible:ring-ring relative inline-grid justify-items-center rounded-xl px-2.5 py-1.5 outline-none focus-visible:ring-2',
                spoken ? looks[spoken.mark] : 'bg-muted',
            )}
        >
            <span lang="en" className="text-xl font-bold">
                {text}
            </span>
            {ipa && (
                <Ipa className="text-muted-foreground text-sm font-semibold">
                    {ipa}
                </Ipa>
            )}
            {spoken && (
                <span className="sr-only">, {t(`marks.${spoken.mark}`)}</span>
            )}
            {spoken?.instead && (
                <span className="text-sm font-semibold">
                    {t('instead')} <span lang="en">{spoken.instead}</span>
                </span>
            )}
            {Icon && (
                <span className="bg-card absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full shadow-xs">
                    <Icon aria-hidden="true" className="size-3 stroke-3" />
                </span>
            )}
        </Tag>
    );
}

const parts = ['accuracy', 'fluency', 'prosody', 'completeness'] as const;

function Scores({ result }: { result: SpokenSentence }) {
    const t = useTranslations('practice.shadowing');
    const score = result.score!;
    const best = result.bestScore!;
    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <div
                className={cn(
                    'relative mx-auto grid size-24 place-content-center rounded-full text-center',
                    scoreLook(score),
                )}
            >
                <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    className="absolute inset-0 -rotate-90"
                >
                    <circle
                        cx="50"
                        cy="50"
                        r="46"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        pathLength="100"
                        strokeDasharray={`${score} 100`}
                    />
                </svg>
                <strong className="text-3xl leading-none tabular-nums">
                    {score}
                </strong>
                <span className="text-xs font-bold">{t('estimate')}</span>
            </div>
            <dl className="grid flex-1 basis-52 gap-x-6 gap-y-2 font-semibold sm:grid-cols-2">
                {parts.map((part) => {
                    const value = result[part];
                    return (
                        value !== null && (
                            <div
                                key={part}
                                className="grid grid-cols-[1fr_auto] items-baseline"
                            >
                                <dt>{t(part)}</dt>
                                <dd className="font-bold tabular-nums">
                                    {value}
                                </dd>
                                <Progress
                                    aria-hidden="true"
                                    value={value}
                                    className="col-span-2 h-1.5"
                                />
                            </div>
                        )
                    );
                })}
            </dl>
            {best > score && (
                <Pill className="bg-muted">{t('best', { score: best })}</Pill>
            )}
        </div>
    );
}

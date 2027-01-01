import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { plate } from '@/features/town/components/plate';
import { voiceUrl } from '../../../components/game';
import { NAMES } from '../../../data/cast';
import type { Line, Suspect } from '../../../data/types';
import { loadMuted } from '../../../logic/progress';
import type { Game } from '../../chapter';
import { Key } from '../../components/key';
import { useFrames } from '../../hooks/use-frames';
import { tapes } from '../data/night';
import type { NamRun } from '../engine/run';

/** All three look equally like somebody with nothing to hide. */
export const FACES: Record<Suspect, string> = {
    nam: 'nam-calm',
    hoa: 'hoa-chatty',
    tu: 'tu-proud',
};
export function Face({ who, className }: { who: Suspect; className: string }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={`/journey/${FACES[who]}.webp`}
            alt=""
            className={`object-cover object-top ${className}`}
        />
    );
}
/** What they said about ten past eight, as it is in the notebook. */
export const pinnedLine = ({ night }: NamRun, who: Suspect) => {
    const at = night.night.pinned[who];
    return at === undefined
        ? undefined
        : tapes.find((tape) => tape.who === who)!.lines[at];
};

/** Words that are there to be heard are only noise on paper. */
function Words({ line, hide }: { line: Line; hide: readonly string[] }) {
    return line.en.split(' ').map((word, i) => {
        const bare = word.toLowerCase().replace(/[^a-z']/g, '');
        return (
            <span key={i}>
                {hide.includes(bare) ? (
                    <span
                        aria-hidden
                        className="inline-block h-[0.85em] rounded-sm bg-[repeating-linear-gradient(100deg,#351d2d_0_2px,#b9a3b4_2px_5px)] align-[-0.06em] opacity-60"
                        style={{ width: `${bare.length * 0.52}em` }}
                    />
                ) : (
                    word
                )}{' '}
            </span>
        );
    });
}

/** What is on the tape right now. */
type Now = {
    who: Suspect;
    line: Line;
    n: number;
    /** The words as they are. */
    whole: boolean;
    state: 'plays' | 'back' | 'pinned';
};
/** Seconds between two short noises. */
const CRACKLE = 0.3;

/** The dial, what you hear, and the three sentences you need. */
export function Radio({
    game,
    covered,
}: {
    game: Game<NamRun>;
    covered: boolean;
}) {
    const t = useTranslations('journey.street.night');
    const { street, run, sound, noise } = game;
    const [now, setNow] = useState<Now>();
    const needle = useRef<HTMLDivElement>(null);
    const voice = useRef<HTMLDivElement>(null);
    const words = useRef<HTMLParagraphElement>(null);
    const key = useRef<HTMLSpanElement>(null);
    const arrows = useRef<(HTMLSpanElement | null)[]>([]);
    const nextNoise = useRef(0);
    useEffect(
        () =>
            street.listen((any) => {
                const event = any as { type: string; line?: Line; n?: number };
                const { radio } = run.night;
                if (event.type === 'tape' && radio) {
                    const line = event.line!;
                    setNow({
                        who: radio.who,
                        line,
                        n: event.n!,
                        whole:
                            radio.written ||
                            radio.sentence < 0 ||
                            loadMuted() ||
                            !voiceUrl(line.who, line.en),
                        state: 'plays',
                    });
                }
                if (event.type === 'notThat')
                    setNow((old) => old && { ...old, state: 'back' });
                if (event.type === 'pinned')
                    setNow(
                        (old) =>
                            old && {
                                ...old,
                                line: event.line!,
                                whole: true,
                                state: 'pinned',
                            },
                    );
            }),
        [street, run],
    );
    useFrames(() => {
        const { radio } = run.night;
        if (!radio || covered) return;
        const { clear, wide } = radio;
        if (needle.current)
            needle.current.style.left = `${radio.needle * 100}%`;
        if (voice.current) {
            voice.current.style.left = `${(radio.voice - wide) * 100}%`;
            voice.current.style.width = `${wide * 200}%`;
            voice.current.style.opacity = String(0.45 + clear * 0.55);
        }
        const done = now?.state === 'pinned';
        if (words.current) {
            words.current.style.filter =
                clear > 0.9 || done
                    ? 'none'
                    : `blur(${((1 - clear) * 7).toFixed(1)}px)`;
            words.current.style.opacity = done
                ? '1'
                : String(0.35 + clear * 0.65);
        }
        if (key.current)
            key.current.dataset.now = String(radio.shows && clear > 0.5);
        const off = radio.voice - radio.needle;
        arrows.current.forEach((arrow, i) => {
            if (arrow)
                arrow.style.opacity =
                    Math.abs(off) > wide * 0.6 && off > 0 === !!i
                        ? '1'
                        : '0.25';
        });
        // Under the noise it can still be heard that somebody speaks.
        if (now) sound.voiceVolume(0.07 + clear * 0.93);
        const time = performance.now() / 1000;
        if (time < nextNoise.current) return;
        nextNoise.current = time + CRACKLE;
        // Somebody next to it still talks.
        if (!now) {
            noise.play('noise1');
            return;
        }
        noise.play(clear > 0.8 ? 'noise1' : clear > 0.3 ? 'noise2' : 'noise3');
        const far = Math.abs(off);
        if (far > wide)
            noise.play(
                far < 0.15 ? 'whistle1' : far < 0.35 ? 'whistle2' : 'whistle3',
            );
    });
    if (covered) return null;
    const tape = now && tapes.find(({ who }) => who === now.who);
    return (
        <section
            aria-label={t('radio')}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 grid w-[min(54rem,calc(100%-2rem))] -translate-x-1/2 gap-3 bg-[#fff4e6] p-3.5 text-[#351d2d]`}
        >
            <div className="flex items-center gap-3">
                <span
                    ref={(own) => {
                        arrows.current[0] = own;
                    }}
                    className="flex items-center"
                >
                    <ChevronLeft className="size-5" />
                    <Key>A</Key>
                </span>
                <div
                    role="img"
                    aria-label={t('dial')}
                    className="relative h-11 grow overflow-hidden rounded-md border-2 border-[#351d2d] bg-[#38285c] bg-[repeating-linear-gradient(90deg,#8d7bb8_0_2px,transparent_2px_2.5%)] bg-[length:100%_35%] bg-no-repeat"
                >
                    <div
                        ref={voice}
                        className="absolute inset-y-0 rounded-sm bg-[#fbd452] shadow-[0_0_18px_6px_#fbd45299]"
                    />
                    <div
                        ref={needle}
                        className="absolute inset-y-0 w-1 -translate-x-1/2 bg-[#ff4d6d] outline-2 outline-white"
                    />
                </div>
                <span
                    ref={(own) => {
                        arrows.current[1] = own;
                    }}
                    className="flex items-center"
                >
                    <Key>D</Key>
                    <ChevronRight className="size-5" />
                </span>
            </div>
            <div className="flex min-h-24 items-center gap-3.5">
                {now && (
                    <Face
                        who={now.who}
                        className={`${plate} size-20 shrink-0 bg-[#d9cbe8]`}
                    />
                )}
                <div className="min-w-0 grow" aria-live="polite">
                    {now && (
                        <>
                            <p className="text-sm text-[#ba4374]">
                                {NAMES[now.who]}
                                {now.state === 'back' && ` · ${t('back')}`}
                            </p>
                            <p
                                key={now.n}
                                ref={words}
                                className={`text-xl leading-snug ${now.state === 'pinned' ? 'journey-pop w-fit rounded-md bg-[#fbd452] px-2' : ''}`}
                            >
                                {now.whole ? (
                                    now.line.en
                                ) : (
                                    <Words
                                        line={now.line}
                                        hide={tape?.hide ?? []}
                                    />
                                )}
                                {now.state === 'pinned' && (
                                    <span
                                        lang="vi"
                                        className="block text-base font-medium"
                                    >
                                        {now.line.vi}
                                    </span>
                                )}
                            </p>
                        </>
                    )}
                </div>
                <span
                    ref={key}
                    className={`${plate} flex shrink-0 items-center gap-2 bg-white px-3 py-2 data-[now=true]:scale-110 data-[now=true]:bg-[#fbd452]`}
                >
                    <Key>E</Key>
                    <span className="max-w-32 text-[15px] leading-tight">
                        {t('catch')}
                    </span>
                </span>
            </div>
            <ol className="grid grid-cols-3 gap-2 border-t-2 border-dashed border-[#351d2d]/30 pt-2.5">
                {tapes.map(({ who }) => {
                    const line = pinnedLine(run, who);
                    return (
                        <li
                            key={who}
                            className={`flex min-h-12 items-center gap-2 rounded-md p-1.5 text-sm leading-tight ${line ? 'bg-[#bfe5df]' : 'bg-white/70'}`}
                        >
                            <Face who={who} className="size-9 rounded" />
                            <span className={line ? '' : 'opacity-60'}>
                                {line?.en ?? '8:10 … ?'}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

/** The three sentences, side by side and equally big. */
export function Statements({ run }: { run: NamRun }) {
    return (
        <ol className="grid grid-cols-3 gap-3">
            {tapes.map(({ who }) => {
                const line = pinnedLine(run, who);
                return (
                    <li
                        key={who}
                        className={`${plate} overflow-hidden bg-white text-center text-[#351d2d]`}
                    >
                        <Face who={who} className="h-24 w-full bg-[#d9cbe8]" />
                        <div className="p-2 text-sm leading-tight">
                            <p className="mb-1 text-[#ba4374]">{NAMES[who]}</p>
                            {line ? (
                                <>
                                    <p className="text-[15px]">{line.en}</p>
                                    <p lang="vi" className="mt-1 font-medium">
                                        {line.vi}
                                    </p>
                                </>
                            ) : (
                                '?'
                            )}
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

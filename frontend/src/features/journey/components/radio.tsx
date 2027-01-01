'use client';

/**
 * The dial: find a voice in the static, hear it sentence by sentence as often as
 * you like. Its words are written only once the questions are answered.
 */
import { Play, RotateCcw, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { NAMES } from '../data/cast';
import type { Line, Suspect, Who } from '../data/types';
import { InkButton, Meaning, useGame, useSpeak, answerKey } from './game';
import { cn } from '@/lib/utils';

export type Station = { who: Who; lines: Line[] };

const FREQUENCIES = [91.5, 98.5, 105.5];
/** This close and the voice comes through. */
const NEAR = 1.1;

export function Radio({
    stations,
    revealed,
    phone,
    mark,
}: {
    stations: Station[];
    revealed: boolean;
    /** A call on a bad line: the rain takes some of it. */
    phone?: boolean;
    /** Asked to mark one sentence of one person. */
    mark?: {
        who: Suspect;
        answer: number;
        done: boolean;
        onAnswer: (ok: boolean) => void;
    };
}) {
    const t = useTranslations('journey.radio');
    const { sound } = useGame();
    const speak = useSpeak();
    const at = phone ? [97] : FREQUENCIES;
    const [dial, setDial] = useState(88);
    const [playing, setPlaying] = useState<number>();
    const [silent, setSilent] = useState(false);
    const [picked, setPicked] = useState<{ i: number; times: number }>();
    const run = useRef(0);

    const near = at.findIndex((f) => Math.abs(f - dial) <= NEAR);
    const station = near >= 0 ? stations[near] : undefined;
    // 0 is a clear voice, 1 is nothing but noise.
    const noise = Math.min(
        1,
        Math.max(0, Math.min(...at.map((f) => Math.abs(f - dial))) - 0.2) / 2.5,
    );

    useEffect(() => {
        sound.weather(phone ? 0.9 : 0.25, noise * 0.7);
        return () => sound.weather(0.6);
    }, [sound, noise, phone]);

    function stop() {
        run.current++;
        sound.hush();
        globalThis.speechSynthesis?.cancel();
        setPlaying(undefined);
    }
    // Leaving the station, or the level, ends the voice.
    useEffect(() => stop, [near]); // eslint-disable-line react-hooks/exhaustive-deps

    // The rain swallows bits of a phone call, more of it the worse the tuning.
    useEffect(() => {
        if (!phone || playing === undefined) return;
        const timer = setInterval(
            () => sound.voiceVolume(Math.random() < 0.18 ? 0.25 : 1),
            320,
        );
        return () => clearInterval(timer);
    }, [phone, playing, sound]);

    async function play(from: number, whole: boolean) {
        if (!station) return;
        sound.start();
        const mine = ++run.current;
        for (let i = from; i < station.lines.length; i++) {
            setPlaying(i);
            const heard = await speak(station.lines[i], phone ? 0.92 : 1);
            if (mine !== run.current) return;
            // No voice on this device: the words are shown, or the level could not be played.
            if (!heard) setSilent(true);
            if (!whole) break;
        }
        setPlaying(undefined);
    }

    const words = revealed || silent || !!mark;
    const marking = mark && station?.who === mark.who ? mark : undefined;

    return (
        <div className="grid gap-3 rounded-2xl border-[2.5px] border-[#3b1d4f] bg-[#7a3b52] p-3 text-[#fff6e6] shadow-[0_5px_0_0_rgba(40,12,60,0.45)]">
            <div className="rounded-xl bg-[#ffe9b8] px-3 pt-1.5 pb-1 text-[#3b1d4f]">
                <div aria-hidden className="relative h-5 text-xs font-bold">
                    {!phone &&
                        stations.map((s, i) => (
                            <span
                                key={s.who}
                                className={cn(
                                    'absolute -translate-x-1/2 whitespace-nowrap',
                                    near === i && 'text-[#c2306f]',
                                )}
                                style={{
                                    left: `${((at[i] - 88) / 20) * 100}%`,
                                }}
                            >
                                ▾ {NAMES[s.who]}
                            </span>
                        ))}
                    {phone && (
                        <span className="absolute left-1/2 -translate-x-1/2">
                            ▾ ???
                        </span>
                    )}
                </div>
                <input
                    type="range"
                    min={88}
                    max={108}
                    step={0.5}
                    value={dial}
                    data-play="dial"
                    data-stations={at.join(',')}
                    aria-label={t('dial')}
                    aria-valuetext={station ? NAMES[station.who] : t('noise')}
                    onChange={(e) => {
                        sound.start();
                        setDial(Number(e.target.value));
                    }}
                    className="h-9 w-full cursor-ew-resize accent-[#c2306f]"
                />
                <div
                    aria-hidden
                    className="flex h-4 items-end justify-center gap-0.5"
                >
                    {Array.from({ length: 24 }, (_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'w-1.5 rounded-t bg-[#c2306f] transition-[height] duration-150',
                                playing !== undefined && 'animate-pulse',
                            )}
                            style={{
                                height: `${station ? 25 + ((i * 37) % 70) * (playing !== undefined ? 1 : 0.25) : 8 + ((i * 53) % 30)}%`,
                                animationDelay: `${(i % 7) * 90}ms`,
                            }}
                        />
                    ))}
                </div>
            </div>
            {!station ? (
                <p role="status" className="py-2 text-center text-sm font-bold">
                    {t('turn')}
                </p>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-2">
                        {playing === undefined ? (
                            <InkButton
                                tone="pink"
                                data-play="listen"
                                onClick={() => void play(0, true)}
                                className="flex items-center gap-2"
                            >
                                <Play className="size-4" />
                                {t('play')}
                            </InkButton>
                        ) : (
                            <InkButton
                                onClick={stop}
                                className="flex items-center gap-2"
                            >
                                <Square className="size-4" />
                                {t('stop')}
                            </InkButton>
                        )}
                        <span className="text-sm font-bold">{t('again')}</span>
                    </div>
                    {words ? (
                        <ol className="grid gap-1.5">
                            {station.lines.map((line, i) => (
                                <li
                                    key={line.en}
                                    className="flex items-start gap-1.5"
                                >
                                    <button
                                        type="button"
                                        onClick={() => void play(i, false)}
                                        aria-label={t('sentence', { n: i + 1 })}
                                        className={cn(
                                            'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[#fff6e6] text-sm font-extrabold text-[#3b1d4f]',
                                            playing === i && 'bg-[#ffd36b]',
                                        )}
                                    >
                                        {i + 1}
                                    </button>
                                    <div
                                        lang="en"
                                        className="flex-1 rounded-xl bg-[#fff6e6] px-2.5 py-1.5 text-[0.95rem] font-bold text-[#3b1d4f]"
                                    >
                                        <Meaning text={line} />
                                    </div>
                                    {marking && (
                                        <InkButton
                                            key={
                                                picked?.i === i
                                                    ? picked.times
                                                    : 0
                                            }
                                            data-play="option"
                                            data-right={answerKey(
                                                i === marking.answer ||
                                                    undefined,
                                            )}
                                            aria-label={t('mark', { n: i + 1 })}
                                            tone={
                                                picked?.i === i
                                                    ? i === marking.answer
                                                        ? 'right'
                                                        : 'wrong'
                                                    : 'paper'
                                            }
                                            className="shrink-0 px-2.5"
                                            onClick={() => {
                                                if (marking.done) return;
                                                setPicked({
                                                    i,
                                                    times:
                                                        (picked?.times ?? 0) +
                                                        1,
                                                });
                                                marking.onAnswer(
                                                    i === marking.answer,
                                                );
                                            }}
                                        >
                                            ★
                                        </InkButton>
                                    )}
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <div className="flex flex-wrap gap-1.5">
                            {station.lines.map((line, i) => (
                                <InkButton
                                    key={line.en}
                                    aria-label={t('sentence', { n: i + 1 })}
                                    tone={playing === i ? 'night' : 'paper'}
                                    onClick={() => void play(i, false)}
                                    className="flex items-center gap-1 px-3"
                                >
                                    <RotateCcw
                                        aria-hidden
                                        className="size-3.5"
                                    />
                                    {i + 1}
                                </InkButton>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

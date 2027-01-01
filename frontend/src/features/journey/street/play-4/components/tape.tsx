import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef } from 'react';
import { plate } from '@/features/town/components/plate';
import { SUSPECTS } from '../../../data/types';
import { Key } from '../../components/key';
import { Pin } from '../../components/pin';
import { useFrames } from '../../hooks/use-frames';
import { away } from '../../logic/spot';
import type { Game } from '../../chapter';
import type { CaseRun } from '../engine/run';
import { CAMERA_AT, TAPE } from '../logic/tape';
import { placedAll } from '../logic/case';
import { Paper } from './papers';

/** A mark this far away would only stick to the edge of the picture. */
const NEAR = 9;
const clock = (time: number) =>
    `8:${String(Math.round(time)).padStart(2, '0')}`;

/** From 8:00 to 8:20, with Q and E, and the papers you still hold. */
export function TapeDeck({
    game,
    covered,
    onPick,
}: {
    game: Game<CaseRun>;
    covered: boolean;
    onPick: () => void;
}) {
    const { run } = game;
    const t = useTranslations('journey.street.ten');
    const hand = useRef<HTMLSpanElement>(null);
    const digits = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        const { time } = run.tape;
        if (hand.current)
            hand.current.style.left = `${((time - TAPE.from) / (TAPE.to - TAPE.from)) * 100}%`;
        if (digits.current && digits.current.textContent !== clock(time))
            digits.current.textContent = clock(time);
    });
    const press = useEffectEvent((event: KeyboardEvent, down: boolean) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.code === 'KeyQ') run.rewind(down && !covered);
        const digit = /^(?:Digit|Numpad)([1-3])$/.exec(event.code);
        if (!down || !digit || covered || event.repeat) return;
        run.pick(SUSPECTS[Number(digit[1]) - 1]);
        onPick();
    });
    useEffect(() => {
        const down = (event: KeyboardEvent) => press(event, true);
        const up = (event: KeyboardEvent) => press(event, false);
        const release = () => run.rewind(false);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', release);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', release);
            release();
        };
    }, [run]);
    useEffect(() => {
        if (covered) run.rewind(false);
    }, [covered, run]);
    if (covered) return null;
    const { placed } = run.game;
    return (
        <>
            {!placedAll(run.game) && (
                <div
                    data-written
                    className="absolute bottom-5 left-5 z-10 grid w-76 gap-2"
                >
                    {SUSPECTS.map((who, i) =>
                        placed.includes(who) ? null : run.picked === who ? (
                            <div key={who} className="relative">
                                <span className="absolute -top-2 -left-2 z-10">
                                    <Key>{i + 1}</Key>
                                </span>
                                <Paper who={who} culprit={run.culprit} small />
                            </div>
                        ) : (
                            <button
                                key={who}
                                type="button"
                                aria-label={t('hold', { n: i + 1 })}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                    run.pick(who);
                                    onPick();
                                }}
                                className="flex h-8 w-24 cursor-pointer items-center gap-2 rounded-sm border-2 border-[#351d2d] bg-[#e9dcea] px-2"
                            >
                                <Key>{i + 1}</Key>
                                <span
                                    aria-hidden
                                    className="h-1.5 flex-1 rounded bg-[#351d2d]/40"
                                />
                            </button>
                        ),
                    )}
                </div>
            )}
            <div
                data-written
                className={`${plate} absolute right-5 bottom-5 z-10 flex w-[min(34rem,calc(100%-23rem))] items-center gap-6 bg-[#12302f] px-4 py-3 text-[#c9fff0]`}
            >
                <Key>Q</Key>
                <div className="relative h-9 flex-1">
                    <div className="absolute inset-x-0 top-6 h-1 rounded bg-[#9ff0d8]/50" />
                    {Array.from({ length: 21 }, (_, i) => (
                        <span
                            key={i}
                            className={`absolute top-5 w-0.5 -translate-x-1/2 bg-[#9ff0d8] ${i % 5 ? 'h-2 opacity-50' : 'h-3'} ${placedAll(run.game) && i === CAMERA_AT ? 'h-4 w-1.5 bg-[#ff8fb4] opacity-100' : ''}`}
                            style={{ left: `${i * 5}%` }}
                        />
                    ))}
                    <span
                        ref={hand}
                        className="absolute top-0 grid -translate-x-1/2 justify-items-center"
                    >
                        <span
                            ref={digits}
                            className="rounded bg-[#fbd452] px-1.5 py-0.5 text-lg leading-none text-[#351d2d] tabular-nums"
                        />
                        <span className="h-4 w-1 bg-[#fbd452]" />
                    </span>
                </div>
                <Key>E</Key>
            </div>
        </>
    );
}

/** Over every shadow that has its paper: it fits, or it does not. */
export function Marks({ game }: { game: Game<CaseRun> }) {
    const { street, run } = game;
    return run.game.placed.map((who) => (
        <Pin
            key={who}
            street={street}
            at={() => {
                const seen = run.scene.seen(who, run.tape.time, [who]);
                return (
                    !!seen &&
                    away(run.you, seen.at) < NEAR && {
                        x: seen.at.x,
                        y: seen.at.y + 1.95,
                        z: seen.at.z,
                    }
                );
            }}
        >
            <span
                className={`journey-pop grid size-9 place-items-center rounded-full border-2 border-[#351d2d] text-white ${who === run.culprit ? 'bg-[#d2414b]' : 'bg-[#2f9a5f]'}`}
            >
                {who === run.culprit ? (
                    <X className="size-6 stroke-[3.5]" />
                ) : (
                    <Check className="size-6 stroke-[3.5]" />
                )}
            </span>
        </Pin>
    ));
}

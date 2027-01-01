import { Eye, EyeClosed, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { plate } from '@/features/town/components/plate';
import { Key } from '../../components/key';
import { Pin } from '../../components/pin';
import { useFrames } from '../../hooks/use-frames';
import { away } from '../../logic/spot';
import type { Game } from '../../chapter';
import { KEYS, PARTS, type QuestionId } from '../data/case';
import type { CaseRun } from '../engine/run';
import { HEAR, wordsSaid, type Phase } from '../logic/call';
import { hears, keyWords, wordsOf } from '../logic/case';

const KEY_OF: Partial<Record<QuestionId, number>> = {
    nine: 0,
    theatre: 1,
    door: 2,
    candles: 3,
};

/** Over the hood: the words as they come, as far as you hear them, and whether you are seen. */
export function Whispers({ game }: { game: Game<CaseRun> }) {
    const { street, run, sound } = game;
    const t = useTranslations('journey.street.ten');
    const [now, setNow] = useState<{
        phase: Phase;
        line: number;
        words: number;
        near: boolean;
        loud: boolean;
    }>();
    useFrames(() => {
        const { watch, caller, you } = run;
        const line = PARTS[run.game.part][watch.line];
        const talks = watch.phase === 'talk';
        const far = away(you, caller);
        const next = {
            phase: watch.phase,
            line,
            words: talks ? wordsSaid(line, watch.said) : 0,
            near: far < HEAR,
            loud: run.thunder,
        };
        // A bad line, and worse the further you are
        if (talks)
            sound.voiceVolume(
                Math.max(0.02, Math.min(1, 1 - (far - HEAR + 0.6) / 1.6)),
            );
        const same =
            now &&
            (Object.keys(next) as (keyof typeof next)[]).every(
                (key) => now[key] === next[key],
            );
        if (!same) setNow(next);
    });
    if (!now || now.phase === 'gone') return null;
    const looks = now.phase === 'look' || now.phase === 'asks';
    return (
        <>
            <Pin
                street={street}
                at={() => ({ x: run.caller.x, y: 2.5, z: run.caller.z })}
                written
            >
                <div className="grid justify-items-center gap-1.5">
                    {now.phase === 'stir' && (
                        <span
                            aria-hidden
                            className="journey-pop text-5xl leading-none font-extrabold text-[#fbd452] [-webkit-text-stroke:6px_#351d2d] [paint-order:stroke]"
                        >
                            ?
                        </span>
                    )}
                    {now.phase === 'talk' && (
                        <p
                            className={`${plate} max-w-80 px-3 py-2 text-center text-lg leading-snug ${now.near ? 'bg-white' : 'bg-white/70'}`}
                        >
                            {wordsOf(now.line)
                                .slice(0, Math.max(1, now.words))
                                .map((word, i) => (
                                    <span key={i}>
                                        {hears(run.game, now.line, i) ? (
                                            word
                                        ) : (
                                            <span className="text-[#8f7f95]">
                                                {'~'.repeat(
                                                    Math.min(5, word.length),
                                                )}
                                            </span>
                                        )}{' '}
                                    </span>
                                ))}
                        </p>
                    )}
                    <span
                        role="img"
                        aria-label={t(looks ? 'looks' : 'turned')}
                        className={`rounded-full border-2 border-[#351d2d] px-1.5 py-0.5 ${looks ? 'bg-[#ff8fb4]' : 'bg-[#fff4e6]'}`}
                    >
                        {looks ? (
                            <Eye className="size-5 stroke-[2.5]" />
                        ) : (
                            <EyeClosed className="size-5 stroke-[2.5] opacity-60" />
                        )}
                    </span>
                </div>
            </Pin>
            {now.loud && !now.near && !looks && (
                <Pin
                    street={street}
                    at={() => ({ ...run.you, y: run.you.y + 1.55 })}
                >
                    <span
                        className={`${plate} flex items-center gap-1 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                    >
                        <Zap className="size-4 fill-white" />
                        {t('run')}
                    </span>
                </Pin>
            )}
            {now.phase === 'asks' && (
                <Pin
                    street={street}
                    at={() => ({ ...run.you, y: run.you.y + 1.55 })}
                >
                    <span
                        className={`${plate} journey-pop flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                    >
                        <Key>E</Key>
                        {t('meow')}
                    </span>
                </Pin>
            )}
        </>
    );
}

/** What Bu has written down: gaps where the rain was louder. */
export function Transcript({
    run,
    asking,
}: {
    run: CaseRun;
    asking?: QuestionId;
}) {
    const t = useTranslations('journey.street.ten');
    const { game } = run;
    const fills = game.segment === 'fill';
    const lines: readonly number[] = fills
        ? [...new Set(KEYS.map(({ line }) => line))]
        : PARTS.slice(0, game.part + 1)
              .flat()
              .slice(-4);
    /** A word you have to say first. */
    const open = (line: number, word: number) =>
        fills &&
        (Object.keys(KEY_OF) as QuestionId[]).some((id) => {
            const key = KEYS[KEY_OF[id]!];
            return (
                key.line === line &&
                !game.solved.includes(id) &&
                keyWords(key).includes(word)
            );
        });
    return (
        <section
            aria-label={t('wrote')}
            data-written
            className="w-80 rounded-sm border-2 border-[#351d2d] bg-[#fffaf0] px-3.5 py-2.5 leading-snug font-bold text-[#351d2d] shadow-[0_4px_0_#351d2d]"
        >
            <h3 className="mb-1 text-sm text-[#ba4374]">{t('wrote')}</h3>
            {lines.map((line) => (
                <p key={line} className="text-[15px]" lang="en">
                    {wordsOf(line).map((word, i) => {
                        const gap = open(line, i);
                        const mine =
                            gap &&
                            asking &&
                            KEY_OF[asking] !== undefined &&
                            KEYS[KEY_OF[asking]!].line === line &&
                            keyWords(KEYS[KEY_OF[asking]!]).includes(i);
                        if (gap)
                            return (
                                <span
                                    key={i}
                                    className={`mx-0.5 rounded px-1 ${mine ? 'bg-[#fbd452]' : 'bg-[#e6d3df]'}`}
                                >
                                    {'?'}{' '}
                                </span>
                            );
                        return (
                            <span
                                key={i}
                                className={
                                    hears(game, line, i) ? '' : 'opacity-35'
                                }
                            >
                                {hears(game, line, i) ? word : '~~~'}{' '}
                            </span>
                        );
                    })}
                </p>
            ))}
        </section>
    );
}

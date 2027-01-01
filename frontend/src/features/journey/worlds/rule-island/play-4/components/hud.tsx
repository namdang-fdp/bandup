import { useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import { Key } from '../../../../street/components/key';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { KeySigns, Panels } from '../../place/panels';
import { useText } from '../../place/text';
import type { TowerRun } from '../engine/run';
import { TIMES } from '../logic/horn';
import { Tuner } from './tuner';

const words = {
    quiet: {
        en: 'The horn is silent: now you can hear him',
        vi: 'Kèn đang im: nghe chú nói được',
    },
    breath: {
        en: 'The horn draws in its breath: hold on!',
        vi: 'Kèn hít vào rồi: giữ để bám!',
    },
    blows: { en: 'Do not let go!', vi: 'Đừng buông!' },
    good: { en: 'Bu holds on', vi: 'Bu bám chắc rồi' },
} satisfies Record<string, Text>;

export function Hud(props: HudProps<TowerRun>) {
    const { run } = props.game;
    const text = useText();
    const read = () => ({
        phase: run.windy ? run.horn.phase : undefined,
        left:
            run.windy && run.horn.phase === 'quiet'
                ? Math.ceil((run.horn.left / TIMES.quiet) * 10)
                : 0,
        holds: run.holdsOn,
        tuner: run.tuner,
    });
    const [now, setNow] = useState(read);
    useFrames(() => {
        const next = read();
        const [a, b] = [next.tuner, now.tuner];
        const same =
            a?.tape === b?.tape &&
            a?.knob === b?.knob &&
            a?.solved === b?.solved &&
            a?.knobs === b?.knobs;
        if (
            next.phase !== now.phase ||
            next.left !== now.left ||
            next.holds !== now.holds ||
            !same
        )
            setNow(next);
    });
    const { phase } = now;
    return (
        <Panels {...props}>
            {phase === 'quiet' && (
                <KeySigns>
                    <div
                        data-written
                        data-horn="quiet"
                        className={`${plate} bg-[#c9f0cf] px-3 py-2.5 text-base text-[#351d2d]`}
                    >
                        {text(words.quiet)}
                        <div className="mt-2 h-2.5 rounded-full border-2 border-[#351d2d] bg-white">
                            <div
                                className="h-full bg-[#1d7a72]"
                                style={{
                                    width: `${Math.min(10, now.left) * 10}%`,
                                }}
                            />
                        </div>
                    </div>
                </KeySigns>
            )}
            {phase && phase !== 'quiet' && (
                <p
                    role="alert"
                    data-written
                    data-horn={phase}
                    className={`${plate} absolute bottom-16 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 px-6 py-4 text-2xl text-[#351d2d] ${now.holds ? 'bg-[#c9f0cf]' : 'animate-pulse bg-[#ff9d8f]'}`}
                >
                    <Key>E</Key> {text(now.holds ? words.good : words[phase])}
                </p>
            )}
            {now.tuner && (
                <Tuner run={run} tuner={now.tuner} covered={props.covered} />
            )}
        </Panels>
    );
}

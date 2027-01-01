import { useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import { Pin } from '../../../../street/components/pin';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { KeySigns, Panels } from '../../place/panels';
import { useText } from '../../place/text';
import type { CareRun } from '../engine/run';
import { WAKES } from '../logic/nap';

const words = {
    sleeps: { en: 'Mr. Kien is asleep', vi: 'Chú Kiên ngủ say' },
    stirs: { en: 'Mr. Kien is stirring', vi: 'Chú Kiên cựa mình' },
    noise: { en: 'Noise', vi: 'Tiếng động' },
    tip: { en: 'Tip for today', vi: 'Lời khuyên hôm nay' },
    read: { en: 'Ms. Yen read', vi: 'Cô Yến đọc' },
    heard: { en: 'The island heard', vi: 'Cả đảo nghe thành' },
} satisfies Record<string, Text>;

/** What Ms. Yen wrote, and what came out of the loudspeaker. */
function Paper() {
    const text = useText();
    return (
        <section
            data-written
            data-paper
            className={`${plate} animate-enter absolute top-24 left-6 z-10 grid w-[25rem] gap-3 bg-[#fffaf0] p-6 text-[#351d2d]`}
        >
            <p className="text-lg text-[#ba4374]">{text(words.read)}</p>
            <p lang="en" className="text-2xl leading-snug">
                Everybody should get enough{' '}
                <span className="rounded bg-[#c9f0cf] px-1.5">sleep</span>.
            </p>
            <p lang="vi" className="text-lg font-medium">
                Ai cũng nên ngủ đủ.
            </p>
            <p className="mt-2 border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-lg text-[#ba4374]">
                {text(words.heard)}
            </p>
            <p lang="en" className="text-2xl leading-snug">
                Everybody must get enough{' '}
                <span className="rounded bg-[#ffd9d4] px-1.5">sheep</span>!
            </p>
            <p lang="vi" className="text-lg font-medium">
                Ai cũng phải có đủ cừu!
            </p>
        </section>
    );
}

export function Hud(props: HudProps<CareRun>) {
    const { run, street } = props.game;
    const text = useText();
    const read = () => ({
        stir: run.stir,
        paper: run.paper,
        inside: run.doorOpen && !run.view,
    });
    const [now, setNow] = useState(read);
    useFrames(() => {
        const next = read();
        if (
            next.stir !== now.stir ||
            next.paper !== now.paper ||
            next.inside !== now.inside
        )
            setNow(next);
    });
    return (
        <Panels {...props}>
            {now.paper && <Paper />}
            {now.inside && !run.busy && (
                <>
                    <KeySigns>
                        <p
                            data-written
                            data-stir={now.stir}
                            className={`${plate} flex items-center gap-3 px-3 py-2.5 text-base text-[#351d2d] ${now.stir ? 'bg-[#fbd452]' : 'bg-[#fff4e6]'}`}
                        >
                            {text(now.stir ? words.stirs : words.sleeps)}
                            <span
                                aria-label={`${text(words.noise)} ${now.stir}/${WAKES}`}
                                className="flex gap-1"
                            >
                                {Array.from({ length: WAKES }, (_, i) => (
                                    <span
                                        key={i}
                                        className={`size-4 rounded-full border-2 border-[#351d2d] ${i < now.stir ? 'bg-[#e0312f]' : 'bg-white'}`}
                                    />
                                ))}
                            </span>
                        </p>
                    </KeySigns>
                    <Pin
                        street={street}
                        at={() => ({
                            x: run.kien.x,
                            y: 1.25,
                            z: run.kien.z - 1,
                        })}
                    >
                        <span
                            className={`${plate} px-2.5 py-1.5 text-lg ${now.stir ? 'bg-[#fbd452]' : 'bg-white'}`}
                        >
                            {now.stir ? '!?' : 'Z z z'}
                        </span>
                    </Pin>
                </>
            )}
        </Panels>
    );
}

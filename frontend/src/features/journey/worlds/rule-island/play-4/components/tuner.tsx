import { plate, button } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import { Key } from '../../../../street/components/key';
import { useKeys } from '../../place/panels';
import { useText } from '../../place/text';
import { tapes } from '../data/talk';
import type { TowerRun } from '../engine/run';
import { CLEAR, clearOf } from '../logic/filter';

const words = {
    title: { en: 'Tape', vi: 'Băng' },
    drum: { en: 'Drum', vi: 'Trống' },
    horn: { en: 'Horn', vi: 'Kèn' },
    wind: { en: 'Wind', vi: 'Gió' },
    choose: { en: 'Choose a knob', vi: 'Chọn núm' },
    turn: {
        en: 'Turn it. Green is clear, too far bends the voice',
        vi: 'Kéo núm. Xanh là rõ, kéo quá thì giọng méo',
    },
    voice: { en: 'How clear the voice is', vi: 'Giọng rõ tới đâu' },
    which: {
        en: 'Now it is clear. Which word did you hear?',
        vi: 'Rõ rồi! Từ nào thật sự có trong băng?',
    },
    first: {
        en: 'First make all three knobs green',
        vi: 'Kéo cả ba núm tới lúc chuyển xanh đã',
    },
} satisfies Record<string, Text>;
const KNOBS = ['drum', 'horn', 'wind'] as const;

/** An old recorder: three knobs against three noises, and then the word. */
export function Tuner({
    run,
    tuner,
    covered,
}: {
    run: TowerRun;
    tuner: NonNullable<TowerRun['tuner']>;
    covered: boolean;
}) {
    const text = useText();
    useKeys(covered, (code) => {
        if (code === 'Digit1' || code === 'Numpad1') run.word(0);
        if (code === 'Digit2' || code === 'Numpad2') run.word(1);
    });
    const { tape, knobs, knob, clear, solved } = tuner;
    const { heard, words: pair, meanings, knobs: best } = tapes[tape];
    const ready = clear >= CLEAR;
    return (
        <section
            data-written
            data-tuner={tape}
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 grid w-[min(58rem,calc(100%-2rem))] -translate-x-1/2 gap-4 bg-[#fff4e6] px-6 py-5 text-[#351d2d]`}
        >
            <div className="flex items-baseline gap-4">
                <h2 className="text-2xl whitespace-nowrap">
                    {text(words.title)} {tape + 1}/4
                </h2>
                <p lang="en" className="text-2xl">
                    {solved ? heard.en : heard.en.replace(heard.cover, '____')}
                </p>
            </div>
            <div className="grid grid-cols-3 gap-4">
                {KNOBS.map((id, i) => {
                    const good = clearOf(knobs[i], best[i]) > 0.78;
                    return (
                        <div
                            key={id}
                            data-knob={id}
                            className={`rounded-xl border-3 p-3 ${i === knob ? 'border-[#ba4374] bg-white' : 'border-[#351d2d]/25'}`}
                        >
                            <p className="flex items-center justify-between text-lg">
                                {text(words[id])}
                                <span
                                    className={`size-5 rounded-full border-2 border-[#351d2d] ${good ? 'bg-[#4fd08a]' : knobs[i] > best[i] ? 'bg-[#e0312f]' : 'bg-[#e6d3df]'}`}
                                />
                            </p>
                            <div className="relative mt-3 h-4 rounded-full border-2 border-[#351d2d] bg-[#e6d3df]">
                                <div
                                    className={`h-full rounded-full ${good ? 'bg-[#4fd08a]' : 'bg-[#fbd452]'}`}
                                    style={{ width: `${knobs[i] * 100}%` }}
                                />
                                <div
                                    className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#351d2d] bg-[#ba4374]"
                                    style={{ left: `${knobs[i] * 100}%` }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base">
                <span className="flex items-center gap-1.5">
                    <Key>W</Key>
                    <Key>S</Key> {text(words.choose)}
                </span>
                <span className="flex items-center gap-1.5">
                    <Key>A</Key>
                    <Key>D</Key> {text(words.turn)}
                </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-[#351d2d]/30 pt-4">
                <p className="mr-auto text-xl">
                    {text(ready ? words.which : words.first)}
                </p>
                {pair.map((word, i) => (
                    <button
                        key={word}
                        type="button"
                        disabled={!ready || solved}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => run.word(i)}
                        className={`${button} flex items-center gap-2 bg-white px-4 pt-2.5 pb-2.5 text-xl disabled:opacity-40 ${solved && word === heard.cover ? 'bg-[#c9f0cf] disabled:opacity-100' : ''}`}
                    >
                        <Key>{i + 1}</Key> <span lang="en">{word}</span>
                        {solved && (
                            <span lang="vi" className="text-base font-medium">
                                {meanings[i]}
                            </span>
                        )}
                    </button>
                ))}
            </div>
        </section>
    );
}

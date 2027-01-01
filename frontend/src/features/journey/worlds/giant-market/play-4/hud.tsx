import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { Called, Tasks, useText, useTurn } from '../kit/hud';
import { End, Said } from '../kit/pages';
import { ROOF, type FallingRun, type Half } from './run';
import { ALL, CLOSED, outcome, warranty } from './talk';

const words = {
    note: { en: 'The note says', vi: 'Mẩu giấy viết' },
    how: {
        en: 'Walk to the thing that it is about, and press E.',
        vi: 'Món nào bị chê như vậy? Đi tới món đó rồi bấm E.',
    },
    roof: { en: 'The roof over Bu', vi: 'Mái cách đầu Bu' },
    held: { en: 'The carrot holds it!', vi: 'Cà rốt đang chống mái!' },
    low: { en: 'Too low: Bu is slow', vi: 'Thấp quá, Bu đi chậm lại' },
    again: { en: 'Say it again', vi: 'Nói lại câu này' },
    wait: { en: 'Ready in', vi: 'Nói lại được sau' },
    yellow: { en: 'hears', vi: 'nghe' },
    warranty: { en: 'The paper in the box', vi: 'Tờ giấy trong hộp đũa' },
    use: {
        en: 'This is how a letter to the factory is built. You will need it soon.',
        vi: 'Lá thư gửi xưởng cần đủ mấy ý này. Lát nữa Bu sẽ cần tới.',
    },
    read: { en: 'I have read it', vi: 'Đọc xong rồi' },
    gate: { en: 'The note on the gate', vi: 'Giấy dán cổng' },
} as const;

/** Presses this button with a key too. */
function useKey(codes: RegExp, act: () => void) {
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (codes.test(event.code) && !event.repeat) act();
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}

/** Which half hears which word. The one that has just heard it is big. */
function Halves({ run }: { run: FallingRun }) {
    const text = useText();
    const halves: readonly [Half, string, string][] = [
        ['yellow', 'too', '#fbd452'],
        ['blue', 'enough', '#9fc8ec'],
    ];
    return (
        <div className="flex gap-2">
            {halves.map(([half, word, color]) => (
                <p
                    key={half}
                    style={{ background: color }}
                    className={`flex-1 rounded-md border-2 border-[#351d2d] px-2 py-1 text-center text-base leading-tight transition-transform ${run.glows?.half === half ? 'scale-110' : ''}`}
                >
                    {text(words.yellow)}{' '}
                    <b lang="en" className="block text-lg">
                        {word}
                    </b>
                </p>
            ))}
        </div>
    );
}

function Side({ run }: { run: FallingRun }) {
    const text = useText();
    useKey(/^(Digit|Numpad)1$/, () => run.raise());
    const { high, falls, carrot, again } = run;
    const left = Math.max(0, high - 1);
    const part = Math.min(1, left / (ROOF.top - 1));
    const low = high < ROOF.low;
    const open = !!run.tale.task;
    return (
        <aside
            data-written
            className={`${plate} absolute top-24 left-6 z-10 grid w-60 gap-2.5 bg-[#fff4e6] p-3 text-[#351d2d]`}
        >
            <Halves run={run} />
            {falls && (
                <div>
                    <p className="flex items-baseline justify-between text-base font-semibold">
                        {text(words.roof)}
                        <span className="text-xl">{left.toFixed(1)} m</span>
                    </p>
                    <div className="h-4 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                        <div
                            className={`h-full transition-[width] ${low ? 'bg-[#e0312f]' : 'bg-[#5fa04e]'}`}
                            style={{ width: `${part * 100}%` }}
                        />
                    </div>
                    {(carrot || low) && (
                        <p className="mt-1 text-base leading-tight text-[#b3261e]">
                            {text(carrot ? words.held : words.low)}
                        </p>
                    )}
                </div>
            )}
            {again !== undefined && !open && (
                <button
                    type="button"
                    disabled={again > 0 || !!carrot}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => run.raise()}
                    className={`${button} bg-[#fbd452] px-2 py-1.5 text-left text-base leading-tight disabled:opacity-60`}
                >
                    <span className="block text-base font-medium">
                        {again > 0
                            ? `${text(words.wait)} ${Math.ceil(again)} s`
                            : `1 · ${text(words.again)}`}
                    </span>
                    <span lang="en">The roof is too low.</span>
                </button>
            )}
        </aside>
    );
}

function Sheet({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-24 left-8 z-20 w-[25rem] -rotate-1 bg-[#fffdf6] p-5 text-[#351d2d]`}
        >
            <h2 className="mb-3 border-b-2 border-dashed border-[#351d2d]/40 pb-1.5 text-lg">
                {title}
            </h2>
            {children}
        </section>
    );
}

function Warranty({ run }: { run: FallingRun }) {
    const text = useText();
    const vi = useLocale() !== 'en';
    useKey(/^(KeyE|Enter|NumpadEnter|Space)$/, () => run.close());
    return (
        <Sheet title={text(words.warranty)}>
            <ul className="grid gap-2">
                {warranty.map((line) => (
                    <li key={line.en}>
                        <span lang="en" className="block text-xl leading-snug">
                            {line.en}
                        </span>
                        {vi && (
                            <span className="block text-base opacity-75">
                                {line.vi}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
            <p className="mt-3 rounded-md bg-[#fbd452] p-2 text-base">
                {text(words.use)}
            </p>
            <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run.close()}
                className={`${button} mt-3 bg-[#ba4374] text-white`}
            >
                E · {text(words.read)}
            </button>
        </Sheet>
    );
}

/** The first sentence is printed. The second one is yours. */
function Notice({ run }: { run: FallingRun }) {
    const text = useText();
    return (
        <Sheet title={text(words.gate)}>
            <p lang="en" className="text-xl leading-snug">
                {CLOSED.en}
            </p>
            <p className="text-base opacity-75">{text(CLOSED)}</p>
            <p
                lang="en"
                className="mt-2 min-h-9 border-b-2 border-dotted border-[#351d2d]/50 text-xl leading-snug"
            >
                {run.posted}
            </p>
        </Sheet>
    );
}

export function Hud({ game, covered, off }: HudProps<FallingRun>) {
    const { run, street, say } = game;
    useTurn(street);
    if (off) return null;
    const inside = !['long', 'notice', 'hook', 'done'].includes(
        run.tale.game.at,
    );
    return (
        <>
            {!covered && inside && <Side run={run} />}
            {!covered && run.note && (
                <Called
                    who={words.note}
                    line={run.note.text}
                    how={words.how}
                    say={say}
                />
            )}
            {!covered && run.paper && <Warranty run={run} />}
            {!covered && run.puts === 1 && <Notice run={run} />}
            <Tasks game={game} covered={covered} />
        </>
    );
}

export const Clues = ({ run }: { run: FallingRun }) => (
    <Said run={run} tasks={ALL} />
);
export const Ending = ({
    run,
    onAgain,
}: {
    run: FallingRun;
    onAgain: () => void;
}) => <End run={run} tasks={ALL} outcome={outcome} onAgain={onAgain} />;

import { Wind } from 'lucide-react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import { digitOf, useKeys, useWatch, useWords } from '../../kit/hooks';
import { Countdown, keepFocus, Why } from '../../kit/panels';
import { text } from '../../kit/words';
import {
    gates,
    hint,
    ORDER,
    PARTS,
    parts,
    QUESTION,
    type PartId,
} from '../data/talk';
import type { HillRun } from '../engine/run';

const words = {
    gate: text('The gate asks', 'Cổng hỏi'),
    wind: text(
        'The wind turns: the papers fly to you',
        'Gió đổi chiều: giấy bay lại gần bạn',
    ),
    left: text('The wind turns in', 'Gió đổi chiều sau'),
    news: text(
        'The news must answer this question. Two sentences stay over.',
        'Bản tin phải trả lời câu này. Thừa hai câu lạc đề.',
    ),
    empty: text('Press a number', 'Bấm số để dán câu'),
    check: text('Check', 'Kiểm tra'),
    last: text('Take the last one down', 'Gỡ câu cuối'),
    leave: text('Later', 'Để sau'),
};

/** The words that say what it asks are lit, once you have been wrong. */
function Lit({ en, keys }: { en: string; keys: readonly string[] }) {
    const found = new RegExp(`(${keys.join('|')})`);
    return en.split(found).map((part, i) =>
        keys.includes(part) ? (
            <mark key={i} className="rounded bg-[#fbd452] px-1">
                {part}
            </mark>
        ) : (
            part
        ),
    );
}

/** What the gate asks, and what is written on the papers that fly around. */
function Papers({ game, covered }: { game: Game<HillRun>; covered: boolean }) {
    const { run, street } = game;
    const say = useWords();
    const { asks, held, lit, kind } = run;
    if (!asks) return null;
    const { tried } = run.game;
    return (
        <>
            {asks.sheets.map((_, i) => (
                <Pin
                    key={i}
                    street={street}
                    at={() => {
                        if (run.game.tried.includes(i)) return false;
                        if (run.held === i) return false;
                        const at = run.sheetAt(i);
                        return { ...at, y: at.y };
                    }}
                >
                    <span
                        className={`${plate} grid size-10 place-items-center rounded-full bg-[#fbd452] text-2xl`}
                    >
                        {i + 1}
                    </span>
                </Pin>
            ))}
            {!covered && !run.speaks && (
                <section
                    data-written
                    className={`${plate} absolute top-23 left-1/2 z-10 w-144 -translate-x-1/2 bg-[#fff4e6] px-4 py-2.5 text-center leading-snug text-[#351d2d]`}
                >
                    <h3 className="text-base text-[#ba4374]">
                        {say(words.gate)}
                    </h3>
                    <p lang="en" className="text-2xl">
                        {lit ? (
                            <Lit en={asks.ask.en} keys={asks.keys} />
                        ) : (
                            asks.ask.en
                        )}
                    </p>
                    {kind ? (
                        <p className="mt-1 flex items-center justify-center gap-2 text-base">
                            <Wind aria-hidden className="size-5" />
                            {say(words.wind)}
                        </p>
                    ) : (
                        lit && <p className="mt-1 text-base">{say(hint)}</p>
                    )}
                </section>
            )}
            {!covered && (
                <ol className="absolute inset-x-4 bottom-4 z-10 grid grid-cols-3 items-end gap-3">
                    {asks.sheets.map(({ en }, i) => (
                        <li
                            key={en}
                            data-written
                            data-sheet={i}
                            className={`${plate} flex gap-3 px-3 py-2.5 text-lg leading-snug text-[#351d2d] ${held === i ? 'bg-[#fbd452]' : 'bg-white'} ${tried.includes(i) ? 'line-through opacity-50' : ''}`}
                        >
                            <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452]">
                                {i + 1}
                            </span>
                            <span lang="en">{en}</span>
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
}

/** Five clips and seven sentences. */
function News({ game, covered }: { game: Game<HillRun>; covered: boolean }) {
    const { run, sound } = game;
    const say = useWords();
    const both = useMeanings();
    const mine = run.game.parts;
    const full = mine.length === ORDER.length;
    const pick = (id: PartId) => {
        sound.effect('tap');
        run.place(id);
    };
    useKeys((code) => {
        const index = digitOf(code);
        if (index !== undefined && PARTS[index]) pick(PARTS[index]);
        if (code === 'Enter') run.check();
        if (code === 'Backspace') {
            const last = mine.at(-1);
            if (last) pick(last);
            else run.leave();
        }
    }, covered);
    if (covered) return null;
    return (
        <section
            data-written
            data-news
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 grid w-[min(76rem,calc(100%-2rem))] -translate-x-1/2 gap-3 bg-[#fff4e6] px-5 py-4 leading-snug text-[#351d2d]`}
        >
            <div className="flex items-baseline gap-4">
                <h3 lang="en" className="text-2xl">
                    {QUESTION.en}
                </h3>
                <p className="text-base">{say(words.news)}</p>
            </div>
            <div className="grid grid-cols-2 gap-5">
                <ol className="grid content-start gap-1.5">
                    {ORDER.map((_, i) => {
                        const id = mine[i];
                        return (
                            <li
                                key={i}
                                className={`flex min-h-13 items-center gap-3 rounded-md border-2 px-3 py-1 text-base ${id ? 'border-[#351d2d] bg-white' : 'border-dashed border-[#351d2d]/40'}`}
                            >
                                <span className="text-xl text-[#ba4374]">
                                    {i + 1}.
                                </span>
                                {id ? (
                                    <span lang="en">{parts[id].en}</span>
                                ) : (
                                    i === mine.length && (
                                        <span className="opacity-70">
                                            {say(words.empty)}
                                        </span>
                                    )
                                )}
                            </li>
                        );
                    })}
                </ol>
                <ul className="grid content-start gap-1.5">
                    {PARTS.map((id, i) => (
                        <li key={id}>
                            <button
                                type="button"
                                data-part={id}
                                disabled={!mine.includes(id) && full}
                                aria-pressed={mine.includes(id)}
                                onMouseDown={keepFocus}
                                onClick={() => pick(id)}
                                className={`flex w-full items-center gap-3 rounded-md border-2 border-[#351d2d] px-2 py-1 text-left text-base ${mine.includes(id) ? 'bg-transparent opacity-40' : 'bg-white'}`}
                            >
                                <Key>{i + 1}</Key>
                                <span>
                                    <span lang="en">{parts[id].en}</span>
                                    {both && (
                                        <span lang="vi" className="sr-only">
                                            {parts[id].vi}
                                        </span>
                                    )}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="flex justify-end gap-4">
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => {
                        const last = mine.at(-1);
                        if (last) pick(last);
                        else run.leave();
                    }}
                    className="flex items-center gap-2 text-base underline"
                >
                    <Key>⌫</Key> {say(mine.length ? words.last : words.leave)}
                </button>
                <button
                    type="button"
                    data-check
                    disabled={!full}
                    onMouseDown={keepFocus}
                    onClick={run.check}
                    className={`${button} flex items-center gap-2 bg-[#ba4374] text-lg text-white disabled:opacity-40`}
                >
                    <Key>↵</Key> {say(words.check)}
                </button>
            </div>
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<HillRun>) {
    const { run } = game;
    useWatch(() => [
        run.game.stage,
        run.game.gate,
        run.game.tried.length,
        run.game.parts.join(),
        run.asks,
        run.held,
        run.kind,
        run.lit,
        run.speaks,
        run.sorting,
        run.reason,
        run.end,
    ]);
    if (off) return null;
    return (
        <>
            {!covered && run.end < 2 && <Why reason={run.reason} />}
            {run.game.gate < gates.length && (
                <Countdown label={words.left} left={() => run.left} red={10} />
            )}
            <Papers game={game} covered={covered} />
            {run.sorting && <News game={game} covered={covered} />}
        </>
    );
}

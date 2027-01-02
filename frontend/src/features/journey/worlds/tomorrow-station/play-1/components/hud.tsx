import { Clock7, Ticket } from 'lucide-react';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../../street/chapter';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import { WordBar } from '../../../../street/components/word-bar';
import { useKeys, useWatch, useWords } from '../../kit/hooks';
import { Countdown, Hint, keepFocus, RadioCard, Why } from '../../kit/panels';
import { text, toQuestion } from '../../kit/words';
import { helpAt, trayAt } from '../data/map';
import { clockOf, news, puzzles, TRAYS } from '../data/talk';
import type { SquareRun } from '../engine/run';

const words = {
    news: text('The news from the loudspeaker', 'Loa vừa đọc'),
    bell: text('To the bell of noon', 'Tới chuông trưa'),
    board: text(
        'When does the bus leave tomorrow?',
        'Mai xe chạy lúc mấy giờ?',
    ),
    earlier: text('Earlier', 'Sớm hơn'),
    later: text('Later', 'Trễ hơn'),
    set: text('Leave it like this', 'Để giờ này'),
    back: text('Back to today', 'Về hôm nay'),
    ticket: text('Bus · tomorrow', 'Xe buýt · ngày mai'),
    pull: text(
        'Done? Pull the hand of the big clock to see.',
        'Xong rồi? Kéo kim đồng hồ lớn để xem đúng chưa.',
    ),
};

/** The clock at the bus stop, near enough to turn its hands. */
function Board({ run, covered }: { run: SquareRun; covered: boolean }) {
    const say = useWords();
    useWatch(() => [run.game.board]);
    useKeys((code) => {
        if (code === 'KeyA' || code === 'ArrowLeft') run.turn(-1);
        if (code === 'KeyD' || code === 'ArrowRight') run.turn(1);
        if (code === 'Enter' || code === 'KeyE') run.setBoard();
    }, covered);
    if (covered) return null;
    const { board } = run.game;
    return (
        <section
            data-written
            data-board
            className={`${plate} animate-enter absolute bottom-6 left-1/2 z-20 grid -translate-x-1/2 justify-items-center gap-4 bg-[#fff4e6] px-8 py-5 text-[#351d2d]`}
        >
            <h3 className="text-xl">{say(words.board)}</h3>
            <div className="flex items-center gap-6">
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => run.turn(-1)}
                    className={`${button} flex items-center gap-2 bg-white text-lg`}
                >
                    <Key>A</Key> {say(words.earlier)}
                </button>
                <output className="w-36 text-center text-6xl tabular-nums">
                    {clockOf(board)}
                </output>
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => run.turn(1)}
                    className={`${button} flex items-center gap-2 bg-white text-lg`}
                >
                    {say(words.later)} <Key>D</Key>
                </button>
            </div>
            <button
                type="button"
                onMouseDown={keepFocus}
                onClick={run.setBoard}
                className={`${button} flex items-center gap-2 bg-[#ba4374] text-lg text-white`}
            >
                {say(words.set)} <Key>E</Key>
            </button>
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<SquareRun>) {
    const { run, street, sound } = game;
    const say = useWords();
    const [picks, setPicks] = useState(0);
    useWatch(() => [
        run.asking,
        run.ready,
        run.turning,
        run.reason,
        run.card,
        run.tomorrow?.id,
        (run.tomorrow?.time ?? 0) > 2,
        run.game.set,
        run.carries,
        run.left === undefined,
        run.hook,
    ]);
    if (off) return null;
    const { asking, ready, card, tomorrow, reason, turning } = run;
    const puzzle = asking && puzzles[asking];
    return (
        <>
            {!covered && !tomorrow && !run.hook && <Why reason={reason} />}
            {run.left !== undefined && (
                <Countdown label={words.bell} left={() => run.left} />
            )}
            {asking === 'bus' && !covered && (
                <Pin
                    street={street}
                    at={() => ({
                        ...helpAt.bus,
                        y: 1.5,
                        x: helpAt.bus.x + 0.9,
                    })}
                >
                    <span
                        className={`${plate} grid rotate-3 justify-items-center gap-1 bg-[#fbd452] px-4 py-2`}
                    >
                        <span className="flex items-center gap-2 text-base">
                            <Ticket aria-hidden className="size-5" />
                            {say(words.ticket)}
                        </span>
                        <span className="flex items-center gap-2 text-3xl tabular-nums">
                            <Clock7 aria-hidden className="size-7" /> 7:00
                        </span>
                    </span>
                </Pin>
            )}
            {puzzle && ready && (
                <WordBar
                    key={`${puzzle.id} ${picks}`}
                    question={toQuestion(puzzle)}
                    covered={covered}
                    onPick={() => sound.effect('tap')}
                    onAsk={(pieces) => {
                        run.answer(pieces);
                        setPicks(picks + 1);
                    }}
                />
            )}
            {card && !turning && !covered && (
                <RadioCard
                    title={words.news}
                    line={news[card].line}
                    meaning={false}
                    hint={
                        run.game.set === undefined
                            ? news[card].hint
                            : words.pull
                    }
                />
            )}
            {card === 'bread' &&
                !covered &&
                TRAYS.filter(
                    (n) => n !== run.carries && n !== run.game.set,
                ).map((n) => (
                    <Pin
                        key={n}
                        street={street}
                        at={() => ({ ...trayAt(n), y: 1.05 })}
                    >
                        <span
                            className={`${plate} bg-white px-3 py-1.5 text-2xl`}
                        >
                            {n}
                        </span>
                    </Pin>
                ))}
            {turning && <Board run={run} covered={covered} />}
            {tomorrow && tomorrow.time > 2 && !covered && (
                <Hint>
                    <Key>E</Key> {say(words.back)}
                </Hint>
            )}
        </>
    );
}

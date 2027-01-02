/** Three exercises of the lessons, after a round that was lost. Number keys, or the mouse. */
import { Check, Lightbulb, X } from 'lucide-react';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { mixed } from '../../../../components/tasks';
import type { Exercise } from '../../../../data/lesson';
import type { Game } from '../../../../street/chapter';
import { Key } from '../../../../street/components/key';
import { digitOf, useKeys, useWords } from '../../kit/hooks';
import { keepFocus } from '../../kit/panels';
import { text } from '../../kit/words';
import { practice } from '../data/talk';
import type { TowerRun } from '../engine/run';

const words = {
    title: text('Practise', 'Luyện lại'),
    how: text(
        'Three sentences, and you get three new shields.',
        'Ba câu này xong là có ba tấm khiên mới.',
    ),
    go: text('Next', 'Tiếp'),
    last: text('Back to the tower', 'Trở lại tháp'),
    press: text(
        'Press the numbers in the right order',
        'Bấm số theo đúng thứ tự',
    ),
};

/** What an exercise shows, whatever kind it is. */
export function sheetOf(task: Exercise) {
    if (task.type === 'choice')
        return {
            ask: task.prompt,
            pieces: task.options,
            answers: [[task.options[task.answer]]],
        };
    if (task.type === 'match')
        return {
            ask: { en: task.start, vi: task.ask?.vi ?? '' },
            pieces: task.options,
            answers: task.answers.map((answer) => [answer]),
        };
    if (task.type === 'tiles')
        return {
            ask: task.prompt ?? task.ask!,
            pieces: mixed([...task.answer, ...(task.extra ?? [])], task.id),
            answers: [task.answer, ...(task.also ?? [])],
        };
    throw new Error(`No practice for ${task.type}`);
}

function One({
    task,
    last,
    covered,
    game,
}: {
    task: Exercise;
    last: boolean;
    covered: boolean;
    game: Game<TowerRun>;
}) {
    const { run, sound } = game;
    const say = useWords();
    const [{ ask, pieces, answers }] = useState(() => sheetOf(task));
    const size = answers[0].length;
    const [placed, setPlaced] = useState<number[]>([]);
    const [tried, setTried] = useState<number[]>([]);
    const [feedback, setFeedback] = useState<'right' | 'wrong'>();
    const done = feedback === 'right';
    function pick(i: number) {
        if (done || tried.includes(i) || placed.includes(i)) return;
        const now = [...placed, i];
        if (now.length < size) {
            sound.effect('tap');
            setFeedback(undefined);
            return setPlaced(now);
        }
        const right = answers.some((answer) =>
            answer.every((piece, k) => piece === pieces[now[k]]),
        );
        sound.effect(right ? 'right' : 'wrong');
        setFeedback(right ? 'right' : 'wrong');
        if (right) return setPlaced(now);
        setPlaced([]);
        if (size === 1) setTried([...tried, i]);
    }
    useKeys((code) => {
        const index = digitOf(code);
        if (index !== undefined && index < pieces.length) pick(index);
        if (code === 'Enter' && done) run.drilled();
        if (code === 'Backspace') setPlaced(placed.slice(0, -1));
    }, covered);
    const Mark = done ? Check : X;
    return (
        <>
            <div>
                <p lang="en" className="text-xl leading-snug">
                    {ask.en}
                </p>
                <p lang="vi" className="text-base font-medium opacity-80">
                    {ask.vi}
                </p>
            </div>
            {size > 1 && (
                <ol className="grid min-h-24 content-start gap-1.5 rounded-md border-2 border-dashed border-[#351d2d]/50 p-2 text-lg">
                    {placed.length ? (
                        placed.map((i) => <li key={i}>{pieces[i]}</li>)
                    ) : (
                        <li className="text-base font-medium opacity-70">
                            {say(words.press)}
                        </li>
                    )}
                </ol>
            )}
            <div className="grid gap-2.5">
                {pieces.map((piece, i) => (
                    <button
                        key={piece}
                        type="button"
                        lang="en"
                        data-option={piece}
                        disabled={tried.includes(i) || placed.includes(i)}
                        onMouseDown={keepFocus}
                        onClick={() => pick(i)}
                        className={`${button} flex items-center gap-3 text-left text-lg leading-snug ${done && placed.includes(i) && size === 1 ? 'bg-[#bff0c8]' : 'bg-white disabled:opacity-40'} ${tried.includes(i) ? 'line-through' : ''}`}
                    >
                        <Key>{i + 1}</Key>
                        {piece}
                    </button>
                ))}
            </div>
            {feedback && (
                <p
                    role="status"
                    data-feedback={feedback}
                    className={`flex items-start gap-2 rounded-md px-3 py-2 text-base font-semibold ${done ? 'bg-[#dff3da]' : 'bg-[#ffd9cc]'}`}
                >
                    <Mark
                        aria-hidden
                        strokeWidth={3.5}
                        className={`mt-0.5 size-5 shrink-0 ${done ? 'text-[#1f8a54]' : 'text-[#c8442f]'}`}
                    />
                    <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0" />
                    <span lang="vi">{task.why}</span>
                </p>
            )}
            {done && (
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={run.drilled}
                    className={`${button} flex items-center gap-2 justify-self-end bg-[#ba4374] text-lg text-white`}
                >
                    <Key>↵</Key> {say(last ? words.last : words.go)}
                </button>
            )}
        </>
    );
}

export function Practice({
    game,
    covered,
}: {
    game: Game<TowerRun>;
    covered: boolean;
}) {
    const say = useWords();
    const { round, drill = 0 } = game.run.game;
    const list = practice[round - 1];
    const task = list[drill];
    if (!task) return null;
    return (
        <section
            data-written
            data-task={task.id}
            hidden={covered}
            className={`${plate} animate-enter absolute top-22 right-4 z-20 max-h-[calc(100%-6.5rem)] w-152 gap-3 overflow-auto bg-[#fff4e6] px-5 py-4 text-[#351d2d] ${covered ? '' : 'grid'}`}
        >
            <h3 className="flex items-baseline gap-3 text-xl text-[#ba4374]">
                {say(words.title)} {drill + 1}/{list.length}
                <span className="text-base font-medium text-[#351d2d]">
                    {say(words.how)}
                </span>
            </h3>
            <One
                key={task.id}
                task={task}
                last={drill === list.length - 1}
                covered={covered}
                game={game}
            />
        </section>
    );
}

'use client';

/** One question, whatever desk it lies on. Every renderer says only right or wrong. */
import { Check, Mic, Play, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import type { Line, Task, Text } from '../data/types';
import {
    countWords,
    letterProblems,
    matches,
    mightSentence,
    whoSentence,
} from '../logic/grade';
import { useSpeech } from '../hooks/use-speech';
import { InkButton, Meaning, useGame, useSpeak, answerKey } from './game';
import { cn } from '@/lib/utils';

export type Answer = (right: boolean, then?: Line[]) => void;

type Of<T extends Task['type']> = Extract<Task, { type: T }>;
type Props<T extends Task['type']> = {
    task: Of<T>;
    onAnswer: Answer;
    /** Already answered: nothing more to press. */
    done: boolean;
};

const field =
    'w-full rounded-xl border-[2.5px] border-[#3b1d4f] bg-white px-3 py-2.5 text-base font-bold text-[#3b1d4f] outline-offset-2 focus-visible:outline-3 focus-visible:outline-[#e8468a]';

/** The same order every time for a question, and never the answer itself. */
export function mixed<T>(list: T[], seed: string): T[] {
    let n = [...seed].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) >>> 0;
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        const j = n % (i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.length > 1 && out.every((x, i) => x === list[i]))
        out.push(out.shift()!);
    return out;
}

function Quote({ text }: { text: string }) {
    return (
        <p
            lang="en"
            className="w-fit rounded-2xl rounded-bl-none bg-[#3b1d4f] px-3 py-1.5 font-bold text-[#fff6e6]"
        >
            “{text}”
        </p>
    );
}

function Prompt({ text, quote }: { text?: Text; quote?: string }) {
    if (!text) return null;
    return (
        <div className="grid gap-1.5">
            {quote && <Quote text={quote} />}
            <Meaning text={text} className="text-lg leading-snug font-bold" />
        </div>
    );
}

function Options({
    options,
    right,
    done,
    onPick,
}: {
    options: string[];
    right: (i: number) => boolean;
    done: boolean;
    onPick: (ok: boolean) => void;
}) {
    const [picked, setPicked] = useState<{ i: number; times: number }>();
    const short = options.every((o) => o.length <= 14);
    return (
        <div className={cn('gap-2.5', short ? 'flex flex-wrap' : 'grid')}>
            {options.map((option, i) => {
                const mine = picked?.i === i;
                return (
                    <InkButton
                        // A second miss has to shake again.
                        key={mine ? `${option}-${picked.times}` : option}
                        lang="en"
                        data-right={answerKey(right(i) || undefined)}
                        data-play="option"
                        disabled={done && !mine}
                        tone={mine ? (right(i) ? 'right' : 'wrong') : 'paper'}
                        className={cn(
                            short && 'flex-1 text-center whitespace-nowrap',
                        )}
                        onClick={() => {
                            if (done) return;
                            setPicked({ i, times: (picked?.times ?? 0) + 1 });
                            onPick(right(i));
                        }}
                    >
                        {option}
                    </InkButton>
                );
            })}
        </div>
    );
}

function Choice({ task, onAnswer, done }: Props<'choice'>) {
    return (
        <>
            <Prompt text={task.prompt} />
            <Options
                options={task.options}
                right={(i) => i === task.answer}
                done={done}
                onPick={onAnswer}
            />
        </>
    );
}

function Match({ task, onAnswer, done }: Props<'match'>) {
    return (
        <>
            <Prompt text={{ en: task.start, vi: task.ask?.vi ?? task.start }} />
            <Options
                options={task.options}
                right={(i) => task.answers.includes(task.options[i])}
                done={done}
                onPick={onAnswer}
            />
        </>
    );
}

function Gap({ task, onAnswer, done }: Props<'gap'>) {
    const t = useTranslations('journey');
    const [value, setValue] = useState('');
    const [misses, setMisses] = useState(0);
    const [before, after = ''] = task.prompt.en.split('___');
    function check(event?: FormEvent) {
        event?.preventDefault();
        if (done || !value.trim()) return;
        const ok = matches(value, task.accept);
        if (!ok) setMisses(misses + 1);
        onAnswer(ok);
    }
    return (
        <form onSubmit={check} className="grid gap-3">
            {task.quote && <Quote text={task.quote} />}
            <p
                lang="en"
                className="flex flex-wrap items-baseline gap-x-1.5 font-bold"
            >
                <span>{before}</span>
                <input
                    key={misses}
                    data-play="gap"
                    data-right={answerKey(task.accept[0])}
                    aria-label={t('blank')}
                    value={value}
                    disabled={done}
                    autoCapitalize="off"
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    onChange={(e) => setValue(e.target.value)}
                    onFocus={(e) =>
                        e.target.scrollIntoView({ block: 'nearest' })
                    }
                    className={cn(
                        field,
                        'w-44 rounded-none border-0 border-b-[3px] bg-transparent px-1 py-1 text-center',
                        misses > 0 && !done && 'animate-shake border-[#c4264a]',
                        done && 'border-[#1f8a54] text-[#1f6a44]',
                    )}
                />
                <span>{after}</span>
            </p>
            <Meaning
                text={{ en: t('tapMeaning'), vi: task.prompt.vi }}
                className="text-xs font-semibold text-[#8a6a9e]"
            />
            <div className="flex flex-wrap gap-2">
                {task.chips.map((chip) => (
                    <InkButton
                        key={chip}
                        lang="en"
                        disabled={done}
                        onClick={() => setValue(chip)}
                    >
                        {chip}
                    </InkButton>
                ))}
                <InkButton
                    tone="pink"
                    type="submit"
                    data-play="check"
                    disabled={done || !value.trim()}
                    className="ml-auto"
                >
                    {t('check')}
                </InkButton>
            </div>
        </form>
    );
}

function Tiles({ task, onAnswer, done }: Props<'tiles'>) {
    const t = useTranslations('journey');
    const texts = [...task.answer, ...(task.extra ?? [])];
    const [pieces] = useState(() =>
        mixed(
            texts.map((text, id) => ({ text, id })),
            task.id,
        ),
    );
    const [placed, setPlaced] = useState<number[]>([]);
    const [misses, setMisses] = useState(0);
    const line = placed.map((id) => texts[id]);

    function add(id: number) {
        const now = [...placed, id];
        setPlaced(now);
        const ok = [task.answer, ...(task.also ?? [])].some(
            (right) =>
                right.length === now.length &&
                now.every((p, i) => texts[p] === right[i]),
        );
        if (!ok && now.length < task.answer.length) return;
        onAnswer(ok);
        if (!ok) {
            setMisses(misses + 1);
            setTimeout(() => setPlaced([]), 700);
        }
    }

    return (
        <>
            <Prompt text={task.prompt ?? task.ask} />
            <div
                key={misses}
                aria-live="polite"
                aria-label={line.join(' ')}
                className={cn(
                    'flex min-h-16 flex-wrap content-start items-center gap-2 rounded-xl border-[2.5px] border-dashed border-[#b58bb8] p-2',
                    misses > 0 &&
                        placed.length === task.answer.length &&
                        !done &&
                        'animate-shake border-[#c4264a]',
                    done && 'border-solid border-[#1f8a54] bg-[#e2f7e6]',
                )}
            >
                {placed.map((id) => (
                    <InkButton
                        key={id}
                        lang="en"
                        disabled={done}
                        className="animate-enter"
                        onClick={() =>
                            setPlaced(placed.filter((p) => p !== id))
                        }
                    >
                        {texts[id]}
                    </InkButton>
                ))}
                {!placed.length && (
                    <p className="px-1 text-sm font-semibold text-[#8a6a9a]">
                        {t('tapPieces')}
                    </p>
                )}
            </div>
            <div className="flex flex-wrap gap-2">
                {pieces.map(({ text, id }) => (
                    <InkButton
                        key={id}
                        lang="en"
                        tone="night"
                        data-play="tile"
                        data-order={id}
                        disabled={done || placed.includes(id)}
                        className={cn(placed.includes(id) && 'invisible')}
                        onClick={() => add(id)}
                    >
                        {text}
                    </InkButton>
                ))}
            </div>
        </>
    );
}

function Speak({ task, onAnswer, done }: Props<'speak'>) {
    const t = useTranslations('journey.speech');
    const speech = useSpeech(task.options, (i) => onAnswer(i === task.answer));
    return (
        <>
            <Prompt text={task.prompt} />
            {speech.state !== 'off' && !done && (
                <div className="grid justify-items-center gap-1">
                    <button
                        type="button"
                        onClick={speech.toggle}
                        disabled={
                            speech.state === 'loading' ||
                            speech.state === 'thinking'
                        }
                        aria-label={
                            speech.state === 'listening'
                                ? t('stop')
                                : t('start')
                        }
                        className={cn(
                            'grid size-16 cursor-pointer place-items-center rounded-full border-[3px] border-[#3b1d4f] bg-[#e8468a] text-white shadow-[0_4px_0_0_#3b1d4f] outline-offset-4 focus-visible:outline-3 focus-visible:outline-[#ffd36b] disabled:opacity-60',
                            speech.state === 'listening' &&
                                'animate-pulse bg-[#c4264a]',
                        )}
                    >
                        {speech.state === 'listening' ? (
                            <Square className="size-6" />
                        ) : (
                            <Mic className="size-7" />
                        )}
                    </button>
                    <p
                        role="status"
                        className="text-center text-sm font-bold text-[#7a4f8f]"
                    >
                        {speech.state === 'loading'
                            ? t('loading', { percent: speech.progress })
                            : speech.state === 'listening'
                              ? t('listening')
                              : speech.state === 'thinking'
                                ? t('thinking')
                                : speech.missed
                                  ? t('again', { heard: speech.heard || '…' })
                                  : t('start')}
                    </p>
                </div>
            )}
            {speech.state === 'off' && !done && (
                <p role="status" className="text-sm font-bold text-[#7a4f8f]">
                    {t('choose')}
                </p>
            )}
            <Options
                options={task.options}
                right={(i) => i === task.answer}
                done={done}
                onPick={onAnswer}
            />
        </>
    );
}

function Write({ task, onAnswer, done }: Props<'write'>) {
    const t = useTranslations('journey');
    const [value, setValue] = useState('');
    const [misses, setMisses] = useState(0);
    function check(event: FormEvent) {
        event.preventDefault();
        if (done || !value.trim()) return;
        const ok =
            task.rule === 'who' ? whoSentence(value) : mightSentence(value);
        if (!ok) setMisses(misses + 1);
        onAnswer(ok);
    }
    return (
        <form onSubmit={check} className="grid gap-3">
            <Prompt text={task.prompt} />
            <textarea
                key={misses}
                data-play="write"
                data-right={answerKey(task.sample)}
                aria-label={t('yourSentence')}
                rows={2}
                value={value}
                disabled={done}
                spellCheck={false}
                placeholder={
                    task.rule === 'who' ? 'The person who …' : '… might have …'
                }
                onChange={(e) => setValue(e.target.value)}
                onFocus={(e) => e.target.scrollIntoView({ block: 'nearest' })}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) check(e);
                }}
                className={cn(field, misses > 0 && !done && 'animate-shake')}
            />
            {misses >= 2 && !done && (
                <p className="text-sm font-semibold text-[#7a4f8f]">
                    {t('example')} <span lang="en">{task.sample}</span>
                </p>
            )}
            <InkButton
                tone="pink"
                type="submit"
                data-play="check"
                disabled={done || !value.trim()}
                className="justify-self-end"
            >
                {t('check')}
            </InkButton>
        </form>
    );
}

function Sort({ task, onAnswer, done }: Props<'sort'>) {
    const [at, setAt] = useState(0);
    const [stamped, setStamped] = useState<boolean[]>([]);
    const [wrong, setWrong] = useState(0);
    const item = task.items[Math.min(at, task.items.length - 1)];
    function stamp(fact: boolean) {
        if (done) return;
        if (fact !== item.fact) {
            setWrong(wrong + 1);
            onAnswer(false);
            return;
        }
        setStamped([...stamped, fact]);
        if (at + 1 === task.items.length) onAnswer(true);
        else setAt(at + 1);
    }
    return (
        <>
            <Prompt text={task.ask} />
            <ul className="flex gap-1.5" aria-hidden>
                {task.items.map((it, i) => (
                    <li
                        key={it.en}
                        className={cn(
                            'h-2 flex-1 rounded-full bg-[#e6cfe0]',
                            i < stamped.length &&
                                (it.fact ? 'bg-[#2f9d6a]' : 'bg-[#c2306f]'),
                        )}
                    />
                ))}
            </ul>
            <div
                key={`${at}-${wrong}`}
                className={cn(
                    'relative -rotate-1 bg-white p-4 shadow-lg',
                    wrong ? 'animate-shake' : 'animate-enter',
                )}
            >
                <Meaning
                    text={item}
                    className="text-center text-xl font-bold"
                />
                {done && (
                    <span className="font-heading absolute -right-2 -bottom-3 -rotate-12 rounded-lg border-4 border-[#c2306f] bg-white/80 px-2 text-lg font-extrabold text-[#c2306f] uppercase">
                        {item.fact ? 'Fact' : 'Rumour'}
                    </span>
                )}
            </div>
            <div className="grid grid-cols-2 gap-3">
                {[true, false].map((fact) => (
                    <InkButton
                        key={String(fact)}
                        lang="en"
                        disabled={done}
                        data-play="stamp"
                        data-right={answerKey(fact === item.fact || undefined)}
                        onClick={() => stamp(fact)}
                        className={cn(
                            'font-heading text-center text-lg uppercase',
                            fact ? 'text-[#1f7a50]' : 'text-[#b0205c]',
                        )}
                    >
                        {fact ? 'Fact' : 'Rumour'}
                    </InkButton>
                ))}
            </div>
        </>
    );
}

function Letter({ task, onAnswer, done }: Props<'letter'>) {
    const t = useTranslations('journey.letter');
    const [opening, setOpening] = useState<string>();
    const [ideas, setIdeas] = useState<string[]>([]);
    const [planned, setPlanned] = useState(false);
    const [body, setBody] = useState('');
    const [closing, setClosing] = useState<string>();
    const [problems, setProblems] = useState<ReturnType<typeof letterProblems>>(
        [],
    );
    const whole = `Dear Lan, ${opening ?? ''} ${body} ${closing ?? 'Yours sincerely,'} Tu`;
    const step = !opening ? 1 : !planned ? 2 : !closing ? 3 : 4;

    function idea(text: string) {
        const next = ideas.includes(text)
            ? ideas.filter((i) => i !== text)
            : [...ideas, text];
        setIdeas(next);
        if (next.length < 2) return;
        const ok = next.every(
            (i) => task.ideas.find((x) => x.text === i)!.right,
        );
        if (ok) setPlanned(true);
        else {
            onAnswer(false);
            setIdeas([]);
        }
    }

    return (
        <>
            <p className="text-sm font-bold text-[#7a4f8f]">
                {t(`step${step as 1 | 2 | 3 | 4}`)}
            </p>
            {step === 1 && (
                <Options
                    key="open"
                    options={task.openings}
                    right={(i) => i === 1}
                    done={done}
                    onPick={(ok) =>
                        ok ? setOpening(task.openings[1]) : onAnswer(false)
                    }
                />
            )}
            {step === 2 && (
                <div className="grid gap-2">
                    {task.ideas.map(({ text, right }) => (
                        <InkButton
                            key={text}
                            lang="en"
                            aria-pressed={ideas.includes(text)}
                            data-play="idea"
                            data-right={answerKey(right || undefined)}
                            tone={ideas.includes(text) ? 'night' : 'paper'}
                            onClick={() => idea(text)}
                        >
                            {text}
                        </InkButton>
                    ))}
                </div>
            )}
            {step === 3 && (
                <>
                    <p lang="en" className="text-sm font-semibold">
                        {ideas.join(' · ')}
                    </p>
                    <p lang="en" className="font-bold">
                        Dear Lan, {opening}
                    </p>
                    <textarea
                        data-play="write"
                        data-right={answerKey(
                            task.sample.replace(
                                /^Dear Lan, Thank you for your letter\. | Yours sincerely, Tu$/g,
                                '',
                            ),
                        )}
                        aria-label={t('body')}
                        rows={5}
                        lang="en"
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        onFocus={(e) =>
                            e.target.scrollIntoView({ block: 'nearest' })
                        }
                        className={field}
                    />
                    <p
                        role="status"
                        className="text-sm font-bold text-[#7a4f8f]"
                    >
                        {t('count', { count: countWords(whole) })}
                    </p>
                    {!!problems.length && (
                        <ul className="animate-shake grid gap-0.5 text-sm font-bold text-[#b0205c]">
                            {problems.map((p) => (
                                <li key={p}>{t(`problem.${p}`)}</li>
                            ))}
                        </ul>
                    )}
                    <p className="text-sm font-semibold">
                        {t('words')}{' '}
                        <span lang="en">{task.words.join(', ')}</span>
                    </p>
                    <div className="grid gap-2">
                        {task.closings.map((c, i) => (
                            <InkButton
                                key={c}
                                lang="en"
                                data-play="closing"
                                data-right={answerKey(i === 1 || undefined)}
                                onClick={() => {
                                    if (i !== 1) return onAnswer(false);
                                    const found = letterProblems(
                                        `Dear Lan, ${opening} ${body} ${c} Tu`,
                                        task.words,
                                    );
                                    setProblems(found);
                                    if (found.length) onAnswer(false);
                                    else setClosing(c);
                                }}
                            >
                                {c}
                            </InkButton>
                        ))}
                    </div>
                </>
            )}
            {step === 4 && (
                <>
                    <p
                        lang="en"
                        className="rounded-xl bg-white p-3 font-semibold"
                    >
                        {whole}
                    </p>
                    <p className="text-sm font-bold text-[#7a4f8f]">
                        {t('compare')}
                    </p>
                    <p
                        lang="en"
                        className="rounded-xl bg-[#f3e6ff] p-3 text-sm font-semibold"
                    >
                        {task.sample}
                    </p>
                    <InkButton
                        tone="pink"
                        data-play="send"
                        disabled={done}
                        onClick={() => onAnswer(true)}
                        className="justify-self-end"
                    >
                        {t('send')}
                    </InkButton>
                </>
            )}
        </>
    );
}

function Heard({ task, onAnswer, done }: Props<'heard'>) {
    const t = useTranslations('journey');
    const { sound } = useGame();
    const speak = useSpeak();
    const [state, setState] = useState<'idle' | 'playing' | 'silent'>('idle');
    const [picked, setPicked] = useState<{ i: number; times: number }>();
    async function play(rate: number) {
        sound.start();
        setState('playing');
        const heard = await speak(
            { who: 'fox', en: task.parts.join(' ') },
            rate,
        );
        setState(heard ? 'idle' : 'silent');
    }
    return (
        <>
            <Prompt text={task.ask} />
            <div className="flex gap-2">
                <InkButton
                    tone="night"
                    data-play="listen"
                    onClick={() => void play(1)}
                    className="flex items-center gap-2"
                >
                    <Play className="size-4" />
                    {t('listen')}
                </InkButton>
                <InkButton onClick={() => void play(0.8)}>
                    {t('slower')}
                </InkButton>
                {state === 'playing' && (
                    <span
                        role="status"
                        className="self-center text-sm font-bold text-[#7a4f8f]"
                    >
                        {t('speaking')}
                    </span>
                )}
            </div>
            {state === 'silent' && (
                <p className="text-sm font-bold text-[#7a4f8f]">
                    {t('noVoice')}
                </p>
            )}
            <div lang="en" className="flex flex-wrap gap-2">
                {task.parts.map((part, i) => (
                    <InkButton
                        key={picked?.i === i ? `${i}-${picked.times}` : i}
                        data-play="option"
                        data-right={answerKey(i === task.answer || undefined)}
                        disabled={done && i !== task.answer}
                        tone={
                            picked?.i === i
                                ? i === task.answer
                                    ? 'right'
                                    : 'wrong'
                                : 'paper'
                        }
                        onClick={() => {
                            if (done) return;
                            setPicked({ i, times: (picked?.times ?? 0) + 1 });
                            onAnswer(i === task.answer);
                        }}
                    >
                        {part}
                    </InkButton>
                ))}
            </div>
            {done && (
                <Meaning
                    text={task.said}
                    className="font-bold text-[#1f6a44]"
                />
            )}
        </>
    );
}

function Evidence({ task, onAnswer, done }: Props<'evidence'>) {
    const t = useTranslations('journey');
    const [who, setWho] = useState<string>();
    const [proof, setProof] = useState<string[]>([]);
    const [misses, setMisses] = useState(0);
    function present() {
        const ok =
            who === task.suspect &&
            task.answer.every((id) => proof.includes(id));
        if (!ok) setMisses(misses + 1);
        onAnswer(ok);
    }
    return (
        <>
            <Prompt text={task.ask} />
            <div lang="en" className="grid grid-cols-3 gap-2">
                {(['nam', 'hoa', 'tu'] as const).map((s) => (
                    <InkButton
                        key={s}
                        data-play="who"
                        data-right={answerKey(s === task.suspect || undefined)}
                        aria-pressed={who === s}
                        tone={who === s ? 'night' : 'paper'}
                        disabled={done}
                        onClick={() => setWho(s)}
                        className="text-center"
                    >
                        {{ nam: 'Nam', hoa: 'Ms. Hoa', tu: 'Mr. Tu' }[s]}
                    </InkButton>
                ))}
            </div>
            <div
                key={misses}
                className={cn(
                    'grid grid-cols-2 gap-2',
                    misses > 0 && !done && 'animate-shake',
                )}
            >
                {task.proof.map(({ id, title, image }) => (
                    <InkButton
                        key={id}
                        lang="en"
                        data-play="proof"
                        data-right={answerKey(
                            task.answer.includes(id) || undefined,
                        )}
                        aria-pressed={proof.includes(id)}
                        tone={proof.includes(id) ? 'night' : 'paper'}
                        disabled={done}
                        className="flex flex-col items-center gap-1 text-center text-sm"
                        onClick={() =>
                            setProof(
                                proof.includes(id)
                                    ? proof.filter((p) => p !== id)
                                    : [...proof, id].slice(-2),
                            )
                        }
                    >
                        {image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={`/journey/${image}.webp`}
                                alt=""
                                className="h-14 w-full object-contain"
                            />
                        ) : (
                            <span
                                aria-hidden
                                className="grid h-14 w-12 place-items-center rounded bg-white text-2xl shadow"
                            >
                                📄
                            </span>
                        )}
                        {title.en}
                    </InkButton>
                ))}
            </div>
            <InkButton
                tone="pink"
                data-play="check"
                disabled={done || !who || proof.length < 2}
                onClick={present}
                className="justify-self-end"
            >
                {t('present')}
            </InkButton>
        </>
    );
}

function Talk({ task, onAnswer, done }: Props<'talk'>) {
    return (
        <>
            <Meaning
                text={task.say}
                className="w-fit rounded-2xl rounded-bl-none bg-[#ffe3b8] px-3 py-2 text-lg font-bold"
            />
            <div className="grid gap-2">
                {task.options.map((o) => (
                    <div key={o.en} className="flex items-stretch gap-2">
                        <InkButton
                            lang="en"
                            data-play="option"
                            data-right={answerKey(true)}
                            disabled={done}
                            className="flex-1"
                            onClick={() => onAnswer(true, [o.reply])}
                        >
                            {o.en}
                            <span
                                lang="vi"
                                className="block text-sm font-semibold text-[#8a6a9a]"
                            >
                                {o.vi}
                            </span>
                        </InkButton>
                        {done && (
                            <Check
                                aria-hidden
                                className="size-5 self-center opacity-0"
                            />
                        )}
                    </div>
                ))}
            </div>
        </>
    );
}

/** Questions answered by touching the desk show only what to do. */
function OnDesk({ task }: { task: Of<'row' | 'mark' | 'link'> }) {
    return <Prompt text={task.type === 'row' ? task.prompt : task.ask} />;
}

export function TaskView({
    task,
    onAnswer,
    done,
}: {
    task: Task;
    onAnswer: Answer;
    done: boolean;
}) {
    const props = { onAnswer, done };
    switch (task.type) {
        case 'choice':
            return <Choice task={task} {...props} />;
        case 'gap':
            return <Gap task={task} {...props} />;
        case 'tiles':
            return <Tiles task={task} {...props} />;
        case 'match':
            return <Match task={task} {...props} />;
        case 'speak':
            return <Speak task={task} {...props} />;
        case 'write':
            return <Write task={task} {...props} />;
        case 'sort':
            return <Sort task={task} {...props} />;
        case 'letter':
            return <Letter task={task} {...props} />;
        case 'heard':
            return <Heard task={task} {...props} />;
        case 'evidence':
            return <Evidence task={task} {...props} />;
        case 'talk':
            return <Talk task={task} {...props} />;
        case 'spot':
            return <Prompt text={task.ask} />;
        default:
            return <OnDesk task={task} />;
    }
}

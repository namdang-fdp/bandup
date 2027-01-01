import { useEffect, useState } from 'react';
import { WordBar } from '../../components/word-bar';
import { sentence } from '../../logic/sentence';
import type { HudProps } from '../../chapter';
import { BLAMED } from '../../../data/cast';
import { SUSPECTS, type Suspect } from '../../../data/types';
import { questionOf } from '../data/case';
import type { CaseRun } from '../engine/run';
import { Transcript, Whispers } from './listening';
import { Note, Paper } from './papers';
import { Marks, TapeDeck } from './tape';

/** Seconds the burnt note stays. */
const ASHES = 2600;

/** The papers, the time, what Bu hears, and the sentences. */
export function Hud({ game, paper, covered, off }: HudProps<CaseRun>) {
    const { street, run, sound } = game;
    const { culprit } = run;
    // All of it is read from the run again after every event.
    const [, again] = useState(0);
    const [note, setNote] = useState<'there' | 'burns'>();
    useEffect(
        () =>
            street.listen((event) => {
                if (event.type === 'step' || event.type === 'near') return;
                if (event.type === 'note') setNote('there');
                again((n) => n + 1);
            }),
        [street],
    );
    useEffect(() => {
        if (note !== 'burns') return;
        const timer = setTimeout(() => setNote(undefined), ASHES);
        return () => clearTimeout(timer);
    }, [note]);

    const { asking, game: saved } = run;
    const question = asking && questionOf(culprit, asking);
    function say(pieces: readonly string[]) {
        if (!question) return;
        const { right, help, game: now } = run.answer(pieces);
        sound.effect(right ? 'right' : 'tap');
        if (right) {
            game.built(
                question.full?.en.replace(/(8:12\.) .*/, '$1') ??
                    sentence(question, pieces),
                now.missed[question.id] ?? 0,
            );
            game.help(undefined);
            if (question.id === 'three') {
                setNote('burns');
                game.noise.play('burn');
            }
        } else if (help) game.help(question.page);
        again((n) => n + 1);
    }
    const shown = SUSPECTS.find((who) => who === paper);
    /** What speaks against the sentence that has just come true. */
    const odd = run.scene.odd;
    const against: Suspect | undefined =
        odd === 'one' ? culprit : odd === 'three' ? BLAMED[culprit] : undefined;
    const beside =
        asking === 'one'
            ? culprit
            : asking === 'three'
              ? BLAMED[culprit]
              : undefined;
    const tape = saved.segment === 'past' && !asking;
    const hides = covered || off;
    return (
        <>
            {shown && !hides && (
                <div
                    key={shown}
                    data-written
                    className="animate-enter absolute bottom-5 left-5 z-10 max-w-sm"
                >
                    <Paper who={shown} culprit={culprit} />
                </div>
            )}
            {tape && !off && (
                <TapeDeck
                    game={game}
                    covered={covered}
                    onPick={() => {
                        sound.effect('page');
                        again((n) => n + 1);
                    }}
                />
            )}
            {run.onTape && !off && (
                // The lines of an old screen
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(209,255,237,0.09)_0_2px,transparent_2px_4px)]"
                />
            )}
            {run.onTape && !hides && <Marks game={game} />}
            {asking === 'camera' && !hides && (
                <figure
                    data-written
                    className="animate-enter absolute top-24 left-5 z-10 w-[min(21rem,34vw)] overflow-hidden rounded-md border-4 border-[#12302f] bg-[#12302f]"
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={`/journey/cam-${culprit}.webp`}
                        alt=""
                        className="w-full blur-[3px] contrast-90"
                    />
                    <span
                        aria-hidden
                        className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(18,48,47,0.35)_0_2px,transparent_2px_5px)]"
                    />
                    <figcaption className="absolute right-2 bottom-1 text-lg font-bold text-[#c9fff0] tabular-nums">
                        8:12
                    </figcaption>
                </figure>
            )}
            {!hides && (beside || note) && (
                <div
                    data-written
                    className="absolute top-24 left-5 z-10 grid w-72 gap-3"
                >
                    {note && (
                        <div
                            className={`animate-enter origin-top transition-all duration-[2200ms] ease-in ${note === 'burns' ? 'scale-y-50 opacity-0 brightness-[0.15] sepia' : ''}`}
                        >
                            <Note culprit={culprit} small />
                        </div>
                    )}
                    {beside && (
                        <div
                            key={against ? 'against' : 'beside'}
                            className={
                                against
                                    ? 'journey-pop rounded-sm outline-4 outline-offset-2 outline-[#d2414b]'
                                    : ''
                            }
                        >
                            <Paper who={beside} culprit={culprit} small />
                        </div>
                    )}
                </div>
            )}
            {saved.segment === 'call' && !hides && (
                <>
                    <Whispers game={game} />
                    <div className="absolute bottom-5 left-5 z-10">
                        <Transcript run={run} />
                    </div>
                </>
            )}
            {saved.segment === 'fill' && !hides && (
                <div className="absolute top-24 left-5 z-10">
                    <Transcript run={run} asking={asking} />
                </div>
            )}
            {question && (
                <WordBar
                    key={question.id}
                    question={question}
                    covered={hides}
                    onPick={() => sound.effect('tap')}
                    onAsk={say}
                    limit={() => run.limit}
                />
            )}
        </>
    );
}

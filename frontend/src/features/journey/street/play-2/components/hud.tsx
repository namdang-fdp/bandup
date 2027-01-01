import { useEffect, useState } from 'react';
import { Pin } from '../../components/pin';
import { WordBar } from '../../components/word-bar';
import { sentence } from '../../logic/sentence';
import type { HudProps } from '../../chapter';
import { inShop } from '../../data/street';
import { questionOf } from '../data/mission';
import { greetings, night as said } from '../data/night';
import type { NamRun } from '../engine/run';
import { Slip } from './clues';
import { Eyes } from './eyes';
import { Radio, Statements } from './radio';

/** Metres above the floor, over his helmet. */
const OVER_NAM = 1.72;

const shownOf = ({ night }: NamRun) => ({
    asking: night.asking,
    radio: !!night.radio,
    board: night.board,
});
/** What the power cut puts on the screen: a question, the radio, and the three sentences. */
function Night({ game, covered, off }: HudProps<NamRun>) {
    const { street, run, sound } = game;
    const { night } = run;
    const [shown, setShown] = useState(() => shownOf(run));
    useEffect(() => street.listen(() => setShown(shownOf(run))), [street, run]);
    const { asking, radio, board } = shown;
    const question = asking && greetings[asking];
    function ask(pieces: readonly string[]) {
        if (!question) return;
        const { right, help, missed } = night.ask(question.id, pieces);
        sound.effect(right ? 'right' : 'tap');
        if (right) {
            game.built(sentence(question, pieces), missed);
            game.help(undefined);
            // You found them, so now the words of the clue may have a meaning.
            game.tell({ line: said.clue[question.id] });
        } else if (help) game.help(question.page);
    }
    return (
        <>
            {question && (
                <WordBar
                    key={question.id}
                    question={question}
                    covered={covered || off}
                    onPick={() => sound.effect('tap')}
                    onAsk={ask}
                    limit={() => night.limit}
                />
            )}
            {radio && <Radio game={game} covered={covered || off} />}
            {board && !covered && !off && (
                <div
                    data-written
                    className="animate-enter absolute bottom-5 left-1/2 z-10 w-[min(46rem,calc(100%-2rem))] -translate-x-1/2"
                >
                    <Statements run={run} />
                </div>
            )}
        </>
    );
}

/** Nam's eyes, the note you have found, and the question you ask. */
export function Hud(props: HudProps<NamRun>) {
    const { game, paper, covered, off } = props;
    const { street, run, sound } = game;
    const [asking, setAsking] = useState(run.asking);
    const [inside, setInside] = useState(run.mission.segment === 'shop');
    useEffect(
        () =>
            street.listen(() => {
                setAsking(run.asking);
                setInside(run.mission.segment === 'shop');
            }),
        [street, run],
    );

    const question = asking && questionOf(asking);
    function ask(pieces: readonly string[]) {
        if (!question) return;
        const { right, help, mission } = run.ask(question.id, pieces);
        sound.effect(right ? 'right' : 'tap');
        if (right) {
            game.built(
                sentence(question, pieces),
                mission.missed[question.id] ?? 0,
            );
            game.help(undefined);
        } else if (help) game.help(question.page);
    }

    return (
        <>
            {inside && !off && (
                <Pin
                    street={street}
                    at={() =>
                        inShop(run.you) && {
                            x: run.nam.x,
                            y: OVER_NAM,
                            z: run.nam.z,
                        }
                    }
                    written
                >
                    <Eyes run={run} />
                </Pin>
            )}
            {paper === 'slip' && !covered && (
                <div
                    data-written
                    className="animate-enter absolute bottom-5 left-5 z-10 max-w-sm"
                >
                    <Slip meaning={false} />
                </div>
            )}
            {question && (
                <WordBar
                    key={question.id}
                    question={question}
                    covered={covered || off}
                    onPick={() => sound.effect('tap')}
                    onAsk={ask}
                    limit={() => run.limit}
                />
            )}
            <Night {...props} />
        </>
    );
}

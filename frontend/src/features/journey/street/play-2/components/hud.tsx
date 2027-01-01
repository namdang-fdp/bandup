import { useEffect, useState } from 'react';
import { Pin } from '../../components/pin';
import { WordBar } from '../../components/word-bar';
import { sentence } from '../../logic/sentence';
import type { HudProps } from '../../chapter';
import { inShop } from '../../data/street';
import { questionOf } from '../data/mission';
import type { NamRun } from '../engine/run';
import { Slip } from './clues';
import { Eyes } from './eyes';

/** Metres above the floor, over his helmet. */
const OVER_NAM = 1.72;

/** Nam's eyes, the note you have found, and the question you ask. */
export function Hud({ game, paper, covered, off }: HudProps<NamRun>) {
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
        </>
    );
}

import type { HudProps } from '../../chapter';
import { WordBar } from '../../components/word-bar';
import { sentence } from '../../logic/sentence';
import { stepOf, type StepId } from '../data/talk';
import type { ParcelRun } from '../engine/run';
import { CLUSTERS, IN_PHOTO, LAST } from '../logic/game';
import { Order } from './order';
import { Phone } from './phone';
import { Compare, Finder } from './photos';
import { usePhone } from './use-run';

const inOrder = (id?: StepId) => CLUSTERS[LAST].some((each) => each === id);

/** The phone, and what you do with it. */
export function Hud({ game, covered, off }: HudProps<ParcelRun>) {
    const { street, run, sound, noise } = game;
    usePhone(street);
    if (off) return null;
    const { part, now, waiting, finder } = run;

    function write(id: StepId, pieces: readonly string[]) {
        const step = stepOf(id);
        const { right, help, game: next } = run.write(id, pieces);
        sound.effect(right ? 'right' : 'tap');
        if (!right) {
            if (help) game.help(step.page);
            return;
        }
        game.help(undefined);
        // A line of the order is found, not written.
        if (id !== 'request' && id !== 'strange')
            game.built(sentence(step, pieces), next.missed[id] ?? 0);
    }

    // Without a signal the bar is away, and what you have picked stays in it.
    const id = now ?? waiting;
    const step = id && stepOf(id);
    const hidden = covered || !now;
    return (
        <>
            {part === 'photo' && finder && <Finder run={run} />}
            {part === 'compare' && !covered && (
                <Compare
                    run={run}
                    asking={!!now}
                    onFind={(spot) => {
                        if (run.find(spot)) sound.effect('clue');
                    }}
                    onMiss={() => noise.play('notice')}
                />
            )}
            {part !== 'compare' && !finder && !run.prints && (
                <Phone game={game} />
            )}
            {step &&
                (inOrder(step.id) ? (
                    <Order
                        key={step.id}
                        step={step}
                        found={run.game.solved.flatMap((each) =>
                            inOrder(each) ? stepOf(each).answer : [],
                        )}
                        covered={hidden}
                        onPick={(piece) => write(step.id, [piece])}
                    />
                ) : (
                    <WordBar
                        key={step.id}
                        question={step}
                        covered={hidden}
                        onPick={() => sound.effect('tap')}
                        onAsk={(pieces) => write(step.id, pieces)}
                        limit={() =>
                            IN_PHOTO.some((each) => each === step.id)
                                ? undefined
                                : run.limit
                        }
                    />
                ))}
        </>
    );
}

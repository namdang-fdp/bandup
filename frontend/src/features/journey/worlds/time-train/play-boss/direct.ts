import type { Director, Game, StreetEvent } from '../../../street/chapter';
import { said } from './data/talk';
import type { BossRun, Event } from './engine/run';

/** What is heard and written when something happens. */
export function direct(game: Game<BossRun>): Director<Event | StreetEvent> {
    const { street, run, noise } = game;
    return {
        // The sand falls without you.
        routine: ({ type }) => type === 'effect' || type === 'tune',
        hear(event) {
            if (event.type === 'over') {
                street.end();
                game.end();
            }
            if (event.type === 'cut') game.blink();
            if (event.type !== 'step') noise.music(run.tune);
        },
        line(line) {
            if (line.en === said.night.en || line.en === said.tiny.en)
                street.feel('surprised', 2.5);
            if (line.en === said.piece.en) street.feel('thinks', 2.5);
        },
    };
}

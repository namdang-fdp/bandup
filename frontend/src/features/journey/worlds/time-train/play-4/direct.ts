import type { Director, Game, StreetEvent } from '../../../street/chapter';
import { said } from './data/talk';
import type { Event, TornRun } from './engine/run';

/** What is heard and written when something happens. */
export function direct(game: Game<TornRun>): Director<Event | StreetEvent> {
    const { street, run, noise } = game;
    return {
        hear(event) {
            if (event.type === 'over') {
                street.end();
                game.end();
            }
            if (event.type === 'cut') game.blink();
            if (event.type !== 'step') noise.music(run.tune);
        },
        line(line) {
            if (line.en === said.ladder.en || line.en === said.did.en)
                street.feel('surprised', 2.5);
            if (line.en === said.torn.en || line.en === said.maybe.en)
                street.feel('thinks', 2.5);
        },
    };
}

import type { Director, Game, StreetEvent } from '../../../street/chapter';
import { said } from './data/talk';
import type { DifferencesRun, Event } from './engine/run';

/** What is heard and written when something happens. */
export function direct(
    game: Game<DifferencesRun>,
): Director<Event | StreetEvent> {
    const { street, run, noise } = game;
    return {
        // He goes his round without you.
        routine: ({ type }) => type === 'effect' || type === 'there',
        hear(event) {
            switch (event.type) {
                case 'note':
                    game.tell({ note: event.note });
                    break;
                case 'there':
                    game.tell({ line: event.line });
                    break;
                case 'cut':
                    game.blink();
                    break;
                case 'over':
                    street.end();
                    game.end();
                    break;
            }
            if (event.type !== 'step') noise.music(run.tune);
        },
        line(line) {
            if (line.en === said.caught.en) street.feel('surprised', 2);
            if (line.en === said.change.en) street.feel('thinks', 2);
        },
    };
}

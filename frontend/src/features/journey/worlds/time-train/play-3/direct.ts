import type { Director, Game, StreetEvent } from '../../../street/chapter';
import { LINKS, said } from './data/talk';
import type { ChainRun, Event } from './engine/run';

/** What is heard and written when something happens. */
export function direct(game: Game<ChainRun>): Director<Event | StreetEvent> {
    const { street, run, noise } = game;
    return {
        hear(event) {
            switch (event.type) {
                case 'note':
                    game.tell({ note: LINKS[event.n].title });
                    break;
                case 'hurry':
                    street.feel('surprised', 1);
                    break;
                case 'over':
                    street.end();
                    game.end();
                    break;
            }
            if (event.type !== 'step') noise.music(run.tune);
        },
        line(line) {
            if (line.en === said.sand.en || line.en === said.again.en)
                street.feel('surprised', 2);
            if (line.en === said.earlier.en || line.en === said.backwards.en)
                street.feel('thinks', 2);
        },
    };
}

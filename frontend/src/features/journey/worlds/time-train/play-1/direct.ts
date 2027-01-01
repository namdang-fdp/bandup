import type { Director, Game, StreetEvent } from '../../../street/chapter';
import { said } from './data/talk';
import type { Event, TunnelRun } from './engine/run';

/** What is heard and written when something happens in the tunnel. */
export function direct(game: Game<TunnelRun>): Director<Event | StreetEvent> {
    const { street, run, sound, noise } = game;
    return {
        // The tunnel goes on without you.
        routine: ({ type }) => type === 'effect' || type === 'noise',
        hear(event) {
            switch (event.type) {
                case 'photo':
                    sound.effect('right');
                    break;
                case 'nothing':
                    street.feel('surprised', 1);
                    break;
                case 'note':
                    game.tell({ note: event.note, by: event.by });
                    break;
                case 'over':
                    street.end();
                    game.end();
                    break;
            }
            if (event.type !== 'step') noise.music(run.tune);
        },
        line(line) {
            if (line.en === said.hands.en) street.feel('surprised', 2);
        },
    };
}

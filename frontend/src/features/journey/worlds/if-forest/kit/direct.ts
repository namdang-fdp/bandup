/** What is heard when something happens, the same in every chapter of the forest. */
import type { Director, Game } from '../../../street/chapter';
import type { Event, ForestRun } from './hand';

/** Milliseconds you still see the place before the last card comes. */
const CARD = 1300;

export function direct<R extends ForestRun>(game: Game<R>): Director<Event> {
    const { street, run, sound, noise } = game;
    return {
        routine: ({ type }) => type === 'effect' || type === 'note',
        hear(event) {
            switch (event.type) {
                case 'cut':
                    game.blink();
                    break;
                case 'marked':
                    if (event.right) sound.effect('right');
                    else noise.play('oops');
                    break;
                case 'shock':
                    street.feel('surprised', 1.1);
                    break;
                case 'over':
                    street.end();
                    setTimeout(game.end, CARD);
                    break;
            }
            if (event.type !== 'step') noise.music(run.tune);
        },
    };
}

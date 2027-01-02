import type { Director, Game, Run } from '../../../street/chapter';
import type { Event } from './stage';

/** Milliseconds you still see everybody before the last card comes. */
const CARD = 900;

/** What is heard when something happens, the same in all chapters of this world. */
export function directed<R extends Run>(
    game: Game<R>,
    {
        hear,
        routine = [],
    }: {
        hear?: (event: Event) => void;
        /** These go on without you. */
        routine?: readonly string[];
    } = {},
): Director<Event> {
    const { street, run, sound, noise } = game;
    return {
        routine: ({ type }) => type === 'effect' || routine.includes(type),
        hear(event) {
            switch (event.type) {
                case 'right':
                    sound.effect('right');
                    break;
                case 'wrong':
                    sound.effect('wrong');
                    break;
                case 'blink':
                    game.blink();
                    break;
                case 'help':
                    game.help(event.page);
                    break;
                case 'built':
                    game.built(event.text, event.misses);
                    break;
                case 'meant':
                    game.tell({ line: event.line });
                    break;
                case 'over':
                    street.end();
                    setTimeout(game.end, CARD);
                    break;
            }
            hear?.(event);
            if (event.type !== 'step') noise.music(run.tune);
        },
    };
}

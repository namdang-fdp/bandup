/** What is heard when something happens at the desk. A chapter adds its own. */
import type { AnyEvent, Director, Game, Run } from '../../../street/chapter';
import type { DeskEvent } from './desk';

/** Milliseconds you still see everybody before the last card comes. */
const LAST = 900;

export function directWith<R extends Run>(
    game: Game<R>,
    own: Partial<Director<AnyEvent>> = {},
): Director<AnyEvent> {
    const { street, sound, noise, run } = game;
    return {
        ...own,
        routine: (event) =>
            event.type === 'desk' ||
            event.type === 'effect' ||
            !!own.routine?.(event),
        hear(any) {
            const event = any as DeskEvent;
            switch (event.type) {
                case 'answer':
                    if (event.right) sound.effect('right');
                    else noise.play('buzz');
                    street.feel(event.right ? 'surprised' : 'thinks', 0.9);
                    break;
                case 'built':
                    game.built(event.text, event.misses);
                    break;
                case 'help':
                    game.help(event.page);
                    break;
                case 'cut':
                    game.blink();
                    break;
                case 'over':
                    street.end();
                    setTimeout(game.end, LAST);
                    break;
            }
            own.hear?.(any);
            if (event.type !== 'step') noise.music(run.tune);
        },
    };
}

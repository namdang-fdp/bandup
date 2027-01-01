/** What is heard on the island when something happens. Each chapter adds its own. */
import { hushDevice } from '../../../components/game';
import type { Director, Game, Run } from '../../../street/chapter';
import type { Desk, DeskEvent } from './desk';

/** Behind the camera: a bubble that hangs there does not show, and that is what we want. */
export const UNSEEN = { x: 0, y: 0, z: 9999 };

export type IslandRun = Run & { desk: Desk };

export function direct<
    R extends IslandRun,
    E extends { type: string } = DeskEvent,
>(game: Game<R>, more: Director<E> = {}): Director<DeskEvent | E> {
    const { street, sound, noise, run } = game;
    return {
        routine: (event) =>
            event.type === 'effect' || (more.routine?.(event as E) ?? false),
        line(line) {
            run.desk.feel(line.who, line.pose);
            if (line.bu === 'surprise') street.feel('surprised', 1.6);
            if (line.bu === 'think') street.feel('thinks', 2.4);
            more.line?.(line);
        },
        hear(any) {
            const event = any as DeskEvent;
            switch (event.type) {
                case 'hear':
                    if (event.line.drum) noise.play('drumroll');
                    else noise.play('crackle');
                    game.say([event.line], UNSEEN);
                    break;
                case 'built':
                    game.built(event.text, event.misses);
                    break;
                case 'help':
                    game.help(event.page);
                    break;
                case 'answer':
                    sound.effect(event.right ? 'right' : 'wrong');
                    break;
                case 'note':
                    game.tell({ note: event.text });
                    sound.effect('page');
                    break;
                case 'hush':
                    game.say([]);
                    sound.hush();
                    hushDevice();
                    break;
                case 'tune':
                    noise.music(run.tune);
                    break;
                case 'cut':
                    game.blink();
                    break;
                case 'over':
                    street.end();
                    game.end();
                    break;
            }
            more.hear?.(any as E);
        },
    };
}

import type { Director, Game } from '../../../street/chapter';
import { conduct } from '../kit/direct';
import type { Event, TowerRun } from './run';

/** What is heard and felt when something happens with the tower. */
export function direct(game: Game<TowerRun>): Director<Event> {
    const { street, noise } = game;
    const common = conduct(game);
    return {
        ...common,
        routine: (event) =>
            common.routine(event) ||
            event.type === 'creak' ||
            event.type === 'jerk',
        hear(event) {
            common.hear(event);
            switch (event.type) {
                case 'creak':
                    noise.play('creaks');
                    break;
                case 'jerk':
                    noise.play('rattle');
                    street.camera.shake();
                    break;
                case 'out':
                    noise.play('plop');
                    break;
                case 'leans':
                    noise.play('rattle');
                    street.camera.shake();
                    street.feel('surprised', 1.4);
                    break;
                case 'falls':
                    noise.play('crash');
                    street.camera.shake();
                    street.feel('surprised', 2);
                    break;
            }
        },
    };
}

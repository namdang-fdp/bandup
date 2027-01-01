import type { Director, Game } from '../../../street/chapter';
import { conduct } from '../kit/direct';
import type { Event, FallingRun } from './run';

export function direct(game: Game<FallingRun>): Director<Event> {
    const common = conduct(game);
    return {
        ...common,
        hear(event) {
            common.hear(event);
            if (event.type === 'shake') game.street.camera.shake();
        },
    };
}

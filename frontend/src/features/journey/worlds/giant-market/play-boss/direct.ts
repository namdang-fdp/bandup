import type { Director, Game } from '../../../street/chapter';
import { conduct } from '../kit/direct';
import type { BossRun, Event } from './run';

export function direct(game: Game<BossRun>): Director<Event> {
    const common = conduct(game);
    return {
        ...common,
        hear(event) {
            common.hear(event);
            if (event.type === 'shake') game.street.camera.shake();
            if (event.type === 'hurt') {
                game.noise.play('rub');
                game.street.feel('surprised', 0.8);
            }
        },
    };
}

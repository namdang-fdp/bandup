import type { Director, Game } from '../../../street/chapter';
import { conduct } from '../kit/direct';
import { said } from './talk';
import type { BakeryRun, Event } from './run';

/** What is heard and felt when something happens with the dough. */
export function direct(game: Game<BakeryRun>): Director<Event> {
    const { street, noise } = game;
    const common = conduct(game);
    return {
        ...common,
        hear(event) {
            common.hear(event);
            switch (event.type) {
                case 'dough':
                    noise.play(event.grows ? 'burp' : 'deflate');
                    if (event.grows) street.camera.shake();
                    break;
                case 'burst':
                    noise.play('burst');
                    street.camera.shake();
                    street.feel('surprised', 2);
                    break;
                case 'baked':
                    noise.play('ding');
                    break;
            }
        },
        line(line) {
            if (line === said.apple || line === said.biscuit)
                street.feel('surprised', 1.6);
        },
    };
}

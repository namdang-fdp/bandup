import type { Director, Game } from '../../../street/chapter';
import { funOf } from '../place/fun';
import { said } from './data/talk';
import type { Event, LineRun } from './engine/run';

/** What is heard and felt when something happens. */
export function direct(game: Game<LineRun>): Director<Event> {
    const { street, sound, noise } = game;
    return {
        routine: ({ type }) => type === 'hud' || type === 'effect',
        hear(event) {
            switch (event.type) {
                case 'asked':
                    street.feel('thinks', 2);
                    break;
                case 'answered':
                    if (event.right) noise.play('whoosh');
                    break;
                case 'paw':
                    noise.play('splash');
                    street.feel('surprised', 2);
                    break;
                case 'caught':
                    noise.play('splash');
                    break;
                case 'chosen':
                    sound.effect(event.right ? 'right' : 'tap');
                    break;
                case 'fun':
                    street.touch(event.id);
                    noise.play(funOf(event.id).noise);
                    break;
                case 'kiki':
                    noise.play('squawk');
                    break;
                case 'mission':
                    if (!street.run.done) break;
                    street.end();
                    game.end();
                    break;
            }
        },
        line(line) {
            if (line === said.cat || line === said.same)
                street.feel('surprised', 1.4);
        },
    };
}

import type { Director, Game } from '../../../street/chapter';
import { said } from './data/talk';
import type { Event, HillGame } from './engine/run';
import { funOf } from '../place/fun';

/** What is heard and felt when something happens. */
export function direct(game: Game<HillGame>): Director<Event> {
    const { street, sound, noise } = game;
    return {
        routine: ({ type }) => type === 'hud' || type === 'effect',
        hear(event) {
            switch (event.type) {
                case 'asked':
                    street.feel('thinks', 2);
                    break;
                case 'answered':
                case 'chosen':
                    sound.effect(event.right ? 'right' : 'tap');
                    break;
                case 'passed':
                    sound.effect(event.right ? 'right' : 'tap');
                    if (!event.right) noise.play('cloth');
                    break;
                case 'fun':
                    street.touch(event.id);
                    noise.play(funOf(event.id).noise);
                    break;
                case 'mission':
                    if (!street.run.done) break;
                    street.end();
                    game.end();
                    break;
            }
        },
        line(line) {
            if (line === said.third || line === said.help)
                street.feel('surprised', 1.6);
        },
    };
}

import type { Director, Game } from '../../../street/chapter';
import { said } from './data/talk';
import type { Event, YardRun } from './engine/run';

/** What is heard and felt when something happens. */
export function direct(game: Game<YardRun>): Director<Event> {
    const { street, sound, noise } = game;
    return {
        routine: ({ type }) => type === 'hud' || type === 'effect',
        hear(event) {
            switch (event.type) {
                case 'asked':
                    street.feel('thinks', 2);
                    break;
                case 'answered':
                    sound.effect(event.right ? 'right' : 'tap');
                    break;
                case 'passed':
                    sound.effect('right');
                    break;
                case 'spotted':
                    street.feel('surprised', 1.6);
                    break;
                case 'found':
                    noise.play(event.id === 'list' ? 'found' : 'search');
                    break;
                case 'chosen':
                    sound.effect(event.right ? 'right' : 'tap');
                    break;
                case 'hook':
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
            if (line === said.stop || line === said.voice)
                street.feel('surprised', 1.6);
        },
    };
}

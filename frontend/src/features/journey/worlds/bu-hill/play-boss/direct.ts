import type { Director, Game } from '../../../street/chapter';
import { said } from './data/talk';
import type { BossRun, Event } from './engine/run';

/** What is heard and felt when something happens. */
export function direct(game: Game<BossRun>): Director<Event> {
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
                case 'found':
                    sound.effect(event.right ? 'right' : 'tap');
                    break;
                case 'hit':
                    noise.play('clang');
                    street.feel('surprised', 1.2);
                    street.camera.shake();
                    break;
                case 'page':
                    noise.play('rip');
                    break;
                case 'lost':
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
            if (line === said.photos || line === said.train)
                street.feel('surprised', 1.8);
        },
    };
}

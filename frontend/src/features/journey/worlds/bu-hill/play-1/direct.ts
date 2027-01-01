import type { Director, Game } from '../../../street/chapter';
import { funOf } from '../place/fun';
import { said } from './data/talk';
import type { Event, HillRun } from './engine/run';

/** What is heard and felt when something happens. */
export function direct(game: Game<HillRun>): Director<Event> {
    const { street, sound, noise } = game;
    return {
        routine: ({ type }) => type === 'hud' || type === 'effect',
        hear(event) {
            switch (event.type) {
                case 'asked':
                    street.feel('thinks', 2);
                    break;
                case 'took':
                    noise.play('found');
                    sound.effect('clue');
                    break;
                case 'placed':
                    if (event.right) {
                        sound.effect('right');
                        noise.play(
                            event.id === 'guitar'
                                ? 'chord'
                                : event.id === 'pot'
                                  ? 'bubble'
                                  : 'ding',
                        );
                    } else noise.play('slip');
                    break;
                case 'held':
                    noise.play('cover');
                    break;
                case 'fun':
                    street.touch(event.id);
                    noise.play(funOf(event.id).noise);
                    break;
                case 'found':
                    noise.play('notice');
                    street.feel('surprised', 60);
                    break;
                case 'mission':
                    if (!street.run.done) break;
                    street.end();
                    game.end();
                    break;
            }
        },
        line(line) {
            if (
                [said.start, said.guitar, said.rain, said.fish].some(
                    (each) => each === line,
                )
            )
                street.feel('surprised', 1.4);
            if (line === said.who) street.feel('thinks', 2.6);
        },
    };
}

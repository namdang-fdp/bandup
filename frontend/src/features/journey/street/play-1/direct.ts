import type { Director, Game, StreetEvent } from '../chapter';
import { said } from './data/talk';
import type { Event, ParcelRun } from './engine/run';

/** What is heard when something happens with the phone. */
export function direct(game: Game<ParcelRun>): Director<Event | StreetEvent> {
    const { street, sound, noise } = game;
    return {
        routine: ({ type }) =>
            type === 'beep' || type === 'phone' || type === 'effect',
        hear(event) {
            switch (event.type) {
                case 'beep':
                    noise.play('beep');
                    break;
                case 'strike':
                    noise.play('thunder');
                    street.camera.shake();
                    street.feel('surprised', 1.3);
                    break;
                case 'glance':
                    sound.effect('clue');
                    break;
                case 'reported':
                    street.feel('thinks', 3.4);
                    game.say([said.heavy]);
                    break;
                case 'prints':
                    noise.play('jolt');
                    street.end();
                    street.feel('surprised', 60);
                    break;
                case 'over':
                    game.end();
                    break;
            }
        },
        line(line) {
            if (
                [said.start, said.struck, said.left, said.empty].some(
                    (each) => each === line,
                )
            )
                street.feel('surprised', 1.4);
        },
    };
}

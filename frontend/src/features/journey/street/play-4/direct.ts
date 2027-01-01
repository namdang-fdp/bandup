import { voiceUrl } from '../../components/game';
import type { Line } from '../../data/types';
import type { Director, Game, StreetEvent } from '../chapter';
import { CALL, said } from './data/case';
import type { CaseRun, Event } from './engine/run';

/** Milliseconds you see the door and the clock before the card comes. */
const CARD = 1500;

/** What is heard and written when something happens in the chapter. */
export function direct(game: Game<CaseRun>): Director<Event | StreetEvent> {
    const { street, run, sound, noise } = game;
    run.calm(street.calm);
    let ending = false;
    return {
        // The storm and the caller go on without you.
        routine: ({ type }) =>
            ['thunder', 'call', 'effect', 'late'].includes(type),
        hear(event) {
            switch (event.type) {
                case 'paper':
                    game.paper(event.id);
                    sound.effect('clue');
                    break;
                case 'cut':
                    game.paper(undefined);
                    game.blink();
                    noise.music(run.tune);
                    if (event.to !== 'yard') noise.play('static');
                    break;
                case 'camera':
                case 'late':
                    street.feel('surprised', 1.2);
                    break;
                case 'note':
                    noise.play('rustle');
                    street.feel('surprised', 1.4);
                    break;
                case 'call': {
                    if (event.line === undefined) {
                        sound.hush();
                        break;
                    }
                    const { who, en } = CALL[event.line];
                    const url = voiceUrl(who, en);
                    if (url) void sound.say(url, { volume: 0.02 });
                    break;
                }
                case 'thunder':
                    noise.play('thunder');
                    break;
                case 'meow':
                    noise.play('cat');
                    break;
                case 'over':
                    ending = true;
                    noise.music(undefined);
                    street.end();
                    break;
                case 'mission':
                    if (run.game.segment === 'fill') noise.music(undefined);
                    break;
            }
        },
        line(line: Line) {
            if (line === said.why) street.feel('thinks', 3);
            if (line === said.past || line === said.seen)
                street.feel('surprised', 1.6);
            // The last thing Bu says: the card comes while you still look at the door.
            if (ending && line.en.startsWith('They all know')) {
                sound.effect('clue');
                setTimeout(game.end, CARD);
            }
        },
    };
}

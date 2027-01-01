import { hushDevice, sayOnDevice, voiceUrl } from '../../components/game';
import { loadMuted } from '../../logic/progress';
import type { Director, Game, StreetEvent } from '../chapter';
import { reads } from './data/talk';
import type { BossRun, Event } from './engine/run';

/** Milliseconds you still see everybody before the last card comes. */
const CARD = 1100;
/** How slowly he reads the second time. */
const SLOW = 0.8;

/** What is heard and written when something happens in the theatre. */
export function direct(game: Game<BossRun>): Director<Event | StreetEvent> {
    const { street, run, sound, noise } = game;
    return {
        // He goes on without you.
        routine: ({ type }) =>
            ['effect', 'dizzy', 'read', 'late', 'puff'].includes(type),
        hear(event) {
            switch (event.type) {
                case 'cut':
                    game.blink();
                    break;
                case 'read': {
                    const en = reads(run.culprit).parts.join(' ');
                    const rate = event.slow ? SLOW : 1;
                    const url = voiceUrl('fox', en);
                    hushDevice();
                    if (url) void sound.say(url, { rate });
                    else if (!loadMuted()) void sayOnDevice({ en }, rate);
                    break;
                }
                case 'hush':
                    sound.hush();
                    hushDevice();
                    break;
                case 'lost':
                    game.help(event.page);
                    break;
                case 'card':
                    game.help(undefined);
                    noise.play('burn');
                    sound.effect('right');
                    break;
                case 'puff':
                    noise.play('puff');
                    break;
                case 'dizzy':
                    street.feel('surprised', 1);
                    break;
                case 'hat':
                    street.feel('surprised', 1.2);
                    break;
                case 'over':
                    street.end();
                    setTimeout(game.end, CARD);
                    break;
            }
            // Each part has its own, and silence belongs to some of them.
            if (event.type !== 'step') noise.music(run.tune);
        },
    };
}

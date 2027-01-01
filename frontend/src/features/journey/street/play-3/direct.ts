import type { Director, Game } from '../chapter';
import { found, questions, said } from './data/mission';
import type { Event, StreetRun } from './engine/run';
import { knownOf } from './logic/mission';

/** Milliseconds you see only the theatre before the last card comes. */
const CARD = 2600;

/** What is heard and written when something happens in chapter 3. */
export function direct(game: Game<StreetRun>): Director<Event> {
    const { street, run, sound, noise } = game;
    let { stage } = run;
    let known = knownOf(run.mission);
    if (street.calm) run.calm();
    return {
        routine: (event) =>
            event.type === 'shower' ||
            event.type === 'whisper' ||
            (event.type === 'effect' &&
                (event.name === 'drip' || event.name === 'slap')),
        hear(event) {
            switch (event.type) {
                case 'shower':
                    if (event.now === 'thunder') noise.play('rumble');
                    if (event.now === 'pour') noise.play('pour');
                    break;
                case 'angry':
                    noise.play('grr');
                    street.feel('surprised', 1.2);
                    break;
                case 'fell':
                    street.feel('surprised', 1.6);
                    break;
                case 'whisper':
                    noise.play('psst');
                    break;
                case 'paper':
                    if (event.right) sound.effect('right');
                    break;
                case 'vanish':
                    noise.music(undefined, 0.05);
                    noise.play('rumble');
                    street.feel('surprised', 2);
                    break;
                case 'letter':
                    game.blink();
                    sound.effect('page');
                    break;
                case 'mission': {
                    const now = knownOf(run.mission);
                    if (now > known) game.tell({ note: found[now - 1] });
                    known = now;
                    if (run.stage === stage) break;
                    stage = run.stage;
                    if (stage === 'chase') noise.music('sneak');
                    if (stage === 'letter') sound.effect('clue');
                    break;
                }
            }
        },
        line(line) {
            run.hears(line);
            if (line === said.me || line === said.start)
                street.feel('surprised', 1.6);
            if (line === said.bedtime || line === said.smell)
                street.feel('thinks', 3);
            if (line === questions.doubt.reply) run.lookThere();
            if (line === said.smell) setTimeout(() => run.readLetter(), 4200);
            if (line === said.three) {
                street.feel('thinks', 60);
                setTimeout(game.end, CARD);
            }
        },
    };
}

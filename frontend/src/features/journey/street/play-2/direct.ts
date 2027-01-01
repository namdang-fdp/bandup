import type { Line } from '../../data/types';
import type { Director, Game, StreetEvent } from '../chapter';
import { forks, NAM_SAYS, said, timeline } from './data/mission';
import type { Event, NamRun } from './engine/run';
import { POSTS } from './logic/shop';

/** Milliseconds you see only the theatre before the card with the case comes. */
const CARD = 1800;

/** What is heard and written when something happens with Nam. */
export function direct(game: Game<NamRun>): Director<Event | StreetEvent> {
    const { street, run, sound, noise } = game;
    /** Where Nam said he goes, and whether you got the meaning of it already. */
    const plans: Record<string, 'said' | 'told'> = {};
    let { fork } = run.mission;
    const isPlan = (line: Line) =>
        Object.values<Line>(said.goes).includes(line);
    return {
        routine: (event) =>
            event.type === 'arrived' ||
            (event.type === 'effect' && event.name === 'notice') ||
            (event.type === 'say' &&
                event.lines.length === 1 &&
                isPlan(event.lines[0])),
        hear(event) {
            switch (event.type) {
                case 'open':
                    game.tell(undefined);
                    break;
                case 'doubt':
                    if (!event.caught) break;
                    noise.play('jolt');
                    street.feel('surprised', 1.2);
                    break;
                case 'out':
                    game.blink();
                    break;
                case 'arrived':
                    if (plans[event.post] !== 'said') break;
                    plans[event.post] = 'told';
                    game.tell({ line: said.goes[event.post] });
                    break;
                case 'slip':
                    game.paper('slip');
                    sound.effect('page');
                    game.say([said.linked]);
                    break;
                case 'mission': {
                    const { mission } = run;
                    if (mission.fork > fork)
                        game.tell({ line: forks[fork].call });
                    fork = mission.fork;
                    if (mission.segment === 'shop') game.paper(undefined);
                    // Found without the torch: no need to teach it any more.
                    if (mission.slip) game.knows('F');
                    break;
                }
                case 'refuse':
                    street.touch(event.id);
                    noise.play('dog');
                    break;
                case 'chase':
                    noise.music('chase');
                    break;
                case 'caught':
                    noise.music(undefined);
                    sound.effect('clue');
                    street.end();
                    game.say([said.caught, said.why, said.lights]);
                    break;
            }
        },
        line(line) {
            if (line.who === 'nam' && run.answered()) {
                noise.play('jolt');
                const last = run.mission.solved.at(-1);
                const row = timeline.find(({ from }) => from === last);
                if (row) {
                    const { time, text } = row;
                    noise.play('write');
                    game.tell({
                        note: {
                            en: `${time.en}: ${text.en}`,
                            vi: `${time.vi}: ${text.vi}`,
                        },
                        by: NAM_SAYS,
                    });
                }
            }
            const post = POSTS.find((each) => said.goes[each] === line);
            if (post) plans[post] ??= 'said';
            if (post || line === said.wait || line === said.guard) run.resume();
            if (line === said.out) run.sendOut();
            if (line === said.start || line === said.ribbon)
                street.feel('surprised', 1.6);
            if (line === said.why) {
                run.rideOff();
                noise.play('engine');
                street.feel('thinks', 60);
            }
            if (line === said.lights) {
                run.showTheatre();
                // The card comes while Bu still wonders: nobody waits.
                setTimeout(game.end, CARD);
            }
        },
    };
}

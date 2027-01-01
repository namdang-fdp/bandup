import type { Director, Game } from '../../../street/chapter';
import { direct as usual } from '../place/direct';
import type { Event, TowerRun } from './engine/run';

const NOISES = ['tapeDrum', 'tapeHorn', 'tapeWind'];
export const direct = (game: Game<TowerRun>): Director<Event> =>
    usual<TowerRun, Event>(game, {
        routine: ({ type }) => type === 'noise',
        hear(event) {
            if (event.type === 'noise')
                game.noise.play(`${NOISES[event.of]}${event.loud}`);
        },
    });

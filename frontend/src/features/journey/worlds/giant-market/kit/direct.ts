import type { Game } from '../../../street/chapter';
import type { TaleEvent, TaleRun } from './tale';

/** What every chapter of this world does when something happens. */
export function conduct(
    game: Pick<
        Game<TaleRun>,
        | 'street'
        | 'run'
        | 'sound'
        | 'noise'
        | 'help'
        | 'built'
        | 'blink'
        | 'end'
    >,
) {
    const { street, sound, noise } = game;
    return {
        routine: ({ type }: { type: string }) =>
            type === 'effect' || type === 'turn',
        hear(event: TaleEvent | { type: string }) {
            switch (event.type) {
                case 'answer': {
                    const { task, verdict, misses } = event as Extract<
                        TaleEvent,
                        { type: 'answer' }
                    >;
                    if (verdict.right) {
                        sound.effect('right');
                        if (task.kind === 'say')
                            game.built(verdict.said, misses);
                    } else {
                        noise.play(verdict.free ? 'notice' : 'fizzle');
                        street.feel('thinks', 1.6);
                    }
                    break;
                }
                case 'judged': {
                    const { right } = event as { right: boolean };
                    if (right) sound.effect('right');
                    else noise.play('fizzle');
                    if (!right) street.feel('thinks', 1.6);
                    break;
                }
                case 'help':
                    game.help((event as { page?: number }).page);
                    break;
                case 'cut':
                    game.blink();
                    break;
                case 'over':
                    street.end();
                    game.end();
                    break;
            }
        },
    };
}

import type { Call } from '../api/call';
import type { Wanted } from './connection';
import type { Weakness } from './network';

/** How wide a tile is on the screen, by the track it shows. */
export type Shown = Record<string, number>;

/** From this width on the small picture looks blurred. */
const wide = 320;

/** What this page should get: every voice, and only pictures somebody looks at. */
export function wantedTracks(
    call: Call,
    {
        shown,
        audioOnly,
        weakness,
    }: { shown: Shown; audioOnly: boolean; weakness: Weakness },
): Wanted[] {
    const pictures =
        call.mode === 'FULL' &&
        call.minutesLeft > 0 &&
        !audioOnly &&
        weakness < 2;
    return call.people
        .filter(({ me }) => !me)
        .flatMap(({ tracks }) => tracks)
        .filter(
            ({ id, source }) =>
                source === 'MIC' || (pictures && shown[id] !== undefined),
        )
        .map(({ id, source }) => ({
            trackId: id,
            quality:
                source === 'CAMERA' &&
                (shown[id] < wide || weakness > 0 || call.quality === 'LOW')
                    ? 'LOW'
                    : 'HIGH',
        }));
}
